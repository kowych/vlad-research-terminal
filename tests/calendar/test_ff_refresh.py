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
import json
import copy
from pathlib import Path
from datetime import UTC, datetime, timedelta
from uuid import uuid4
from zoneinfo import ZoneInfo
ROOT=Path(__file__).parents[2]
sys.path.insert(0,str(ROOT/'ingestion'))
import ff_calendar_refresh as worker
import psycopg
import ff_calendar_results as results
import ff_calendar_import as schedule

def schedule_page(events,duplicate=False):
    start=datetime(2026,11,1,tzinfo=ZoneInfo('Europe/Warsaw'))
    days=[{'dateline':int((start+timedelta(days=i)).timestamp()),'events':[]} for i in range(7)]
    for event in events:
        day=datetime.fromtimestamp(event['dateline'],start.tzinfo).date()
        days[(day-start.date()).days]['events'].append(event)
    block='window.calendarComponentStates[0] = { days: '+json.dumps(days)+'};'
    return "timezone_name: 'Europe/Warsaw';"+block+(block if duplicate else '')

def schedule_event(event_id=123,stamp='2026-11-02T00:00:00+00:00'):
    return {'id':event_id,'name':'Non-Farm Employment Change','currency':'USD','dateline':int(datetime.fromisoformat(stamp).timestamp()),
            'impactName':'high','forecast':'50K','previous':'40K','actual':'','revision':'','timeMasked':False,'leaked':False}

class RetryPolicy(unittest.TestCase):
    def test_html_schedule_preserves_instant_eastern_identity_dst_and_masking(self):
        at=datetime(2026,10,26,8,tzinfo=UTC)
        a=schedule_event(stamp='2026-11-01T04:30:00+00:00');b={**schedule_event(124,'2026-11-01T06:30:00+00:00'),'name':'Other release','timeMasked':True}
        cache=results.parse_next_schedule(schedule_page([a,b],True),at,'2026-11-01')
        self.assertEqual(len(cache['data']),2)
        self.assertEqual({r['date'][-6:] for r in cache['data']},{'-04:00','-05:00'})
        self.assertEqual(datetime.fromisoformat(cache['data'][0]['date']).timestamp(),a['dateline'])
        self.assertTrue(cache['data'][1]['timeMasked'])
        native={**cache,'source_url':schedule.NEXT_SOURCE_URL,'data':[{k:r[k] for k in ('title','country','date','impact','forecast','previous')} for r in cache['data']]}
        self.assertEqual([e['id'] for e in schedule.normalize_cache(cache,at)[1]],[e['id'] for e in schedule.normalize_cache(native,at)[1]])

    def test_html_wrong_empty_conflicting_or_unusable_schedule_never_claims_coverage(self):
        at=datetime(2026,10,26,8,tzinfo=UTC);event=schedule_event();page=schedule_page([event])
        for invalid in [page.replace('Europe/Warsaw','Invalid/Zone'),page.replace('high','unknown'),schedule_page([event,event]),schedule_page([{**event,'actual':'29K'}]),page+page.replace('50K','51K')]:
            with self.assertRaises((results.ResultsError,ValueError)):results.parse_next_schedule(invalid,at,'2026-11-01')
        with self.assertRaises(results.ResultsError):results.parse_next_schedule(page,at,'2026-11-08')
        with self.assertRaises(results.ResultsError) as empty:results.parse_next_schedule(schedule_page([]),at,'2026-11-01')
        self.assertEqual(empty.exception.code,'schedule-empty-unconfirmed')

    def test_html_fallback_only_for_next_json_404_and_reuses_results(self):
        at=datetime(2026,10,26,8,tzinfo=UTC)
        current={'fetched':at.timestamp()-1,'data':[{'title':'Current CPI','country':'USD','date':'2026-10-27T08:30:00-04:00','impact':'High','forecast':'','previous':''}]}
        page={'page':schedule_page([schedule_event()]),'acquired_at':at,'source_url':schedule.NEXT_HTML_SOURCE_URL}
        with patch.object(worker,'fetch_feed',side_effect=[current,worker.FeedError('provider-http-404')]),patch.object(worker,'fetch_results_page',return_value=page) as html,patch.object(worker,'fetch_results') as fetch_results:
            first,second,release_results=worker.full_week_fetchers(at);first();cache=second();self.assertEqual(len(cache['data']),1)
            self.assertEqual(len(release_results()['events']),1);html.assert_called_once_with('next');fetch_results.assert_not_called()
        for code in ['provider-http-403','rate-limited','provider-unavailable']:
            with patch.object(worker,'fetch_feed',side_effect=[current,worker.FeedError(code)]),patch.object(worker,'fetch_results_page') as html:
                first,second,_=worker.full_week_fetchers(at);first()
                with self.assertRaises(worker.FeedError):second()
                html.assert_not_called()
        with patch.object(results,'urlopen',side_effect=HTTPError(schedule.NEXT_HTML_SOURCE_URL,403,'blocked',{},io.BytesIO())) as request:
            with self.assertRaises(results.ResultsError) as failure:results.fetch_results_page('next')
            self.assertEqual(failure.exception.code,'results-provider-http-403');self.assertEqual(request.call_count,1)

    def test_empty_export_does_not_claim_an_event_free_week(self):
        now=datetime(2026,10,26,9,tzinfo=UTC)
        with patch.object(worker,'fetch_feed',return_value={'fetched':now.timestamp(),'data':[]}):
            first,_,_=worker.full_week_fetchers(now)
            with self.assertRaises(worker.FeedError) as failure:first()
            self.assertEqual(failure.exception.code,'week-export-empty-unconfirmed')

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
        with patch.object(worker,'urlopen',side_effect=HTTPError(worker.NEXT_SOURCE_URL,404,'missing',{},io.BytesIO())) as request:
            with self.assertRaises(worker.FeedError) as failure:worker.fetch_feed('next')
            self.assertEqual(failure.exception.code,'provider-http-404');self.assertEqual(request.call_count,1)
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
    @unittest.skipUnless(os.environ.get('FF_NEXT_SAVED_HTML'),'explicit saved live HTML response')
    def test_saved_html_fallback_and_json_roundtrip_have_one_identity_set(self):
        path=Path(os.environ['FF_NEXT_SAVED_HTML']);meta=json.loads(path.with_suffix('.json').read_text());at=datetime.fromisoformat(meta['acquiredAt'])
        page={'page':path.read_text(),'acquired_at':at,'source_url':schedule.NEXT_HTML_SOURCE_URL}
        current={'fetched':at.timestamp()-1,'data':[{'title':'Current CPI','country':'USD','date':'2026-10-27T08:30:00-04:00','impact':'High','forecast':'','previous':''}]}
        with patch.object(worker,'fetch_feed',side_effect=[current,worker.FeedError('provider-http-404')]),patch.object(worker,'fetch_results_page',return_value=page) as html,patch.object(worker,'fetch_results') as no_network:
            first,second,next_results=worker.full_week_fetchers(at)
            result=worker.run(self.conn,worker.enqueue(self.conn),first,next_fetcher=second,next_results_fetcher=next_results)
            html.assert_called_once();no_network.assert_not_called()
        self.assertIn('nextWeek',result,str(result));self.assertEqual(result['nextWeek']['events'],102);self.assertEqual(result['nextWeek']['weekStart'],'2026-11-01');self.assertEqual(result['nextWeekResults']['results'],0)
        cache=results.parse_next_schedule(page['page'],at,'2026-11-01')
        ids={r[0] for r in self.conn.execute("select occurrence_id from calendar_snapshot_members m join calendar_source_snapshots s on s.id=m.snapshot_id where s.source_url=%s",(schedule.NEXT_HTML_SOURCE_URL,))}
        self.assertEqual(len(ids),102)
        self.assertEqual(self.conn.execute("select count(*) from calendar_event_revisions where snapshot_id in(select id from calendar_source_snapshots where source_url=%s) and timing_precision='unverified'",(schedule.NEXT_HTML_SOURCE_URL,)).fetchone()[0],102)
        with self.conn.transaction():self.assertTrue(schedule.archive(self.conn,cache,at)['duplicateSnapshot'])
        native=copy.deepcopy(cache);native['source_url']=schedule.NEXT_SOURCE_URL;native['fetched']+=1
        native['data']=[{k:r[k] for k in ('title','country','date','impact','forecast','previous')} for r in native['data']]
        with self.conn.transaction():schedule.archive(self.conn,native,at+timedelta(seconds=1))
        native_ids={r[0] for r in self.conn.execute("select occurrence_id from calendar_snapshot_members m join calendar_source_snapshots s on s.id=m.snapshot_id where s.source_url=%s",(schedule.NEXT_SOURCE_URL,))}
        self.assertEqual(native_ids,ids);self.assertEqual(self.conn.execute('select count(*) from calendar_occurrences').fetchone()[0],103)
        self.assertEqual(self.conn.execute("select count(*) from calendar_event_revisions where raw_payload ? 'providerEventId'").fetchone()[0],102)

    def test_next_week_failure_retains_specific_safe_reason_and_current_archive(self):
        def forbidden():raise worker.FeedError('provider-http-403')
        result=worker.run(self.conn,worker.enqueue(self.conn),self.cache,next_fetcher=forbidden)
        self.assertEqual(result['nextWeekError'],'next-week-provider-http-403')
        self.assertEqual(self.conn.execute('select count(*) from calendar_source_snapshots').fetchone()[0],1)
        self.due()
        result=worker.run(self.conn,worker.enqueue(self.conn),self.cache,next_fetcher=lambda: {'secret':'never persisted'})
        self.assertEqual(result['nextWeekError'],'next-week-invalid-payload')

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
