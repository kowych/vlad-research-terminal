"""Offline job lifecycle/provider-failure checks with isolated fake connections."""
import importlib.util
import json
import tempfile
import sys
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

    def test_daily_request_has_enough_history_without_extra_batches(self):
        source = fake_source(Path('/fixture'))
        calls = []
        original = source.fetch_td
        def fetch(pairs, interval, size):
            calls.append((list(pairs), interval, size))
            return original(pairs, interval, size)
        source.fetch_td = fetch
        worker.run(Connection(), 'fixture-job', source, prices_only=True)
        self.assertTrue(calls)
        self.assertTrue(all(interval == '1day' and size == 60 for _, interval, size in calls))
        self.assertEqual(sum(len(pairs) for pairs, _, _ in calls), len(worker.UNIVERSE) - len(worker.YAHOO_SYMBOLS))

    def test_h1_only_uses_two_symbols_and_preserves_d1_country_work(self):
        from datetime import timedelta
        source=fake_source(Path('/fixture'))
        now=datetime(2026,10,15,16,0)
        rows=[{'dt':(now-timedelta(hours=i)).strftime('%Y-%m-%d %H:%M:%S'),'o':100,'h':101,'l':99,'c':100} for i in range(1000)]
        calls=[]
        def fetch(pairs,interval,size):
            calls.append((pairs,interval,size))
            return {pair:rows for pair in pairs}
        source.fetch_td=fetch
        conn=Connection();worker.run(conn,'job',source,h1_only=True)
        self.assertEqual(calls,[(['XAU/USD','EUR/USD'],'1h',1000)])
        self.country_refresh.assert_not_called()
        writes=[params for sql,params in conn.calls if 'insert into fx_tracker_cache' in sql]
        self.assertEqual([r[0] for r in writes],['h1:xau-usd','h1:eur-usd'])
        self.assertEqual(len(writes[0][-1].obj['bars']),sum(1 for row in rows if datetime.strptime(row['dt'],'%Y-%m-%d %H:%M:%S').weekday()<5))
        self.assertEqual(writes[0][-1].obj['interval'],'1h')
        final=[p for sql,p in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[:3],('succeeded','H1 updated',2))

    def test_bad_h1_retains_previous_cache_and_redacts_source_errors(self):
        source=fake_source(Path('/fixture'),fail=True);conn=Connection()
        worker.run(conn,'job',source,h1_only=True)
        self.assertFalse(any('insert into fx_tracker_cache' in sql for sql,_ in conn.calls))
        final=[p for sql,p in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[0],'failed');self.assertEqual(len(final[3].obj),2)

    def test_h1_dst_fold_and_invalid_interval_fail_closed(self):
        row={'dt':'2026-10-25 02:00:00','o':1,'h':2,'l':.5,'c':1}
        self.assertEqual(worker.hourly_bars([row]),[])
        row['dt']='2026-10-15 02:30:00'
        self.assertEqual(worker.hourly_bars([row]),[])

    def test_duplicate_worker_cannot_fetch(self):
        conn = Connection(locked=False)
        worker.run(conn, "fixture-job", None)
        self.assertEqual(len(conn.calls), 2)
        self.assertIn("another worker holds", conn.calls[-1][0])
        self.country_refresh.assert_not_called()

    def test_daily_refresh_collects_prices_and_screening_without_country_or_policy(self):
        conn=Connection()
        result={'completed':30,'total':30,'success':30,'failed':[]}
        with patch.dict(sys.modules,{'price_location':SimpleNamespace(refresh=lambda *a,**kw:result)}), patch.object(worker,'refresh_policy_publishers') as policy:
            worker.run(conn,'job',fake_source(Path('/fixture')),daily_data=True)
        self.country_refresh.assert_not_called()
        policy.assert_not_called()
        final=[p for sql,p in conn.calls if 'set status=%s' in sql][0]
        self.assertEqual(final[0],'succeeded')
        self.assertEqual(final[2],47)
        self.assertNotIn('Country',final[1])

    def test_managed_prices_do_not_release_the_full_refresh_singleton(self):
        conn=Connection()
        result={'completed':30,'total':30,'success':30,'failed':[]}
        with patch.dict(sys.modules,{'price_location':SimpleNamespace(refresh=lambda *a,**kw:result)}):
            outcome=worker.run(conn,'job',fake_source(Path('/fixture')),daily_data=True,managed=True)
        self.assertEqual(outcome['status'],'succeeded')
        self.assertFalse(any('set status=%s' in sql for sql,_ in conn.calls))
        self.country_refresh.assert_not_called()

    def test_managed_failure_diagnostics_survive_without_exception_text(self):
        source=fake_source(Path('/fixture'))
        source.fetch_td=lambda *_: (_ for _ in ()).throw(ValueError('SECRET'))
        source.failure_code=lambda _: 'td-account-budget-unconfirmed'
        result={'completed':30,'total':30,'success':0,'failed':['EUR/USD H4'],'errors':[{'input':'Twelve Data H4','code':'td-account-budget-unconfirmed'}]}
        with patch.dict(sys.modules,{'price_location':SimpleNamespace(refresh=lambda *a,**kw:result)}):
            outcome=worker.run(Connection(),'job',source,daily_data=True,managed=True)
        self.assertEqual(outcome['status'],'partial')
        self.assertEqual(outcome['tdReservedCredits'],0)
        self.assertTrue(any(e['input']=='Twelve Data H4' for e in outcome['errors']))
        self.assertNotIn('SECRET',json.dumps(outcome))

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


class CombinedRefreshTests(unittest.TestCase):
    def setUp(self):
        self.policy_patch=patch.object(worker,'refresh_policy_publishers',return_value={'checked':7,'failed':0,'skipped':0})
        self.policy=self.policy_patch.start();self.addCleanup(self.policy_patch.stop)

    def test_all_data_combines_prices_screening_and_country_offsets(self):
        conn=Connection()
        def poi(_conn,_mc,heartbeat):
            heartbeat('Checking H4',28,[],28)
            return {'completed':28,'total':28,'failed':[],'success':28}
        with patch.dict(sys.modules,{'price_location':SimpleNamespace(refresh=poi)}),patch.object(worker,'refresh_countries',return_value={'completed':1}) as countries:
            worker.run(conn,'job',fake_source(Path('/fixture')),all_data=True)
        self.assertEqual(countries.call_args.args[2],45)
        self.policy.assert_called_once()
        final=[args for sql,args in conn.calls if "finished_at=now()" in sql][-1]
        self.assertEqual(final[0],'succeeded');self.assertEqual(final[2],46)
        self.assertTrue(any(args[3]==45 for sql,args in conn.calls if 'total = coalesce' in sql and len(args)>3))
    def test_poi_failure_retains_prices_and_still_checks_countries(self):
        conn=Connection()
        def fail(*args):raise RuntimeError('fixture provider unavailable')
        with patch.dict(sys.modules,{'price_location':SimpleNamespace(refresh=fail)}),patch.object(worker,'refresh_countries',return_value={'completed':0}) as countries:
            worker.run(conn,'job',fake_source(Path('/fixture')),all_data=True)
        countries.assert_called_once()
        final=[args for sql,args in conn.calls if "finished_at=now()" in sql][-1]
        self.assertEqual(final[0],'partial');self.assertIn('Screening unavailable',final[1])

if __name__ == "__main__":
    unittest.main()
