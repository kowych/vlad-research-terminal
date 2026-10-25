"""FF refresh safety: injected providers and isolated retained PostgreSQL schemas."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import importlib.util
import os
import sys
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
import io
from pathlib import Path
from datetime import UTC, datetime, timedelta
from uuid import uuid4
ROOT=Path(__file__).parents[2]
sys.path.insert(0,str(ROOT/'ingestion'))
import ff_calendar_refresh as worker
import psycopg

class RetryPolicy(unittest.TestCase):
    def test_full_weeks_follow_warsaw_week_and_ff_sunday_rollover(self):
        for now,primary,other,expected,other_name in [
            (datetime(2026,10,5,12,tzinfo=UTC),'2026-10-06','2026-10-13','2026-10-04','next'),
            (datetime(2026,10,25,10,tzinfo=UTC),'2026-10-27','2026-10-20','2026-10-25','last'),
        ]:
            def cache(day):
                return {'fetched':now.timestamp(),'data':[{'title':'CPI y/y','country':'USD','date':day+'T08:30:00-04:00','impact':'High','forecast':'3.0%','previous':'2.9%'}]}
            with patch.object(worker,'fetch_feed',side_effect=[cache(primary),cache(other)]) as fetch:
                first,second,_=worker.full_week_fetchers(now)
                self.assertEqual(first()['data'][0]['date'][:10],primary)
                self.assertEqual(second()['data'][0]['date'][:10],other)
                self.assertEqual(fetch.call_args_list[1].args,(other_name,))
            with patch.object(worker,'fetch_feed',side_effect=[cache(primary),cache(primary)]):
                first,second,_=worker.full_week_fetchers(now);first()
                with self.assertRaises(worker.FeedError):second()

    def test_retry_after_seconds_date_and_invalid(self):
        now=datetime(2026,10,5,12,tzinfo=UTC)
        self.assertEqual(worker.retry_seconds('7200',now),7200)
        self.assertEqual(worker.retry_seconds('Mon, 05 Oct 2026 14:00:00 GMT',now),7200)
        self.assertEqual(worker.retry_seconds('invalid',now),0)
        self.assertEqual(worker.retry_seconds('-5',now),0)

    def test_transport_bounds_json_and_rate_limit(self):
        class Response:
            status=200
            def __init__(self,data):self.data=data
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self,limit):return self.data[:limit]
        for payload,code in [(b'invalid','invalid-payload'),(b'x'*(worker.MAX_BYTES+1),'payload-too-large')]:
            with patch.object(worker,'urlopen',return_value=Response(payload)):
                with self.assertRaises(worker.FeedError) as failure:worker.fetch_feed()
                self.assertEqual(failure.exception.code,code)
        error=HTTPError(worker.SOURCE_URL,429,'limit',{'Retry-After':'7200'},io.BytesIO())
        with patch.object(worker,'urlopen',side_effect=error):
            with self.assertRaises(worker.FeedError) as failure:worker.fetch_feed()
            self.assertEqual(failure.exception.code,'rate-limited')
            self.assertEqual(failure.exception.retry_after,7200)
        with patch.object(worker,'urlopen',side_effect=TimeoutError('private diagnostic')):
            with self.assertRaises(worker.FeedError) as failure:worker.fetch_feed()
            self.assertEqual(failure.exception.code,'provider-unavailable')

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'PostgreSQL opt-in')
class RefreshAcceptance(unittest.TestCase):
    def setUp(self):
        self.conn=psycopg.connect(os.environ['CALENDAR_TEST_DATABASE_URL'],autocommit=True)
        self.schema='ff_refresh_test_'+uuid4().hex
        self.conn.execute(f'create schema {self.schema}')
        self.conn.execute(f'set search_path to {self.schema},public')
        for migration in ['031_shared_ff_calendar.sql','032_ff_calendar_refresh.sql','033_ff_calendar_results.sql']:
            self.conn.execute((ROOT/'database/migrations'/migration).read_text())
    def tearDown(self):
        self.conn.close() # Schemas retained: no destructive cleanup.
    def cache(self,title='Fixture CPI',forecast='3.0%'):
        now=datetime.now(UTC)
        return {'fetched':now.timestamp(),'data':[{'title':title,'country':'USD','date':now.isoformat(),'impact':'High','forecast':forecast,'previous':'2.9%'}]}
    def due(self):
        self.conn.execute("update calendar_refresh_state set next_allowed_at=now()-interval '1 second'")
    def test_one_job_cooldown_and_success_with_unchanged_values(self):
        job=worker.enqueue(self.conn)
        self.assertIsNone(worker.enqueue(self.conn))
        self.assertEqual(worker.run(self.conn,job,self.cache)['revisions'],1)
        self.assertIsNone(worker.enqueue(self.conn))
        health=self.conn.execute('select status,last_successful_check_at,failure_count from calendar_refresh_state').fetchone()
        self.assertEqual(health[0],'succeeded');self.assertIsNotNone(health[1]);self.assertEqual(health[2],0)
        self.due();job=worker.enqueue(self.conn)
        value=self.cache();value['data'][0]['date']=self.conn.execute('select raw_payload from calendar_source_snapshots limit 1').fetchone()[0][0]['date']
        self.assertEqual(worker.run(self.conn,job,lambda:value)['revisions'],0)
        self.assertEqual(self.conn.execute('select count(*) from calendar_snapshot_members').fetchone()[0],2)
    def test_rate_limit_retains_last_good_and_honors_retry_after(self):
        worker.run(self.conn,worker.enqueue(self.conn),self.cache)
        before=self.conn.execute('select last_successful_check_at from calendar_refresh_state').fetchone()[0]
        self.due()
        def rate_limited():raise worker.FeedError('rate-limited',7200)
        self.assertEqual(worker.run(self.conn,worker.enqueue(self.conn),rate_limited),{'error':'rate-limited'})
        row=self.conn.execute('select status,last_successful_check_at,extract(epoch from next_allowed_at-now()) from calendar_refresh_state').fetchone()
        self.assertEqual(row[0],'failed');self.assertEqual(row[1],before);self.assertGreater(row[2],7190)
        self.assertEqual(self.conn.execute('select count(*) from calendar_event_revisions').fetchone()[0],1)
    def test_malformed_payload_rollback_and_backoff(self):
        worker.run(self.conn,worker.enqueue(self.conn),self.cache)
        self.due();value=self.cache();value['data']=[value['data'][0],dict(value['data'][0])]
        self.assertEqual(worker.run(self.conn,worker.enqueue(self.conn),lambda:value),{'error':'invalid-payload'})
        self.assertEqual(self.conn.execute('select count(*) from calendar_source_snapshots').fetchone()[0],1)
        self.due()
        def offline():raise worker.FeedError('provider-unavailable')
        worker.run(self.conn,worker.enqueue(self.conn),offline)
        self.assertGreater(self.conn.execute('select extract(epoch from next_allowed_at-now()) from calendar_refresh_state').fetchone()[0],7190)
    def test_session_lock_blocks_a_second_worker(self):
        job=worker.enqueue(self.conn)
        with psycopg.connect(os.environ['CALENDAR_TEST_DATABASE_URL'],autocommit=True) as other:
            other.execute('select pg_advisory_lock(%s)',(worker.LOCK,))
            self.assertEqual(worker.run(self.conn,job,lambda:self.fail('Duplicate provider call')),'busy')
            other.execute('select pg_advisory_unlock(%s)',(worker.LOCK,))
        self.assertEqual(worker.run(self.conn,job,self.cache)['revisions'],1)
    def test_abandoned_job_waits_for_cooldown_then_recovers(self):
        old=worker.enqueue(self.conn)
        self.conn.execute("update calendar_refresh_state set status='running',updated_at=now()-interval '3 minutes'")
        self.assertIsNone(worker.enqueue(self.conn))
        self.due();new=worker.enqueue(self.conn);self.assertNotEqual(old,new)
        self.assertEqual(worker.run(self.conn,old,lambda:self.fail('Expired worker fetched')),'skipped')
        self.assertEqual(worker.run(self.conn,new,self.cache)['revisions'],1)
    def test_membership_removal_preserves_history(self):
        value=self.cache();second=dict(value['data'][0]);second['title']='Other release';value['data'].append(second)
        worker.run(self.conn,worker.enqueue(self.conn),lambda:value)
        self.due();next_value=self.cache();next_value['data'][0]['date']=value['data'][0]['date']
        worker.run(self.conn,worker.enqueue(self.conn),lambda:next_value)
        self.assertEqual(self.conn.execute('select count(*) from calendar_occurrences').fetchone()[0],2)
        self.assertEqual(self.conn.execute('select count(*) from calendar_event_revisions').fetchone()[0],2)
        self.assertEqual(self.conn.execute('select event_count from calendar_source_snapshots order by acquired_at desc limit 1').fetchone()[0],1)

if __name__=='__main__':unittest.main()
