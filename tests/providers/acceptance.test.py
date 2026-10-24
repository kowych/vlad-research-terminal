"""One-use/one-credit acceptance; every transport is offline, real ledger locks retained."""
from datetime import datetime, timedelta, timezone
import importlib.util
import json
import multiprocessing
import os
from pathlib import Path
import socket
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
import urllib.error

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'ingestion'))
import twelve_data as provider
from provider_config import ProviderUnavailable
from provider_quota import Quota, ACCEPTANCE_SCOPE

JOB = '11111111-1111-4111-8111-111111111111'
OTHER = '22222222-2222-4222-8222-222222222222'


class Response:
    status = 200
    headers = {'api-credits-used': '1', 'api-credits-left': '7'}

    def __init__(self, data=None):
        self.data = data if data is not None else {'status': 'ok', 'meta': {'symbol': 'EUR/USD', 'interval': '1day'},
            'values': [{'datetime': (datetime.now(timezone.utc) - timedelta(days=i)).date().isoformat(),
                        'open': '1', 'high': '2', 'low': '.5', 'close': '1.5'} for i in range(60)]}

    def __enter__(self): return self
    def __exit__(self, *args): pass
    def read(self): return json.dumps(self.data).encode()


def acceptance_child(directory, gate, results):
    with patch.dict(os.environ, {'TWELVEDATA_API_KEY': 'fixture-hidden', 'TWELVEDATA_STATE_DIR': str(directory)}), \
            patch.object(socket.socket, 'connect', side_effect=AssertionError('No network')), \
            patch.object(provider, '_acceptance_open', return_value=Response()) as http:
        gate.wait()
        try:
            provider.fetch_td(['EUR/USD'], '1day', 60, acceptance_job=JOB)
            results.put(('received', http.call_count))
        except ProviderUnavailable:
            results.put(('denied', http.call_count))


class AcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.now = time.time()
        self.quota = Quota(Path(self.tmp.name) / 'quota', clock=lambda: self.now)
        self.quota.initialize()
        state = self.quota.read(); state['notBefore'] = 0; self.quota.write(state)
        for manager in [patch.object(provider, 'Quota', return_value=self.quota),
                        patch.dict(os.environ, {'TWELVEDATA_API_KEY': 'fixture-hidden'}),
                        patch.object(socket.socket, 'connect', side_effect=AssertionError('No network'))]:
            manager.start(); self.addCleanup(manager.stop)

    def authorize(self, job=JOB):
        self.quota.authorize_acceptance(job, self.now + 120, 733, self.now,
                                        live_authorized=True)

    def fetch(self, job=JOB):
        return provider.fetch_td(['EUR/USD'], '1day', 60, acceptance_job=job)

    def test_success_exact_request_header_evidence_and_replay_refusal(self):
        self.authorize()
        with patch.object(provider, '_acceptance_open', return_value=Response()) as http:
            self.assertEqual(len(self.fetch()['EUR/USD']), 60)
            with self.assertRaises(ProviderUnavailable): self.fetch()
        http.assert_called_once()
        request = http.call_args.args[0]
        self.assertNotIn('fixture-hidden', request.full_url)
        self.assertNotIn('apikey=', request.full_url)
        self.assertEqual(request.get_header('Authorization'), 'apikey fixture-hidden')
        self.assertEqual(http.call_args.kwargs['timeout'], 30)
        state = self.quota.read(); self.assertIsNone(state['accountBudget'])
        self.assertEqual(len(state['reservations']), 1)
        self.assertEqual(state['acceptancePermits'][JOB]['remaining'], 0)
        self.assertEqual(state['acceptancePermits'][JOB]['minuteLeft'], 7)
        with self.assertRaises(ProviderUnavailable): self.authorize()

    def test_http_json_timeout_errors_never_retry_or_refund(self):
        cases = [urllib.error.HTTPError('https://fixture/', code, 'fixture-hidden', None, None) for code in [401,403,429,500]]
        cases += [TimeoutError('fixture-hidden'), Response({'status': 'error', 'code': 429}), Response([])]
        for index, response in enumerate(cases):
            job = f'{index + 10:08x}-1111-4111-8111-111111111111'
            with self.subTest(case=index):
                self.authorize(job)
                action = {'side_effect': response} if isinstance(response, Exception) else {'return_value': response}
                with patch.object(provider, '_acceptance_open', **action) as http, patch.object(provider.time, 'sleep') as sleep:
                    with self.assertRaises(ProviderUnavailable) as error: self.fetch(job)
                    with self.assertRaises(ProviderUnavailable): self.fetch(job)
                self.assertNotIn('fixture-hidden', str(error.exception)); http.assert_called_once(); sleep.assert_not_called()
                self.assertEqual(self.quota.read()['acceptancePermits'][job]['remaining'], 0)
        self.assertEqual(len(self.quota.read()['reservations']), len(cases))

    def test_expired_missing_other_jobs_and_normal_requests_stop_before_http(self):
        self.authorize()
        with patch.object(provider, '_acceptance_open') as bounded, patch('urllib.request.urlopen') as ordinary:
            with self.assertRaises(ProviderUnavailable): self.fetch(OTHER)
            with self.assertRaises(ProviderUnavailable): provider.fetch_td(['EUR/USD'], '1day', 60)
            self.now += 121
            with self.assertRaises(ProviderUnavailable): self.fetch()
            with self.assertRaises(ProviderUnavailable): self.quota.confirm_budget(733, self.now + 1000)
            bounded.assert_not_called(); ordinary.assert_not_called()
        self.assertEqual(self.quota.read()['reservations'], [])

    def test_different_cost_or_parameters_stop_before_http(self):
        self.authorize()
        with patch.object(provider, '_acceptance_open') as http:
            for symbols, interval, size in [(['GBP/USD'],'1day',60), (['EUR/USD'],'4h',60), (['EUR/USD'],'1day',1), (['EUR/USD','EUR/JPY'],'1day',60)]:
                with self.assertRaises(ProviderUnavailable): provider.fetch_td(symbols, interval, size, acceptance_job=JOB)
            with self.assertRaises(ProviderUnavailable):
                provider.request_td(['EUR/USD'], acceptance_job=JOB, interval='1day', outputsize=60, timezone='UTC')
            with self.assertRaises(ProviderUnavailable): self.quota.reserve_acceptance(JOB, {**ACCEPTANCE_SCOPE,'credits':2})
            http.assert_not_called()
        self.assertIsNone(self.quota.read()['acceptancePermits'][JOB]['consumedAt'])

    def test_authorization_needs_fresh_short_explicit_owner_conditions(self):
        for until, remaining, observed, authorized in [
                (self.now+301,733,self.now,True), (self.now+120,0,self.now,True),
                (self.now+120,733,self.now-301,True), (self.now+120,733,self.now,False)]:
            with self.assertRaises(ProviderUnavailable):
                self.quota.authorize_acceptance(JOB, until, remaining, observed, live_authorized=authorized)
        self.assertNotIn('acceptancePermits', self.quota.read())

    def test_minute_hold_write_failure_and_uncertain_crash_deny_http(self):
        self.authorize()
        state = self.quota.read(); state['notBefore'] = self.now+10; self.quota.write(state)
        with patch.object(provider, '_acceptance_open') as http:
            with self.assertRaises(ProviderUnavailable): self.fetch()
            state['notBefore'] = 0; self.quota.write(state)
            with patch('provider_quota.os.replace', side_effect=OSError('unavailable')):
                with self.assertRaises(ProviderUnavailable): self.fetch()
            http.assert_not_called()
        self.quota.reserve_acceptance(JOB, ACCEPTANCE_SCOPE)  # A crash after this durable claim cannot replay.
        with patch.object(provider, '_acceptance_open') as http:
            with self.assertRaises(ProviderUnavailable): self.fetch()
            http.assert_not_called()

    def test_redirect_and_unexpected_credit_headers_stop(self):
        with self.assertRaises(ProviderUnavailable): provider.NoAcceptanceRedirect().redirect_request(None,None,None,None,None,None)
        self.authorize()
        response = Response(); response.headers = {}
        with patch.object(provider, '_acceptance_open', return_value=response) as http:
            with self.assertRaises(ProviderUnavailable): self.fetch()
        http.assert_called_once()

    def test_parallel_processes_cannot_reuse_one_permit(self):
        self.authorize()
        context = multiprocessing.get_context('spawn'); gate = context.Event(); results = context.Queue()
        children = [context.Process(target=acceptance_child, args=(self.quota.directory,gate,results)) for _ in range(2)]
        for child in children: child.start()
        gate.set()
        outcomes = [results.get(timeout=15) for _ in children]
        for child in children: child.join(15); self.assertEqual(child.exitcode,0)
        self.assertCountEqual(outcomes,[('received',1),('denied',0)])
        self.assertEqual(len(self.quota.read()['reservations']),1)


if __name__ == '__main__': unittest.main(verbosity=2)
