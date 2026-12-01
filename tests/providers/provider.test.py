"""Offline migration parity, error redaction and durable limiter contracts."""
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
from uuid import uuid4
from unittest.mock import patch
import urllib.error
import urllib.parse

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'ingestion'))
import twelve_data as provider
import provider_config
from provider_config import ProviderUnavailable
from provider_quota import Quota

spec = importlib.util.spec_from_file_location('legacy_reference', Path(__file__).with_name('legacy_provider_reference.py'))
reference = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reference)


class Response:
    def __init__(self, data): self.data = data
    def __enter__(self): return self
    def __exit__(self, *args): pass
    def read(self): return json.dumps(self.data).encode()


def credit_child(directory, gate, result):
    gate.wait()
    try:
        Quota(directory).reserve(8)
        result.put('reserved')
    except ProviderUnavailable:
        result.put('blocked')


def standing_credit_child(directory, job, now, gate, result):
    os.environ.update(RESEARCH_DAILY_MANUAL='1',RESEARCH_DAILY_JOB_ID=job)
    gate.wait()
    try:
        Quota(directory,clock=lambda:now).reserve(8)
        result.put('reserved')
    except ProviderUnavailable:
        result.put('blocked')


class ProviderTests(unittest.TestCase):
    def test_failure_codes_distinguish_budget_without_exposing_transport_secrets(self):
        self.assertEqual(provider.failure_code(ProviderUnavailable('Twelve Data account remainder unknown or expired; collection blocked')),'td-account-budget-unconfirmed')
        self.assertEqual(provider.failure_code(urllib.error.HTTPError('https://private.invalid?apikey=SECRET',403,'SECRET',{},None)),'provider-http-403')
        self.assertEqual(provider.failure_code(ValueError('SECRET')),'price-request-or-processing-failed')
        with patch('urllib.request.urlopen',side_effect=urllib.error.HTTPError('https://private.invalid?apikey=SECRET',429,'SECRET',{},None)):
            with self.assertRaises(ProviderUnavailable) as caught:provider.fetch_yahoo('BTC-USD')
        self.assertEqual(provider.failure_code(caught.exception),'yahoo-http-429')
        self.assertNotIn('SECRET',str(caught.exception))

    def setUp(self):
        self.network = patch.object(socket.socket, 'connect', side_effect=AssertionError('External network forbidden'))
        self.network.start(); self.addCleanup(self.network.stop)
        self.env = patch.dict(os.environ, {'TWELVEDATA_API_KEY': 'fixture-private-key'})
        self.env.start(); self.addCleanup(self.env.stop)
        self.quota = patch.object(provider, 'Quota')
        self.reserve = self.quota.start().return_value.reserve
        self.addCleanup(self.quota.stop)

    def test_manual_run_ceiling_charges_failed_attempts_without_opening_account_budget(self):
        with patch.dict(os.environ,{'RESEARCH_TD_RUN_LIMIT':'3'}),patch.object(provider,'_run_spent',0),patch.object(provider.time,'sleep'),patch('urllib.request.urlopen',return_value=Response({'status':'error','code':429})) as http:
            with self.assertRaises(ProviderUnavailable):provider.request_td(['EUR/USD','EUR/JPY'],interval='4h')
            self.assertEqual(http.call_count,1)
            self.assertEqual(self.reserve.call_count,1)
            self.assertEqual(provider._run_spent,2)

    def test_td_single_multi_batch_partial_and_numeric_parity(self):
        values = [{'datetime': '2026-10-21', 'open': '1.1', 'high': '1.4', 'low': '1', 'close': '1.3'}]
        def transport(request, **kwargs):
            args = urllib.parse.parse_qs(urllib.parse.urlsplit(request.full_url).query)
            symbols = args['symbol'][0].split(',')
            self.assertEqual(args['timezone'], ['Europe/Warsaw'])
            self.assertEqual(kwargs['timeout'], 30)
            data = {s: {'values': values} if s != 'MISSING' else {} for s in symbols}
            return Response(data[symbols[0]] if len(symbols) == 1 else data)
        for symbols in [['EUR/USD'], ['EUR/USD', 'MISSING'], [f'PAIR{i}' for i in range(11)]]:
            with patch('urllib.request.urlopen', side_effect=transport):
                self.assertEqual(provider.fetch_td(symbols, '1day', 60), reference.fetch_td(symbols, '1day', 60))
        self.assertEqual(self.reserve.call_args_list[-2].args, (8,))
        self.assertEqual(self.reserve.call_args_list[-1].args, (3,))

    def test_yahoo_daily_hourly_dst_and_nulls_match_reference(self):
        data = {'chart': {'result': [{'timestamp': [1792886400, 1792890000, 1792893600],
            'indicators': {'quote': [{'open': [1, None, 2], 'high': [2, 2, 3], 'low': [.5, .5, 1], 'close': [1.5, 1.5, 2.5]}]}}]}}
        for interval in ['1d', '1h']:
            with patch('urllib.request.urlopen', return_value=Response(data)):
                self.assertEqual(provider.fetch_yahoo('^GSPC', interval), reference.fetch_yahoo('^GSPC', interval))
        self.reserve.assert_not_called()

    def test_yahoo_malformed_json_shape_is_a_redacted_provider_error(self):
        with patch('urllib.request.urlopen', return_value=Response({'chart': ['fixture-private-key']})):
            with self.assertRaises(ProviderUnavailable) as caught: provider.fetch_yahoo('^GSPC')
        self.assertNotIn('fixture-private-key', str(caught.exception))

    def test_raw_utc_window_and_one_reservation_per_attempt(self):
        responses = [urllib.error.HTTPError('https://fixture/?apikey=fixture-private-key', 429, 'private', None, None), Response({'values': []})]
        with patch('urllib.request.urlopen', side_effect=responses) as http, patch.object(provider.time, 'sleep') as sleep:
            provider.request_td(['EUR/USD', 'EUR/JPY'], interval='4h', timezone='UTC', outputsize=5000,
                                start_date='2026-10-01 00:00:00', end_date='2026-10-22 00:00:00')
        self.assertEqual([c.args for c in self.reserve.call_args_list], [(2,), (2,)])
        sleep.assert_called_once_with(61)
        query = urllib.parse.parse_qs(urllib.parse.urlsplit(http.call_args.args[0].full_url).query)
        self.assertEqual(query['timezone'], ['UTC']); self.assertEqual(query['interval'], ['4h'])
        self.assertEqual(query['start_date'], ['2026-10-01 00:00:00'])

    def test_http_429_retry_bound_and_redaction(self):
        for error in [urllib.error.HTTPError('https://fixture/?apikey=fixture-private-key', 429, 'private', None, None),
                      OSError('fixture-private-key')]:
            self.reserve.reset_mock()
            with patch('urllib.request.urlopen', side_effect=error) as http, patch.object(provider.time, 'sleep'):
                with self.assertRaises(ProviderUnavailable) as caught:
                    provider.fetch_td(['EUR/USD'], '1day', 60)
            self.assertNotIn('fixture-private-key', str(caught.exception))
            self.assertNotIn('https://', str(caught.exception))
            self.assertEqual(http.call_count, 3 if isinstance(error, urllib.error.HTTPError) else 1)
            self.assertEqual(self.reserve.call_count, http.call_count)

    def test_json_error_and_malformed_response_are_redacted(self):
        for data in [{'status': 'error', 'code': 401, 'message': 'fixture-private-key'}, [], {'values': [{'datetime': 'x'}]}]:
            with patch('urllib.request.urlopen', return_value=Response(data)):
                with self.assertRaises(ProviderUnavailable) as caught: provider.fetch_td(['EUR/USD'], '1day', 60)
            self.assertNotIn('fixture-private-key', str(caught.exception))

    def test_json_429_is_bounded_and_charged_each_attempt(self):
        with patch('urllib.request.urlopen', return_value=Response({'status': 'error', 'code': 429})) as http, patch.object(provider.time, 'sleep'):
            with self.assertRaises(ProviderUnavailable): provider.fetch_td(['EUR/USD'], '1day', 60)
        self.assertEqual(http.call_count, 3); self.assertEqual(self.reserve.call_count, 3)

    def test_missing_configuration_and_unknown_budget_prevent_http(self):
        with patch('urllib.request.urlopen') as http, patch.dict(os.environ, {'TWELVEDATA_API_KEY': ''}):
            with self.assertRaises(ProviderUnavailable): provider.request_td(['EUR/USD'])
            http.assert_not_called(); self.reserve.assert_not_called()
        self.reserve.side_effect = ProviderUnavailable('account remainder unknown')
        with patch('urllib.request.urlopen') as http:
            with self.assertRaises(ProviderUnavailable): provider.request_td(['EUR/USD'])
            http.assert_not_called()


class ConfigurationTests(unittest.TestCase):
    def test_private_server_file_and_environment_precedence(self):
        with tempfile.TemporaryDirectory() as temporary:
            secret = Path(temporary) / 'api-key'; secret.write_text('fixture-private-file'); secret.chmod(0o600)
            with patch.dict(os.environ, {'TWELVEDATA_STATE_DIR': temporary}, clear=True):
                self.assertEqual(provider_config.api_key(), 'fixture-private-file')
                with patch.dict(os.environ, {'TWELVEDATA_API_KEY': 'fixture-environment'}):
                    self.assertEqual(provider_config.api_key(), 'fixture-environment')
                with patch.dict(os.environ, {'TWELVEDATA_API_KEY': ''}):
                    with self.assertRaises(ProviderUnavailable): provider_config.api_key()
                secret.chmod(0o644)
                with self.assertRaises(ProviderUnavailable): provider_config.api_key()

    def test_default_state_is_anchored_to_research_and_relative_override_is_refused(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(provider_config.state_directory(), ROOT / 'var/providers/twelvedata')
        with patch.dict(os.environ, {'TWELVEDATA_STATE_DIR': 'relative'}):
            with self.assertRaises(ProviderUnavailable): provider_config.state_directory()


class QuotaTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.now = 1000.0
        self.waits = []
        def sleep(seconds): self.waits.append(seconds); self.now += seconds
        self.quota = Quota(Path(self.tmp.name) / 'quota', clock=lambda: self.now, sleep=sleep)

    def ready(self, credits=100):
        self.quota.initialize(); self.now += 61
        self.quota.confirm_budget(credits, self.now + 10000)

    def standing(self, spent=0):
        self.quota.initialize();self.now+=61
        self.quota.enable_standing(800,41,spent)
        job=str(uuid4());self.assertTrue(self.quota.claim_manual(job))
        return job

    def charge(self, job, credits):
        with patch.dict(os.environ,{'RESEARCH_DAILY_MANUAL':'1','RESEARCH_DAILY_JOB_ID':job}):
            self.quota.reserve(credits)

    def test_standing_job_scope_restart_replay_and_shared_subprocess_cap(self):
        job=self.standing()
        with self.assertRaises(ProviderUnavailable):self.quota.reserve(1)
        with self.assertRaises(ProviderUnavailable):self.charge(str(uuid4()),1)
        for credits in [8,8,8,8,8,1]:self.charge(job,credits)
        restarted=Quota(self.quota.directory,clock=lambda:self.now)
        self.assertEqual(restarted.manual_budget(restarted.read())['remaining'],0)
        with self.assertRaises(ProviderUnavailable):self.charge(job,1)
        self.assertTrue(restarted.close_manual(job))
        self.assertEqual(restarted.manual_budget(restarted.read())['dailyRemaining'],759)
        self.assertFalse(restarted.claim_manual(job),'Closed job cannot acquire a fresh 41-credit allocation')
        self.assertTrue(restarted.claim_manual(str(uuid4())))
        with self.assertRaises(ProviderUnavailable):restarted.enable_standing(800,41,0)
        with self.assertRaises(ProviderUnavailable):restarted.confirm_budget(800,self.now+1000)

    def test_standing_day_exhaustion_and_utc_rollover_never_rearm_a_job(self):
        job=self.standing(759)
        for credits in [8,8,8,8,8,1]:self.charge(job,credits)
        self.quota.close_manual(job)
        self.assertEqual(self.quota.manual_budget(self.quota.read())['dailyRemaining'],0)
        self.assertFalse(self.quota.claim_manual(str(uuid4())))
        self.now=86401
        before=self.quota.path.read_bytes()
        self.assertEqual(self.quota.manual_budget(self.quota.read())['dailyRemaining'],800)
        self.assertEqual(self.quota.path.read_bytes(),before,'Read-time rollover view must not reset/write state')
        self.assertFalse(self.quota.claim_manual(job))
        next_job=str(uuid4());self.assertTrue(self.quota.claim_manual(next_job));self.charge(next_job,1)
        self.assertEqual(sorted(self.quota.read()['standingManual']['days'].values()),[1,800])
        self.now=1000
        with self.assertRaises(ProviderUnavailable):self.quota.manual_budget(self.quota.read())

    def test_standing_active_job_crosses_midnight_with_one_total_cap(self):
        self.now=86000;job=self.standing()
        for _ in range(5):self.charge(job,8)
        self.now=86401;self.charge(job,1)
        with self.assertRaises(ProviderUnavailable):self.charge(job,1)
        state=self.quota.read()['standingManual']
        self.assertEqual(state['jobs'][job]['used'],41)
        self.assertEqual(sorted(state['days'].values()),[1,40])

    def test_standing_parallel_processes_cannot_exceed_one_job_limit(self):
        job=self.standing()
        for credits in [8,8,8,8,1]:self.charge(job,credits)
        self.now+=61
        ctx=multiprocessing.get_context('fork');gate=ctx.Event();result=ctx.Queue()
        processes=[ctx.Process(target=standing_credit_child,args=(self.quota.directory,job,self.now,gate,result)) for _ in range(2)]
        for process in processes:process.start()
        gate.set()
        for process in processes:process.join(5);self.assertEqual(process.exitcode,0)
        self.assertEqual(sorted(result.get(timeout=2) for _ in processes),['blocked','reserved'])
        self.assertEqual(self.quota.read()['standingManual']['jobs'][job]['used'],41)

    def test_standing_invalid_caps_and_corrupt_ledger_fail_closed(self):
        self.quota.initialize();self.now+=61
        for daily,job,spent in [(801,41,0),(800,42,0),(800,41,801),(True,41,0)]:
            with self.assertRaises(ProviderUnavailable):self.quota.enable_standing(daily,job,spent)
        self.quota.enable_standing(800,41,0)
        state=self.quota.read();state['standingManual']['days']['1970-01-01']=801;self.quota.write(state)
        with self.assertRaises(ProviderUnavailable):self.quota.read()

    def test_manual_allowance_is_one_job_and_closes_unused_credits(self):
        self.quota.initialize();self.now+=61
        job='11111111-1111-4111-8111-111111111111';other='22222222-2222-4222-8222-222222222222'
        with self.assertRaises(ProviderUnavailable):self.quota.confirm_budget(42,self.now+100,manual_refresh=True)
        self.quota.confirm_budget(41,self.now+100,manual_refresh=True)
        with self.assertRaises(ProviderUnavailable):self.quota.reserve(1)
        self.assertTrue(self.quota.claim_manual(job))
        with self.assertRaises(ProviderUnavailable):self.quota.claim_manual(other)
        with patch.dict(os.environ,{'RESEARCH_DAILY_MANUAL':'1','RESEARCH_DAILY_JOB_ID':other}):
            with self.assertRaises(ProviderUnavailable):self.quota.reserve(1)
        with patch.dict(os.environ,{'RESEARCH_DAILY_MANUAL':'1','RESEARCH_DAILY_JOB_ID':job}):
            self.quota.reserve(8);self.quota.reserve(1)
        self.assertGreaterEqual(self.waits[-1],60)
        self.assertEqual(self.quota.read()['accountBudget']['remaining'],32)
        self.assertFalse(self.quota.close_manual(other))
        self.assertTrue(self.quota.close_manual(job));self.assertIsNone(self.quota.read()['accountBudget'])
        self.assertEqual(self.quota.read()['lastManualClose']['unusedCredits'],32)
        self.assertFalse(self.quota.close_manual(job))
        with self.assertRaises(ProviderUnavailable):self.quota.reserve(1)

    def test_manual_deadline_does_not_renew_or_claim_after_expiry(self):
        self.quota.initialize();self.now+=61;job='11111111-1111-4111-8111-111111111111'
        self.quota.confirm_budget(41,self.now+1,manual_refresh=True);self.now+=2
        self.assertFalse(self.quota.claim_manual(job));self.assertIsNone(self.quota.read()['accountBudget'])

    def test_transfer_keeps_timestamps_unknown_account_and_cannot_repeat(self):
        source = Path(self.tmp.name) / 'legacy.json'; source.write_text('[999, 999, 900]')
        self.quota.initialize(source)
        state = self.quota.read()
        self.assertEqual(state['reservations'], [900, 999, 999]); self.assertIsNone(state['accountBudget'])
        with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        with self.assertRaises(ProviderUnavailable): self.quota.initialize(source)
        self.assertEqual(source.read_text(), '[999, 999, 900]')

    def test_transfer_quiet_window_and_rolling_capacity_survive_restart(self):
        self.quota.initialize(); self.quota.confirm_budget(50, self.now + 1000)
        self.quota.reserve(8); self.assertEqual(self.waits, [61])
        self.quota.reserve(1); self.assertEqual(self.waits, [61, 60.5])
        other = Quota(self.quota.directory, clock=lambda: self.now)
        self.assertEqual(other.read()['accountBudget']['remaining'], 41)
        self.assertEqual(other.read()['reservations'], [self.now])

    def test_unknown_expired_and_exhausted_bounds_never_reset(self):
        self.quota.initialize()
        with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        self.quota.confirm_budget(1, self.now + 62); self.now += 61
        self.quota.reserve(1)
        with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        self.now += 1000
        with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        self.assertEqual(self.quota.read()['accountBudget']['remaining'], 0)

    def test_invalid_or_missing_state_fails_closed(self):
        with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        self.quota.initialize()
        for raw in ['{broken', '{}', '{"schemaVersion":1,"reservations":[NaN]}']:
            self.quota.path.write_text(raw)
            with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
            self.assertEqual(self.quota.path.read_text(), raw)

    def test_invalid_legacy_state_never_creates_empty_ledger(self):
        source = Path(self.tmp.name) / 'legacy.json'; source.write_text('invalid')
        with self.assertRaises(ProviderUnavailable): self.quota.initialize(source)
        self.assertFalse(self.quota.path.exists())

    def test_bad_reservation_clock_and_write_failure_cannot_clear_budget(self):
        self.ready()
        for value in [0, 9, -1, True, 1.5]:
            with self.assertRaises(ProviderUnavailable): self.quota.reserve(value)
        state = self.quota.read(); state['reservations'] = [self.now + 100]
        self.quota.write(state)
        with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        state['reservations'] = []; self.quota.write(state)
        with patch('provider_quota.os.replace', side_effect=OSError('write failed')):
            with self.assertRaises(ProviderUnavailable): self.quota.reserve(1)
        self.assertEqual(self.quota.read()['accountBudget']['remaining'], 100)

    def test_concurrent_processes_share_durable_remaining_bound(self):
        # Exactly one process can reserve the final 8 credits. No process waits a real minute.
        quota = Quota(Path(self.tmp.name) / 'processes'); quota.initialize()
        state = quota.read(); state['notBefore'] = 0; quota.write(state)
        quota.confirm_budget(8, time.time() + 600)
        context = multiprocessing.get_context('spawn'); gate = context.Event(); result = context.Queue()
        children = [context.Process(target=credit_child, args=(quota.directory, gate, result)) for _ in range(2)]
        for child in children: child.start()
        gate.set()
        outcomes = [result.get(timeout=10) for _ in children]
        for child in children:
            child.join(10); self.assertEqual(child.exitcode, 0)
        self.assertCountEqual(outcomes, ['reserved', 'blocked'])
        self.assertEqual(quota.read()['accountBudget']['remaining'], 0)
        self.assertEqual(len(quota.read()['reservations']), 8)


if __name__ == '__main__': unittest.main(verbosity=2)
