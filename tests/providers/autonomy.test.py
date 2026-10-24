"""Run the actual Node → Python worker closure with Brain inaccessible and fixture HTTP/SQL."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'ingestion'))
from provider_quota import Quota


class AutonomyTests(unittest.TestCase):
    def run_worker(self, scope, *, mode='success', confirmed=True):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for folder in ['scripts', 'ingestion', 'data']: (root / folder).mkdir()
            for name in ['daily-worker.mjs', 'macro-worker-env.mjs']:
                shutil.copy2(ROOT / 'scripts' / name, root / 'scripts' / name)
            for name in ['fx_tracker_refresh.py', 'price_location.py', 'provider_config.py', 'provider_quota.py', 'twelve_data.py']:
                shutil.copy2(ROOT / 'ingestion' / name, root / 'ingestion' / name)
            for name in ['market-catalog.json', 'price-location.json']:
                shutil.copy2(ROOT / 'data' / name, root / 'data' / name)
            # No .env, Brain configuration, legacy module or legacy sidecar in the artifact.
            (root / 'node_modules').symlink_to(ROOT / 'node_modules', target_is_directory=True)
            (root / 'package.json').write_text('{"type":"module"}')
            quota = Quota(root / 'quota'); quota.initialize()
            state = quota.read(); state['notBefore'] = 0; quota.write(state)
            if scope == '--td-acceptance':
                quota.authorize_acceptance('11111111-1111-4111-8111-111111111111', quota.clock()+120, 1, quota.clock(), live_authorized=True)
            elif confirmed: quota.confirm_budget(1000, quota.clock() + 3600)
            trace = root / 'trace.jsonl'; fixture = Path(__file__).with_name('worker-fixture')
            env = {**os.environ, 'FX_TRACKER_PYTHON': sys.executable, 'DATABASE_URL': 'postgresql://fixture@127.0.0.1:1/research_test',
                   'FX_TRACKER_VAULT_PATH': '/__brain_unavailable__', 'TWELVEDATA_API_KEY': 'fixture-not-a-key',
                   'TWELVEDATA_STATE_DIR': str(quota.directory), 'AUTO_DATA_REFRESH_ENABLED': '0',
                   'PROVIDER_FIXTURE_TRACE': str(trace), 'PROVIDER_FIXTURE_MODE': mode,
                   'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONPATH': str(fixture) + os.pathsep + str(root / 'ingestion')}
            command = [shutil.which('node'), '--require', str(fixture / 'no-network.cjs'),
                       'scripts/daily-worker.mjs', '11111111-1111-4111-8111-111111111111', scope]
            if os.environ.get('PROVIDER_TEST_OS_SANDBOX') == '1':
                vault = Path.home() / 'Documents/Brain'
                policy = f'(version 1)(allow default)(deny file-read* file-write* (subpath "{vault}"))(deny network*)'
                command = ['/usr/bin/sandbox-exec', '-p', policy, *command]
            completed = subprocess.run(command, cwd=root, env=env, capture_output=True, text=True, timeout=20)
            self.assertEqual(completed.returncode, 1 if scope == '--td-acceptance' and mode == 'failure' else 0, completed.stderr[-1000:])
            events = [json.loads(line) for line in trace.read_text().splitlines()]
            self.assertFalse(any(e['kind'] == 'forbidden-brain-access' for e in events))
            self.assertNotIn('fixture-not-a-key', completed.stdout + completed.stderr)
            self.assertTrue(any(e['kind'] == 'lock-released' for e in events))
            return events, quota.read()

    def test_prices_h1_poi_and_daily_run_without_brain(self):
        for scope in ['--prices-only', '--h1-only', '--poi-only', '--daily-data']:
            with self.subTest(scope=scope):
                events, state = self.run_worker(scope)
                self.assertIn({'kind': 'final-status', 'status': 'succeeded'}, events)
                self.assertTrue(any(e['kind'] == 'cache-write' for e in events))
                self.assertLess(state['accountBudget']['remaining'], 1000)

    def test_failure_retains_last_good_inputs_and_records_failure(self):
        events, state = self.run_worker('--prices-only', mode='failure')
        self.assertIn({'kind': 'final-status', 'status': 'failed'}, events)
        self.assertFalse(any(e['kind'] == 'cache-write' for e in events))
        self.assertLess(state['accountBudget']['remaining'], 1000)  # Failed calls still cost a reservation.

    def test_bounded_worker_calls_only_one_provider_and_saves_only_eur_usd(self):
        events, state = self.run_worker('--td-acceptance')
        requests = [e for e in events if e['kind']=='http-fixture']
        self.assertEqual(len(requests),1)
        self.assertEqual(requests[0]['provider'],'api.twelvedata.com')
        writes = [e for e in events if e['kind']=='cache-write']
        self.assertEqual(len(writes),1)
        self.assertEqual(writes[0]['key'],'market:EUR/USD')
        self.assertEqual(writes[0]['rows'],60)
        self.assertEqual(writes[0]['provider'],'Twelve Data daily OHLC')
        self.assertTrue(writes[0]['instrument']); self.assertTrue(writes[0]['series'])
        self.assertIsNone(state['accountBudget'])
        self.assertEqual(len(state['reservations']),1)

    def test_bounded_worker_transport_failure_saves_nothing_and_does_not_retry(self):
        events, state = self.run_worker('--td-acceptance',mode='failure')
        self.assertEqual(len([e for e in events if e['kind']=='http-fixture']),1)
        self.assertFalse(any(e['kind']=='cache-write' for e in events))
        self.assertIn({'kind':'final-status','status':'failed'},events)
        self.assertEqual(len(state['reservations']),1)

    def test_unknown_account_budget_sends_no_td_request(self):
        events, state = self.run_worker('--prices-only', confirmed=False)
        self.assertIsNone(state['accountBudget'])
        self.assertFalse(any(e.get('provider') == 'api.twelvedata.com' for e in events))
        self.assertIn({'kind': 'final-status', 'status': 'partial'}, events)  # Yahoo fixtures remain independent.


if __name__ == '__main__': unittest.main(verbosity=2)
