"""Offline job lifecycle/provider-failure checks with isolated fake connections."""
import importlib.util
import json
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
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
    def test_invalid_bars_cannot_replace_cached_values(self):
        self.assertEqual(worker.valid_bars([{"dt": "2026-02-30", "o": 1, "h": 2, "l": 0, "c": 1}, {"dt": "2026-09-21", "o": 1, "h": 0, "l": 0, "c": 1}]), [])

    def test_success_progresses_all_markets_and_releases_lock(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            (base / ".ff_calendar_cache.json").write_text(json.dumps({"fetched": datetime.now().timestamp()}))
            conn = Connection()
            worker.run(conn, "fixture-job", fake_source(base))
            final = [params for sql, params in conn.calls if "set status=%s" in sql][0]
            self.assertEqual(final[0], "succeeded")
            self.assertEqual(final[2], 17)
            self.assertEqual(len([sql for sql, _ in conn.calls if "insert into fx_tracker_cache" in sql]), 18)
            self.assertIn("pg_advisory_unlock", conn.calls[-1][0])

    def test_failed_providers_retain_market_cache_and_record_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            conn = Connection()
            worker.run(conn, "fixture-job", fake_source(Path(tmp), fail=True))
            self.assertFalse(any("insert into fx_tracker_cache" in sql for sql, _ in conn.calls))
            final = [params for sql, params in conn.calls if "set status=%s" in sql][0]
            self.assertEqual(final[0], "failed")
            self.assertEqual(len(final[3].obj), 17)

    def test_duplicate_worker_cannot_fetch(self):
        conn = Connection(locked=False)
        worker.run(conn, "fixture-job", None)
        self.assertEqual(len(conn.calls), 2)
        self.assertIn("another worker holds", conn.calls[-1][0])


if __name__ == "__main__":
    unittest.main()
