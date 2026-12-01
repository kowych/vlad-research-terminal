"""Macro acquisition contracts and isolated PostgreSQL acceptance; no live requests."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
from pathlib import Path
import contextlib
import io
import os
import sys
import unittest
from datetime import date, datetime, timezone, timedelta
from decimal import Decimal
from unittest.mock import patch
from uuid import uuid4
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a
import macro_refresh as w

class Contracts(unittest.TestCase):
 def test_shared_dataset_registry_and_bounded_windows(self):
  specs=a.registry({'US':'USA','FR':'FRA','DE':'DEU','AU':'AUS'})
  self.assertEqual(len([s for s in specs if s.dataset=='wdi:NY.GDP.MKTP.CD']),4)
  self.assertEqual(len([s for s in specs if s.dataset=='ecb:mro']),3)
  self.assertLess((date.today()-date.fromisoformat(a.lookback([specs[0]],date.today()))).days,366)
 def test_missing_key_and_invalid_values_fail_without_request(self):
  s=a.Spec('US','fred','policy-rate','DFF','Rate','percent','daily','fred:DFF')
  with patch.dict(os.environ,{},clear=True),patch.object(a,'request') as request:
   with self.assertRaisesRegex(a.AcquisitionError,'missing-fred-key'):a.fetch([s],'2026-01-01',date(2026,10,10))
   request.assert_not_called()
  with self.assertRaises(a.AcquisitionError):a.validate([a.Point('2026-01-01',None,Decimal('NaN'))],s,date(2026,10,10))
  with self.assertRaises(a.AcquisitionError):a.validate([a.Point('2026-10-11',None,Decimal(1))],s,date(2026,10,10))
 def test_eurostat_wrong_geography_does_not_mark_series_healthy(self):
  s=next(s for s in a.registry({'FR':'FRA'}) if s.source=='eurostat-data')
  payload={'id':['geo','time'],'dimension':{'geo':{'category':{'index':{'DE':0}}}}}
  with patch.object(a,'request',return_value=payload):
   with self.assertRaisesRegex(a.AcquisitionError,'dimension-mismatch'):a.fetch([s],'2026-01-01',date(2026,10,10))
 def test_world_bank_incomplete_pagination_is_rejected(self):
  s=next(s for s in a.registry({'FR':'FRA'}) if s.source=='world-bank-wdi')
  with patch.object(a,'request',return_value=[{'pages':2},[]]):
   with self.assertRaisesRegex(a.AcquisitionError,'incomplete-response'):a.fetch([s],'2020-01-01',date(2026,10,10))

 def test_source_plan_is_scoped_and_never_mutates_or_fetches(self):
  class ReadOnly:
   def execute(self,query):
    if not query.startswith('select iso2,iso3 from countries'):raise AssertionError('Unexpected state access in plan')
    return self
   def fetchall(self):return [('JP','JPN'),('US','USA')]
  with contextlib.redirect_stdout(io.StringIO()),patch.object(w,'fetch') as fetch:
   result=w.cycle(ReadOnly(),economy='jp',source='statistics-bureau-japan',plan=True)
   self.assertEqual((result['series'],result['datasets'],result['sourceScope']),(5,1,'statistics-bureau-japan'))
   self.assertEqual(result['planned'][0]['dataset'],'sbj:cpi-japan');fetch.assert_not_called()
   with self.assertRaises(ValueError):w.cycle(ReadOnly(),source='unknown-source',plan=True)
   with self.assertRaises(ValueError):w.cycle(ReadOnly(),economy='us',source='statistics-bureau-japan',plan=True)
   result=w.cycle(ReadOnly(),economy='jp',dataset='esri:nominal-gdp',plan=True);self.assertEqual(result['series'],1)
   self.assertEqual(result['datasetScope'],'esri:nominal-gdp')
   with self.assertRaises(ValueError):w.cycle(ReadOnly(),economy='us',dataset='esri:nominal-gdp',plan=True)

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'isolated PostgreSQL requires full gate')
class Database(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import psycopg
  from psycopg import sql
  cls.schema='macro_refresh_accept_'+uuid4().hex
  base=os.environ['CALENDAR_TEST_DATABASE_URL']
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(cls.schema)))
   for table in ('countries','sources','indicators','source_series','observations','calendar_event_revisions'):
    db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(cls.schema),sql.Identifier(table),sql.Identifier(table)))
  parts=urlsplit(base);q=dict(parse_qsl(parts.query));q['options']='-c search_path='+cls.schema+',public';cls.url=urlunsplit((*parts[:3],urlencode(q).replace('+','%20'),parts.fragment))
  with psycopg.connect(cls.url) as db:
   db.execute((Path(__file__).resolve().parents[2]/'database/migrations/046_macro_refresh.sql').read_text())
   db.execute("insert into countries(iso2,iso3,name) values('GB','GBR','Fixture GB'),('US','USA','Fixture US')")
   db.execute("insert into sources(slug,name,tier,source_type,base_url) values('bank-of-england','Fixture',1,'official','https://example.com'),('fred','Fixture FRED',1,'official','https://example.com')")
   db.execute("insert into indicators(slug,name,category,unit,frequency) values('policy-rate','Rate','policy','percent','daily')")
  cls.gb=a.Spec('GB','bank-of-england','policy-rate','fixture-gb','Rate','percent','daily','fixture:shared')
  cls.us=a.Spec('US','fred','policy-rate','fixture-us','Rate','percent','daily','fixture:shared')
  print('Retained macro acceptance schema: '+cls.schema)
 def test_curve_revision_versions_an_unchanged_node(self):
  import psycopg
  from dataclasses import replace
  today=datetime.now(timezone.utc).date()
  spec=replace(self.gb,external='fixture-curve',metadata={'definitionContract':'boe-sonia-zero-v1'})
  with psycopg.connect(self.url) as db:
   sid=w.series_id(db,replace(spec,metadata=None))
   point=lambda h:a.Point(today.isoformat(),today.isoformat(),Decimal('4'),today.isoformat(),metadata={'curveContentHash':h})
   self.assertEqual(w.append_points(db,sid,spec,[point('a'*64)],today),1)
   # Same transaction => identical now(). Make UUID order explicitly disagree
   # with revision order, so A -> B -> A cannot pass by chance.
   db.execute("update observations set id='ffffffff-ffff-ffff-ffff-ffffffffffff' where source_series_id=%s and revision_no=0",(sid,))
   self.assertEqual(w.append_points(db,sid,spec,[point('a'*64)],today),0)
   self.assertEqual(w.append_points(db,sid,spec,[point('b'*64)],today),1)
   self.assertEqual(w.append_points(db,sid,spec,[point('a'*64)],today),1)
   self.assertEqual(db.execute('select count(*),count(distinct value) from observations where source_series_id=%s',(sid,)).fetchone(),(3,1))
 def test_manual_headroom_scoped_early_check_keeps_history_and_failed_backoff(self):
  import psycopg
  today=datetime.now(timezone.utc).date()
  def payload(specs,*_):return {s:[a.Point(today.isoformat(),today.isoformat(),Decimal('4'),today.isoformat())] for s in specs}
  with psycopg.connect(self.url) as db,patch.object(w,'registry',return_value=[self.gb,self.us]),patch('publish_context.publish_context'),patch.dict(os.environ,{'RESEARCH_DAILY_MANUAL':'1'}),contextlib.redirect_stdout(io.StringIO()):
   db.execute("update macro_dataset_refresh_state set next_check_at=now()-interval '1 minute' where dataset_key='fixture:shared'");db.commit()
   w.cycle(db,dataset='fixture:shared',fetcher=payload)
   original=db.execute('select id,value,ingested_at from observations order by id').fetchall();db.commit()
   db.execute("update macro_dataset_refresh_state set next_check_at=now()+interval '20 seconds' where dataset_key='fixture:shared'");db.commit()
   horizon=datetime.now(timezone.utc)+timedelta(minutes=47)
   with patch.object(w,'fetch') as live:
    self.assertEqual(w.cycle(db,dataset='fixture:shared',fetcher=payload,check_before=horizon)['unchanged'],2);live.assert_not_called()
   self.assertEqual(db.execute('select id,value,ingested_at from observations order by id').fetchall(),original)
   db.execute("update macro_dataset_refresh_state set next_check_at=now()+interval '20 seconds',checked_at=now()-interval '24 hours' where dataset_key='fixture:shared'");db.commit()
   result=w.cycle(db,dataset='fixture:shared',fetcher=lambda specs,*_:{s:a.AcquisitionError('fixture-unavailable',900) for s in specs},check_before=horizon)
   self.assertEqual(result['failed'],2)
   failed_check=db.execute("select checked_at from macro_dataset_refresh_state where dataset_key='fixture:shared'").fetchone()[0];db.commit()
   with patch.object(w,'fetch') as fetch:
    self.assertEqual(w.cycle(db,dataset='fixture:shared',fetcher=fetch,check_before=horizon)['skipped'],2);fetch.assert_not_called()
   self.assertEqual(db.execute("select checked_at from macro_dataset_refresh_state where dataset_key='fixture:shared'").fetchone()[0],failed_check)
   with self.assertRaises(ValueError):w.cycle(db,fetcher=payload,check_before=horizon)
   with self.assertRaises(ValueError):w.cycle(db,dataset='fixture:shared',fetcher=payload,check_before=horizon+timedelta(hours=3))
 def test_manual_bis_reference_expiry_renews_successful_cooldown_once_and_keeps_backoff(self):
  import psycopg
  today=datetime.now(timezone.utc).date();old=today-timedelta(days=11)
  spec=a.Spec('NZ','bis-policy-rates','policy-rate','D.NZ','NZ policy','percent per annum','daily','bis:cbpol:NZ')
  with psycopg.connect(self.url) as db,patch.object(w,'registry',return_value=[spec]),patch('publish_context.publish_context'),patch.dict(os.environ,{'RESEARCH_DAILY_MANUAL':'1'}),contextlib.redirect_stdout(io.StringIO()):
   db.execute("insert into countries(iso2,iso3,name) values('NZ','NZL','Fixture NZ')")
   db.execute("insert into sources(slug,name,tier,source_type,base_url) values('bis-policy-rates','BIS',1,'official','https://example.com')")
   sid=w.series_id(db,spec);w.append_points(db,sid,spec,[a.Point(old.isoformat(),old.isoformat(),Decimal('4'),today.isoformat())],today)
   db.execute("insert into macro_dataset_refresh_state(dataset_key,status,failures,checked_at,attempted_at,next_check_at) values('bis:cbpol:NZ','unchanged',0,now()-interval '18 hours',now()-interval '18 hours',now()+interval '6 hours')");db.commit()
   horizon=datetime.now(timezone.utc)+timedelta(minutes=47);calls=[]
   def fresh(specs,*_):
    calls.append(1);day=today-timedelta(days=1)
    return {s:[a.Point(day.isoformat(),day.isoformat(),Decimal('4'),today.isoformat())] for s in specs}
   self.assertEqual(w.cycle(db,dataset=spec.dataset,fetcher=fresh,check_before=horizon)['updated'],1)
   self.assertEqual(w.cycle(db,dataset=spec.dataset,fetcher=fresh,check_before=horizon)['skipped'],1)
   self.assertEqual(len(calls),1)
   db.execute("update macro_dataset_refresh_state set status='failed',failures=1,next_check_at=now()+interval '1 hour' where dataset_key='bis:cbpol:NZ'");db.commit()
   with patch.object(w,'policy_reference_due',return_value=True),patch.object(w,'fetch') as transport:
    self.assertEqual(w.cycle(db,dataset=spec.dataset,fetcher=transport,check_before=horizon)['skipped'],1);transport.assert_not_called()

 def test_cycle_revision_reversion_partial_failure_and_read_only_plan(self):
  import psycopg
  today=datetime.now(timezone.utc).date();point=lambda v:a.Point(today.isoformat(),today.isoformat(),Decimal(v),today.isoformat())
  with psycopg.connect(self.url) as db,patch.object(w,'registry',return_value=[self.gb,self.us]),patch('publish_context.publish_context') as publish,contextlib.redirect_stdout(io.StringIO()):
   n=db.execute('select count(*) from source_series').fetchone()[0]
   w.cycle(db,plan=True);self.assertEqual(db.execute('select count(*) from source_series').fetchone()[0],n)
   calls=[]
   def both(specs,*_):calls.append(len(specs));return {s:[point('4')] for s in specs}
   first=w.cycle(db,'GB',fetcher=both);self.assertEqual(first['observations'],2);self.assertEqual(calls,[2]);publish.assert_called_once_with('macro')
   sid=w.series_id(db,self.gb);db.commit()
   original=db.execute('select id,value,as_of_date,ingested_at from observations order by id').fetchall()
   skipped=w.cycle(db,fetcher=both);self.assertEqual(skipped['skipped'],2);self.assertEqual(calls,[2])
   def due():db.execute("update macro_dataset_refresh_state set next_check_at=now()-interval '1 minute'");db.commit()
   due();unchanged=w.cycle(db,fetcher=both);self.assertEqual(unchanged['observations'],0);self.assertEqual(db.execute('select id,value,as_of_date,ingested_at from observations order by id').fetchall(),original)
   old_checked=db.execute('select checked_at from macro_series_refresh_state where source_series_id=(select id from source_series where external_id=%s)',(self.us.external,)).fetchone()[0]
   due();w.cycle(db,fetcher=lambda specs,*_:{self.gb:[point('3.75')],self.us:a.AcquisitionError('fixture-failed')})
   self.assertEqual(db.execute('select count(*) from observations where source_series_id=%s',(sid,)).fetchone()[0],2)
   self.assertEqual(db.execute('select status from macro_series_refresh_state where source_series_id=%s',(sid,)).fetchone()[0],'updated')
   usid=w.series_id(db,self.us);self.assertEqual(db.execute('select status,checked_at is not null from macro_series_refresh_state where source_series_id=%s',(usid,)).fetchone(),('failed',True));self.assertEqual(db.execute('select checked_at from macro_series_refresh_state where source_series_id=%s',(usid,)).fetchone()[0],old_checked);db.commit()
   due();w.cycle(db,fetcher=both)
   self.assertEqual(db.execute('select value from observations where source_series_id=%s order by ingested_at desc limit 1',(sid,)).fetchone()[0],Decimal('4'))
   self.assertEqual(db.execute('select count(distinct revision_no) from observations where source_series_id=%s',(sid,)).fetchone()[0],3)
   for row in original:self.assertEqual(db.execute('select id,value,as_of_date,ingested_at from observations where id=%s',(row[0],)).fetchone(),row)
   db.execute("update macro_dataset_refresh_state set next_check_at=now()-interval '1 minute'");db.commit()
   holder=psycopg.connect(self.url)
   try:
    holder.execute("select pg_advisory_lock(hashtextextended('macro-refresh-cycle',0))");holder.commit()
    with patch.object(w,'fetch') as fetch:
     self.assertEqual(w.cycle(db,fetcher=fetch),{'locked':True});fetch.assert_not_called()
   finally:holder.close()
   with patch.object(w,'STOPPED',True),patch.object(w,'fetch') as fetch:
    w.cycle(db,fetcher=fetch);fetch.assert_not_called()
    self.assertEqual(db.execute('select status from macro_refresh_runs order by started_at desc limit 1').fetchone()[0],'interrupted')
   holder=psycopg.connect(self.url)
   try:
    holder.execute("select pg_advisory_lock(hashtextextended('macro-dataset:fixture:shared',0))");holder.commit()
    with patch.object(w,'fetch') as fetch:
     self.assertEqual(w.cycle(db,fetcher=fetch)['skipped'],2);fetch.assert_not_called()
   finally:holder.close()


if __name__=='__main__':unittest.main()
