"""Known legacy entrypoints denied before HTTP; non-TD digest workflow retained."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import shutil
import socket
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

# An explicit test input only; never imported by the application/runtime.
if len(sys.argv) < 2 or sys.argv[1].startswith('-'):
    raise SystemExit('Pass an explicit legacy source directory; no implicit vault dependency')
SOURCE = Path(sys.argv.pop(1))


class LegacyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.tmp.name); cls.code = cls.root / 'morning-digest'; cls.code.mkdir()
        for name in ['market_context.py', 'morning_digest.py', 'legacy_provider_guard.py', 'runtime_io.py', 'td_throttle.py',
                     'backtest_hist_fetch.py', 'backtest_v11_fetch_td.py', 'backtest_m5_fetch.py', 'backtest_sma20.py', 'block_scanner_live.py']:
            shutil.copy2(SOURCE / name, cls.code / name)
        (cls.root / '.brain_config.json').write_text(json.dumps({'twelvedata_api_key': 'fixture', 'fred_api_key': ''}))
        sys.path.insert(0, str(cls.code))

    @classmethod
    def tearDownClass(cls):
        sys.path.remove(str(cls.code)); cls.tmp.cleanup()

    def load(self, name):
        spec = importlib.util.spec_from_file_location('fixture_' + name, self.code / (name + '.py'))
        module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module); return module

    def setUp(self):
        self.network = patch.object(socket.socket, 'connect', side_effect=AssertionError('Network forbidden'))
        self.network.start(); self.addCleanup(self.network.stop)

    def test_every_direct_provider_entrypoint_refuses_before_http_or_throttle(self):
        from legacy_provider_guard import LegacyAcquisitionDisabled
        context = self.load('market_context'); digest = self.load('morning_digest')
        callbacks = [lambda: context.fetch_td(['EUR/USD'], '1day', 30),
                     lambda: context.get('https://api.twelvedata.com/time_series?apikey=fixture'),
                     lambda: context.get_raw('https://api.twelvedata.com/time_series'),
                     digest.fetch_price_data, digest.fetch_weekly_data,
                     lambda: digest.fetch_levels_ohlc('fixture'),
                     lambda: digest.fetch_url('https://api.twelvedata.com/time_series?apikey=fixture')]
        for name in ['backtest_hist_fetch', 'backtest_v11_fetch_td', 'backtest_m5_fetch']:
            module = self.load(name); callbacks.append(lambda module=module: module.fetch('EUR/USD', '2026-01-01', '2026-02-01'))
        sma = self.load('backtest_sma20'); sma.CACHE_DIR = str(self.root / 'missing-sma-cache')
        callbacks.append(lambda: sma.fetch_pair('EUR/USD'))
        with patch('urllib.request.urlopen') as http, patch.object(context, 'throttle') as throttle:
            for callback in callbacks:
                with self.assertRaises(LegacyAcquisitionDisabled) as caught: callback()
                self.assertNotIn('apikey', str(caught.exception))
            http.assert_not_called(); throttle.assert_not_called()
        self.assertFalse((self.code / '.td_credits.json').exists())

    def test_scanner_update_is_denied_without_reading_or_rewriting_dataset(self):
        from legacy_provider_guard import LegacyAcquisitionDisabled
        engine = SimpleNamespace(SPREAD={'XAUUSD': .35})
        blocks = SimpleNamespace(MIN_RISK_SPREAD=10)
        with patch.dict(sys.modules, {'backtest_v11_engine': engine, 'backtest_v11_blocks2': blocks}):
            scanner = self.load('block_scanner_live')
            with self.assertRaises(LegacyAcquisitionDisabled): scanner.update_data()

    def test_sma_cached_input_and_pure_context_calculations_remain_usable(self):
        sma = self.load('backtest_sma20'); sma.CACHE_DIR = str(self.root / 'cached'); Path(sma.CACHE_DIR).mkdir(exist_ok=True)
        expected = [{'date': '2026-10-21', 'o': 1, 'h': 2, 'l': .5, 'c': 1.5}]
        Path(sma.cache_path('EUR/USD')).write_text(json.dumps(expected))
        with patch('urllib.request.urlopen') as http:
            self.assertEqual(sma.fetch_pair('EUR/USD'), expected); http.assert_not_called()
        context = self.load('market_context')
        self.assertEqual(context.calc_atr([{'o': 1, 'h': 2, 'l': .5, 'c': 1.5}] * 21, 14), 1.5)

    def test_non_td_context_runs_yahoo_calendar_news_macro_without_republishing_fx(self):
        context = self.load('market_context'); names = list(context.YAHOO_SYMBOLS)
        with patch.object(sys, 'argv', ['market_context.py']), \
             patch.object(context, 'fetch_td', side_effect=AssertionError('TD must not be called')), \
             patch.object(context, 'fetch_yahoo_context', return_value=({}, {}, {})) as yahoo, \
             patch.object(context, 'fetch_calendar', return_value=([], [], set(), 'fixture')) as calendar, \
             patch.object(context, 'fetch_news', return_value=[]) as news, \
             patch.object(context, 'macro_block', return_value=('macro partial fixture', {})) as macro, \
             patch.object(context, 'publish_runtime', side_effect=AssertionError('Must not re-date FX publications')), \
             contextlib.redirect_stdout(io.StringIO()):
            context.main()
        yahoo.assert_called_once_with(names); calendar.assert_called_once(); news.assert_called_once(); macro.assert_called_once()

    def test_full_digest_keeps_non_td_publication_and_context_subprocess(self):
        digest = self.load('morning_digest')
        source = (self.code / 'morning_digest.py').read_text()
        main = source[source.index('if __name__ == "__main__":'):]
        markers = []
        replacements = {'fetch_calendar': lambda: [], 'get_today_events': lambda _: [],
            'get_week_events': lambda _: [], 'enrich_week_events_with_actuals': lambda *a: [], 'load_fred_key': lambda: '',
            'generate_morning_ritual': lambda _: {}, 'load_stoic_meditation': lambda _: {}, 'load_roy_bias': lambda _: {},
            'build_candle_analysis': lambda *a: {}, 'generate_suggestions': lambda *a: [],
            'build_markdown': lambda *a, **kw: 'fixture daily', 'save_daily': lambda md: markers.append(('daily', md)),
            'load_trading_rule': lambda _: {}, 'write_dashboard_data': lambda *a, **kw: markers.append(('dashboard', kw)),
            'fetch_price_data': lambda: self.fail('Digest must skip TD'), 'fetch_weekly_data': lambda: self.fail('Digest must skip TD')}
        for name in ['print_header', 'print_session_gate_terminal', 'print_ritual_terminal', 'print_meditation_terminal',
                     'print_day_role_banner', 'print_roy_bias_terminal', 'print_market_brief_terminal', 'print_candle_section_terminal', 'print_footer']:
            replacements[name] = lambda *a: None
        with patch.dict(digest.__dict__, {**replacements, '__name__': '__main__'}), \
             patch.object(sys, 'argv', ['morning_digest.py']), patch('subprocess.run', return_value=SimpleNamespace(returncode=0)) as child, \
             contextlib.redirect_stdout(io.StringIO()):
            exec(compile(main, str(self.code / 'morning_digest.py'), 'exec'), digest.__dict__)
        self.assertEqual([name for name, _ in markers], ['daily', 'dashboard'])
        self.assertIn('Twelve Data acquisition disabled', markers[0][1])
        self.assertTrue(child.call_args.args[0][-1].endswith('/market_context.py'))


if __name__ == '__main__': unittest.main(verbosity=2)
