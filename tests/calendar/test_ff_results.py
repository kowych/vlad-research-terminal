"""No network; strict source parser, result matching/vintages/history in isolated schemas."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import json
import os
import sys
import unittest
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from uuid import uuid4
ROOT=Path(__file__).parents[2]
sys.path.insert(0,str(ROOT/'ingestion'))
import ff_calendar_period as periods
import ff_calendar_results as results
import ff_calendar_import as schedule
import ff_calendar_refresh as worker
import psycopg
NOW=datetime.now(UTC)

def event(actual='29K'):
    return {'id':123,'name':'Non-Farm Employment Change','currency':'USD','dateline':int((NOW-timedelta(minutes=10)).timestamp()),
      'actual':actual,'forecast':'50K','previous':'40K','revision':'35K','timeMasked':False,'leaked':False}
def page(events):return 'window.calendarComponentStates[1] = { days: '+json.dumps([{'events':events}])+', time: "ignored"};'
def batch(events):return {'acquired_at':datetime.now(UTC),'source_url':results.PAGE_URL,'events':events}

class Parser(unittest.TestCase):
    def test_plain_json_only_duplicate_components_and_units(self):
        source=page([event()]);self.assertEqual(results.parse_page(source+source,NOW),[event()])
        self.assertEqual(results.numeric_actual('-29.5K','thousands'),Decimal('-29.5'))
        self.assertEqual(results.numeric_actual('0.0%','percent'),Decimal('0.0'))
        with self.assertRaises(results.ResultsError):results.numeric_actual('29M','thousands')
        with self.assertRaises(results.ResultsError):results.parse_page('days: [runScript()]',NOW)
    def test_schema_conflicts_and_wrong_week(self):
        other=event('30K')
        for source in [page([event(),other]),page([{**event(),'dateline':1}]),'<html>Challenge</html>']:
            with self.assertRaises(results.ResultsError):results.parse_page(source,NOW)
    def test_only_reviewed_currency_title_pairs(self):
        self.assertEqual(results.parse_page(page([event(),{**event(),'currency':'CAD','id':124}]),NOW),[event()])

    def test_every_reviewed_currency_title_and_numeric_unit(self):
        rows=[]
        for i,entry in enumerate(results.CONTRACT['entries']):
            suffix={'percent':'%','thousands':'K','millions':'M','index':''}[entry['unit']]
            rows.append({**event(),'id':1000+i,'currency':entry['currency'],'name':entry['title'],'actual':'2'+suffix})
            self.assertEqual(results.numeric_actual('2'+suffix,entry['unit']),Decimal(2))
            for bad in ['<2'+suffix,'1|2','1-2','2B','NaN','1e3'+suffix]:
                with self.assertRaises(results.ResultsError):results.numeric_actual(bad,entry['unit'])
        self.assertEqual(results.parse_page(page(rows),NOW),rows)
        self.assertEqual(set(e['currency'] for e in rows),{'USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD'})

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'PostgreSQL opt-in')
class ResultAcceptance(unittest.TestCase):
    def setUp(self):
        self.conn=psycopg.connect(os.environ['CALENDAR_TEST_DATABASE_URL'],autocommit=True)
        self.conn.execute('create schema '+(schema:='ff_results_test_'+uuid4().hex))
        self.conn.execute(f'set search_path to {schema},public')
        for name in ['031_shared_ff_calendar.sql','032_ff_calendar_refresh.sql','033_ff_calendar_results.sql','034_calendar_release_periods.sql']:
            self.conn.execute((ROOT/'database/migrations'/name).read_text())
    def tearDown(self):self.conn.close()
    def save_schedule(self,e,early=True):
        acquired=NOW-timedelta(hours=1) if early else NOW
        cache={'fetched':acquired.timestamp(),'data':[{'title':e['name'],'country':'USD','date':datetime.fromtimestamp(e['dateline'],UTC).isoformat(),
          'impact':'High','forecast':'50K','previous':'40K'}]}
        with self.conn.transaction():schedule.archive(self.conn,cache)
        if early:self.conn.execute('update calendar_event_revisions set available_at=%s',(acquired,))
        return self.conn.execute('select id from calendar_event_revisions limit 1').fetchone()[0]
    def save(self,events):
        with self.conn.transaction():return results.archive_results(self.conn,batch(events))
    def test_all_major_contracts_match_currency_and_preserve_vintages(self):
        rows=[]
        for i,entry in enumerate(results.CONTRACT['entries']):
            suffix={'percent':'%','thousands':'K','millions':'M','index':''}[entry['unit']]
            rows.append({**event(),'id':1000+i,'currency':entry['currency'],'name':entry['title'],
                         'actual':'2'+suffix,'forecast':'1'+suffix,'previous':'0'+suffix,'revision':'-1'+suffix})
        acquired=NOW-timedelta(hours=1)
        cache={'fetched':acquired.timestamp(),'data':[{'title':e['name'],'country':e['currency'],
          'date':datetime.fromtimestamp(e['dateline'],UTC).isoformat(),'impact':'High',
          'forecast':e['forecast'],'previous':e['previous']} for e in rows]}
        with self.conn.transaction():schedule.archive(self.conn,cache)
        self.conn.execute('update calendar_event_revisions set available_at=%s',(acquired,))
        self.assertEqual(self.save(rows)['results'],len(rows))
        self.assertEqual(self.save(rows)['results'],0)
        saved=self.conn.execute('select r.currency_code,r.title,x.unit,x.actual_numeric,x.forecast_revision_id,x.revised_previous_text from calendar_event_results x join calendar_event_revisions r on r.id=x.matched_revision_id').fetchall()
        self.assertEqual({(r[0],r[1]) for r in saved},set(results.MEASURES))
        self.assertTrue(all(r[3]==2 and r[4] is not None for r in saved))
        # A provider ID cannot cross-bind identical titles on different currencies.
        aud=next(e for e in rows if e['currency']=='AUD' and e['name']=='Employment Change')
        cad=next(e for e in rows if e['currency']=='CAD' and e['name']=='Employment Change')
        self.assertEqual(self.save([{**aud,'id':cad['id'],'actual':'3K'}])['unmatched'],1)
        self.assertEqual(self.save([{**aud,'actual':'3K'}])['results'],1)
        self.assertEqual(self.save([aud])['results'],1) # A/B/A history retained.
        self.assertEqual(self.save([{**aud,'timeMasked':True},{**cad,'leaked':True}])['results'],0)
        self.assertEqual(self.save([{**aud,'name':'Unreviewed Employment Change'}])['results'],0)

    def test_actual_forecast_pin_previous_revision_and_a_b_a_history(self):
        e=event();baseline=self.save_schedule(e)
        self.assertEqual(self.save([e])['results'],1)
        self.assertEqual(self.save([e])['results'],0)
        changed={**e,'actual':'30K','forecast':'99K'}
        self.assertEqual(self.save([changed])['results'],1)
        self.assertEqual(self.save([e])['results'],1)
        rows=self.conn.execute('select actual_text,forecast_revision_id,reported_previous_text,revised_previous_text,reference_period from calendar_event_results order by observed_at').fetchall()
        self.assertEqual([row[0] for row in rows],['29K','30K','29K'])
        self.assertTrue(all(row[1]==baseline and row[2]=='40K' and row[3]=='35K' and row[4] is None for row in rows))
        self.assertEqual(self.conn.execute('select forecast_text from calendar_event_revisions limit 1').fetchone()[0],'50K')
    def test_no_hindsight_forecast_for_post_release_import(self):
        e=event();self.save_schedule(e,early=False);self.save([e])
        self.assertIsNone(self.conn.execute('select forecast_revision_id from calendar_event_results').fetchone()[0])
    def test_no_new_occurrences_future_leaked_masked_or_wrong_units(self):
        e=event();self.assertEqual(self.save([e])['unmatched'],1)
        self.assertEqual(self.conn.execute('select count(*) from calendar_occurrences').fetchone()[0],0)
        self.save_schedule(e)
        for unsafe in [{**e,'dateline':int((NOW+timedelta(days=1)).timestamp())},{**e,'timeMasked':True},{**e,'leaked':True},{**e,'actual':'29M'},{**e,'dateline':e['dateline']+60}]:
            self.assertEqual(self.save([unsafe])['results'],0)
    def test_provider_binding_collision_cannot_relabel_an_occurrence(self):
        e=event();self.save_schedule(e);self.save([e])
        self.assertEqual(self.save([{**e,'id':124,'actual':'30K'}])['unmatched'],1)
        self.assertEqual(self.conn.execute('select count(*) from calendar_event_results').fetchone()[0],1)
    def test_results_failure_retains_schedule_and_last_result(self):
        e=event();self.save_schedule(e);self.save([e])
        def failed():raise results.ResultsError('results-provider-unavailable')
        job=worker.enqueue(self.conn)
        cache={'fetched':datetime.now(UTC).timestamp(),'data':[{'title':e['name'],'country':'USD','date':datetime.fromtimestamp(e['dateline'],UTC).isoformat(),'impact':'High','forecast':'50K','previous':'40K'}]}
        outcome=worker.run(self.conn,job,fetcher=lambda:cache,results_fetcher=failed)
        self.assertEqual(outcome['resultsError'],'results-provider-unavailable')
        self.assertEqual(self.conn.execute('select status,results_error_code from calendar_refresh_state').fetchone(),('succeeded','results-provider-unavailable'))
        self.assertEqual(self.conn.execute('select count(*) from calendar_event_results').fetchone()[0],1)


    def test_results_retry_after_respects_shared_source_budget(self):
        e=event();self.save_schedule(e);self.save([e])
        def limited():raise results.ResultsError('results-rate-limited',7200)
        job=worker.enqueue(self.conn)
        started=datetime.now(UTC)
        cache={'fetched':started.timestamp(),'data':[{'title':e['name'],'country':'USD','date':datetime.fromtimestamp(e['dateline'],UTC).isoformat(),'impact':'High','forecast':'50K','previous':'40K'}]}
        worker.run(self.conn,job,fetcher=lambda:cache,results_fetcher=limited)
        code,next_allowed=self.conn.execute('select results_error_code,next_allowed_at from calendar_refresh_state').fetchone()
        self.assertEqual(code,'results-rate-limited')
        self.assertGreaterEqual(next_allowed,started+timedelta(seconds=7200))
        self.assertIsNone(worker.enqueue(self.conn))
        self.assertEqual(self.conn.execute('select count(*) from calendar_event_results').fetchone()[0],1)


    def test_period_evidence_is_reviewed_idempotent_and_identity_bound(self):
        e=event();revision=self.save_schedule(e)
        occurrence=self.conn.execute('select occurrence_id from calendar_event_revisions where id=%s',(revision,)).fetchone()[0]
        evidence={'occurrenceId':str(occurrence),'revisionId':str(revision),'title':e['name'],'currency':'USD','label':'September 2026','periodStart':'2026-09-01','periodEnd':'2026-09-30','sourceUrl':'https://example.org/official-release','sourceExcerpt':'Synthetic isolated period evidence','observedAt':(datetime.now(UTC)-timedelta(seconds=1)).isoformat(),'reviewed':True}
        with self.conn.transaction():self.assertFalse(periods.record_period(self.conn,evidence)['duplicate'])
        with self.conn.transaction():self.assertTrue(periods.record_period(self.conn,evidence)['duplicate'])
        for change in [{'reviewed':False},{'currency':'CAD'},{'periodEnd':'2026-08-01'},{'observedAt':(NOW+timedelta(days=1)).isoformat()}]:
            with self.assertRaises(ValueError):
                with self.conn.transaction():periods.record_period(self.conn,{**evidence,**change})

if __name__=='__main__':unittest.main()
