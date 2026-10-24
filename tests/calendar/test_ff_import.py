"""Offline normalization and optional rollback-only PostgreSQL acceptance."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import copy
import importlib.util
import os
from datetime import UTC, datetime
from pathlib import Path
import unittest

SPEC = importlib.util.spec_from_file_location('ff_import', Path(__file__).parents[2] / 'ingestion/ff_calendar_import.py')
ff = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ff)
NOW = datetime(2026, 10, 5, 12, tzinfo=UTC)


def cache(forecast='3.0%', fetched=None):
    return {'fetched': fetched or NOW.timestamp(), 'data': [
        {'title': 'CPI y/y', 'country': 'USD', 'date': '2026-10-06T08:30:00-04:00',
         'impact': 'High', 'forecast': forecast, 'previous': '2.9%'}]}


class Normalization(unittest.TestCase):
    def test_forecast_and_time_changes_preserve_same_day_identity(self):
        a = cache(); b = cache('3.1%'); b['data'][0]['date'] = '2026-10-06T09:00:00-04:00'
        first, second = ff.normalize_cache(a, NOW)[1][0], ff.normalize_cache(b, NOW)[1][0]
        self.assertEqual(first['id'], second['id'])
        self.assertNotEqual(first['hash'], second['hash'])

    def test_cross_day_change_is_not_guessed(self):
        a = cache(); b = copy.deepcopy(a); b['data'][0]['date'] = '2026-10-07T08:30:00-04:00'
        self.assertNotEqual(ff.normalize_cache(a, NOW)[1][0]['id'], ff.normalize_cache(b, NOW)[1][0]['id'])

    def test_preserve_zero_and_unknown(self):
        event = ff.normalize_cache(cache('0'), NOW)[1][0]
        self.assertEqual(event['forecast'], '0')
        self.assertIsNone(ff.normalize_cache(cache(''), NOW)[1][0]['forecast'])

    def test_malformed_cache_rejected(self):
        cases = [None, {'fetched': True, 'data': []}, cache(fetched=NOW.timestamp()+60)]
        for value in cases:
            with self.subTest(value=value), self.assertRaises(ValueError):
                ff.normalize_cache(value, NOW)

    def test_ambiguous_duplicates_and_naive_time_rejected(self):
        a = cache(); a['data'].append(copy.deepcopy(a['data'][0]))
        b = cache(); b['data'][0]['date'] = '2026-10-06T08:30:00'
        for value in [a, b]:
            with self.assertRaises(ValueError):
                ff.normalize_cache(value, NOW)

    def test_repeated_release_rows_are_preserved_and_flagged(self):
        value = cache(); other = copy.deepcopy(value['data'][0])
        other['date'] = '2026-10-06T08:31:00-04:00'
        other['previous'] = '2.8%'
        value['data'].append(other)
        events = ff.normalize_cache(value, NOW)[1]
        self.assertEqual(len(events), 2)
        self.assertNotEqual(events[0]['id'], events[1]['id'])
        self.assertTrue(all(event['quality'] == 'ambiguous-source' for event in events))

    def test_new_actual_schema_requires_dedicated_adapter(self):
        value = cache(); value['data'][0]['actual'] = '3.2%'
        with self.assertRaises(ValueError):
            ff.normalize_cache(value, NOW)


@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'), 'PostgreSQL acceptance opt-in')
class DatabaseAcceptance(unittest.TestCase):
    def test_atomic_idempotent_history_and_last_good(self):
        import psycopg
        from uuid import uuid4
        with psycopg.connect(os.environ['CALENDAR_TEST_DATABASE_URL']) as conn:
            # Isolated schema and records roll back: no production table writes.
            schema = 'calendar_test_' + uuid4().hex
            conn.execute(f'create schema {schema}')
            conn.execute(f'set local search_path to {schema},public')
            migration = (Path(__file__).parents[2] / 'database/migrations/031_shared_ff_calendar.sql').read_text()
            conn.execute(migration.removeprefix('begin;').replace('commit;', ''))
            extra = (Path(__file__).parents[2] / 'database/migrations/032_ff_calendar_refresh.sql').read_text()
            conn.execute(extra.removeprefix('begin;').replace('commit;', ''))
            results_schema = (Path(__file__).parents[2] / 'database/migrations/033_ff_calendar_results.sql').read_text()
            conn.execute(results_schema.removeprefix('begin;').replace('commit;', ''))
            a = cache()
            self.assertEqual(ff.archive(conn, a, NOW)['revisions'], 1)
            self.assertTrue(ff.archive(conn, a, NOW)['duplicateSnapshot'])
            b = cache('3.1%', NOW.timestamp()+60)
            later = datetime.fromtimestamp(NOW.timestamp()+180, UTC)
            self.assertEqual(ff.archive(conn, b, later)['revisions'], 1)
            c = cache('3.1%', NOW.timestamp()+120)
            self.assertEqual(ff.archive(conn, c, later)['revisions'], 0)
            d = cache('3.0%', NOW.timestamp()+180)
            self.assertEqual(ff.archive(conn, d, later)['revisions'], 1)
            saved = conn.execute('select forecast_text from calendar_event_revisions order by observed_at').fetchall()
            self.assertEqual(saved, [('3.0%',), ('3.1%',), ('3.0%',)])
            self.assertEqual(conn.execute('select count(*) from calendar_occurrences').fetchone()[0], 1)
            with self.assertRaises(ValueError), conn.transaction():
                ff.archive(conn, cache('9.9%'), later)
            self.assertEqual(conn.execute('select count(*) from calendar_source_snapshots').fetchone()[0], 4)
            with self.assertRaises(ValueError):
                ff.archive(conn, {'fetched': NOW.timestamp(), 'data': []}, NOW)
            self.assertEqual(conn.execute('select count(*) from calendar_event_revisions').fetchone()[0], 3)
            conn.rollback()


if __name__ == '__main__':
    unittest.main()
