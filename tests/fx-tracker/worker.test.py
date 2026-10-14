"""Offline job lifecycle/provider-failure checks with isolated fake connections."""
import importlib.util
import json
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("tracker_worker", ROOT / "ingestion/fx_tracker_refresh.py")
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)


class Result:
    def __init__(self, row):
        self.row = row
    def fetchone(self):
        return self.row


class Connection:
    def __init__(self, locked=True):
        self.calls, self.locked = [], locked
    def execute(self, sql, params=()):
        self.calls.append((sql, params))
        if "pg_try_advisory_lock" in sql:
            return Result((self.locked,))
        return Result(("job",))


def fake_source(base, fail=False):
    row = {"dt": "2026-09-21", "o": 1, "h": 2, "l": 0.5, "c": 1.5}
    def td(pairs, *_):
        return {} if fail else {pair: [row] for pair in pairs}
    return SimpleNamespace(BASE=str(base), WARSAW=ZoneInfo("Europe/Warsaw"), TD_KEY="fixture-not-a-key",
        YAHOO_SYMBOLS={"USOIL": "CL=F", "XAG/USD": "SI=F", "SP500": "^GSPC", "NAS100": "^NDX", "GER40": "^GDAXI", "EU50": "^STOXX50E"},
        YAHOO_NOTE={pair: "fixture provider" for pair in worker.UNIVERSE},
        fetch_td=td, fetch_yahoo=lambda *_: [] if fail else [row], _calendar_raw=lambda: ([], "cache"), tracker_calendar_rows=lambda *_: [])


class WorkerTests(unittest.TestCase):
    def setUp(self):
        mock=patch.object(worker,'refresh_countries',return_value={})
        self.country_refresh=mock.start()
        self.addCleanup(mock.stop)

    def test_invalid_bars_cannot_replace_cached_values(self):
        self.assertEqual(worker.valid_bars([{"dt": "2026-02-30", "o": 1, "h": 2, "l": 0, "c": 1}, {"dt": "2026-09-21", "o": 1, "h": 0, "l": 0, "c": 1}]), [])

    def test_success_progresses_all_markets_and_releases_lock(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            (base / ".ff_calendar_cache.json").write_text(json.dumps({"fetched": datetime.now().timestamp(), "data": []}))
            conn = Connection()
            source = fake_source(base)
            source._calendar_raw = lambda: self.fail("Price refresh must not fetch the calendar")
            worker.run(conn, "fixture-job", source)
            final = [params for sql, params in conn.calls if "set status=%s" in sql][0]
            self.assertEqual(final[0], "succeeded")
            self.assertEqual(final[2], 17)
            self.assertEqual(len([sql for sql, _ in conn.calls if "insert into fx_tracker_cache" in sql]), 17)
            self.assertIn("pg_advisory_unlock", conn.calls[-1][0])
            self.country_refresh.assert_called_once()

    def test_failed_providers_retain_market_cache_and_record_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            conn = Connection()
            worker.run(conn, "fixture-job", fake_source(Path(tmp), fail=True))
            self.assertFalse(any("insert into fx_tracker_cache" in sql for sql, _ in conn.calls))
            final = [params for sql, params in conn.calls if "set status=%s" in sql][0]
            self.assertEqual(final[0], "failed")
            self.assertEqual(len(final[3].obj), 17)

    def test_market_records_carry_catalog_identity_and_actual_acquisition(self):
        conn = Connection()
        acquired = datetime(2026, 9, 21, 15, 0, tzinfo=ZoneInfo("Europe/Warsaw"))
        worker.save_record(conn, "market:USOIL", acquired, "fixture provider", {"bars": []})
        payload = conn.calls[0][1][-1].obj
        self.assertEqual(payload["instrumentId"], "wti-crude")
        self.assertEqual(payload["seriesId"], "wti-crude.yahoo.d1.v1")
        self.assertEqual(payload["acquiredAt"], acquired.isoformat())
        self.assertEqual(payload["lastSuccessfulCheckAt"], acquired.isoformat())
        self.assertNotIn("sourcePublishedAt", payload)

    def test_duplicate_worker_cannot_fetch(self):
        conn = Connection(locked=False)
        worker.run(conn, "fixture-job", None)
        self.assertEqual(len(conn.calls), 2)
        self.assertIn("another worker holds", conn.calls[-1][0])
        self.country_refresh.assert_not_called()

    def test_country_failure_does_not_erase_successful_prices(self):
        self.country_refresh.return_value={'updated':3,'unchanged':4,'failed':2,'completed':9,'total':9}
        conn=Connection()
        worker.run(conn,'job',fake_source(Path('/fixture')))
        final=[params for sql,params in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[0],'partial')
        self.assertEqual(final[2],26)
        self.assertIn('Country series: 7 checked, 2 failed',final[1])
        self.assertEqual(len([sql for sql,_ in conn.calls if 'insert into fx_tracker_cache' in sql]),17)

    def test_country_check_survives_price_provider_failure(self):
        self.country_refresh.return_value={'unchanged':1,'completed':1,'total':1}
        conn=Connection();worker.run(conn,'job',fake_source(Path('/fixture'),fail=True))
        final=[params for sql,params in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[0],'partial')
        self.assertIn('Country series: 1 checked',final[1])
        self.country_refresh.assert_called_once()

    def test_unavailable_country_worker_is_explicit_and_prices_only_skips_it(self):
        self.country_refresh.return_value={'unavailable':True}
        conn=Connection();worker.run(conn,'job',fake_source(Path('/fixture')))
        final=[params for sql,params in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[0],'partial');self.assertIn('Country check unavailable',final[1])
        self.country_refresh.reset_mock()
        conn=Connection();worker.run(conn,'job',fake_source(Path('/fixture')),prices_only=True)
        self.country_refresh.assert_not_called()
        final=[params for sql,params in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[0],'succeeded');self.assertEqual(final[1],'Prices updated')


if __name__ == "__main__":
    unittest.main()
