"""Native definition, revision, scale and immutable official-release binding regressions."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import copy
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import unittest
from datetime import date,datetime,timezone
from decimal import Decimal
from unittest.mock import patch
from uuid import uuid4
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'ingestion'))
import macro_adapters as a
import macro_refresh as w
import official_statistics as native
FIXTURE=json.loads((ROOT/'tests/market/fixtures/official-statistics.json').read_text())
TODAY=date(2026,10,15)
class FixtureTime(datetime):
 @classmethod
 def now(cls,tz=None):return datetime(2026,10,16,tzinfo=timezone.utc).astimezone(tz or timezone.utc)

class Contracts(unittest.TestCase):
 def spec(self,key):return next(s for s in a.registry({'GB':'GBR','CA':'CAN'}) if s.external==key)
 def ons(self,key,body=None):
  s=self.spec(key)
  with patch.object(a,'request',return_value=body or FIXTURE['ons'][key]):return s,a.fetch([s],'2020-01-01',TODAY)
 def ca(self,key,mutate=None):
  s=self.spec(key);payloads=copy.deepcopy([FIXTURE['statcan'][x] for x in ['metadata','info','data']])
  if mutate:mutate(payloads,s)
  with patch.object(a,'request',side_effect=payloads):return s,a.fetch([s],'2020-01-01',TODAY)
 def test_ons_latest_gdp_edition_and_native_units(self):
  s,b=self.ons('IHYQ:QNA');p=b[s][-1]
  self.assertEqual((p.period,p.end,str(p.value)),('2026-04-01','2026-06-30','0.5'))
  self.assertIsNone(p.published_at);self.assertEqual(p.metadata['publicationDate'],'2026-09-30')
  self.assertEqual(b.releases[s]['method'],'ons-latest-edition-v1')
  for field,value in [('datasetId','PN2'),('unit','index'),('title','Different GDP definition')]:
   body=copy.deepcopy(FIXTURE['ons']['IHYQ:QNA']);body['description'][field]=value
   with self.assertRaisesRegex(a.AcquisitionError,'series-metadata-mismatch'):self.ons('IHYQ:QNA',body)
 def test_rolling_three_months_preserves_the_full_window_and_cross_years(self):
  s,b=self.ons('MGSX:LMS');rows=a.validate(b[s],s,TODAY)
  self.assertEqual((rows[-1].period,rows[-1].end),('2026-05-01','2026-07-31'))
  dec=next(p for p in rows if p.metadata['nativeDate']=='2025 DEC')
  jan=next(p for p in rows if p.metadata['nativeDate']=='2026 JAN')
  self.assertEqual((dec.period,dec.end),('2025-11-01','2026-01-31'))
  self.assertEqual((jan.period,jan.end),('2025-12-01','2026-02-28'))
  body=copy.deepcopy(FIXTURE['ons']['MGSX:LMS']);body['months'][-1]['label']='2025 MAY-JUL'
  with self.assertRaisesRegex(a.AcquisitionError,'series-format-error'):self.ons('MGSX:LMS',body)
 def test_date_precision_does_not_invent_an_instant_and_schedule_is_retained(self):
  s,b=self.ons('D7G7:MM23');p=b[s][-1]
  self.assertIsNone(p.published_at);self.assertEqual(p.metadata['publicationDate'],'2026-09-16')
  self.assertEqual(b.releases[s]['nextReleaseDate'],'2026-10-21')
  self.assertEqual(p.metadata['publicationPrecision'],'date')
 def test_statcan_vector_scale_and_release_are_native_and_not_multiplied_twice(self):
  s,b=self.ca('36100018:1.3.1.0.0.0.0.0.0.0');p=b[s][-1]
  self.assertEqual(str(p.value),'8836.0');self.assertEqual(p.metadata['scalarFactorCode'],6)
  self.assertEqual((p.period,p.end,p.published_at),('2026-04-01','2026-06-30','2026-08-27T12:30:00+00:00'))
  self.assertEqual(b.releases[s]['latestValue'],'8836.0')
  self.assertEqual(native.ca_timestamp('2026-01-15T08:30'),'2026-01-15T13:30:00+00:00')
  self.assertTrue(all('request' in x['payload'] for x in b.snapshots))
 def test_statcan_rejects_wrong_vector_frequency_scale_and_older_latest_period(self):
  key='18100004:2.2.0.0.0.0.0.0.0.0'
  def alter(which,field,value):
   def change(payloads,s):
    for r in payloads[which]:
     if str(r['object']['productId'])==str(s.definition['pid']):
      if which==2:r['object']['vectorDataPoint'][-1][field]=value
      else:r['object'][field]=value
   return change
  for change in [alter(1,'vectorId',1),alter(1,'memberUomCode',81),alter(2,'scalarFactorCode',6),alter(2,'frequencyCode',9),alter(0,'cubeEndDate','2026-09-01'),alter(0,'archiveStatusCode','1')]:
   s,b=self.ca(key,change);self.assertIsInstance(b[s],a.AcquisitionError);self.assertNotIn(s,b.releases)
 def test_suppressed_or_unreliable_latest_values_do_not_get_a_release_check(self):
  key='14100287:1.7.1.1.1.1.0.0.0.0'
  for field,value in [('securityLevelCode',1),('statusCode',8),('statusCode',7),('symbolCode',1)]:
   def change(payloads,s):
    row=next(r['object'] for r in payloads[2] if r['object']['coordinate']==s.definition['coordinate']);row['vectorDataPoint'][-1][field]=value
   s,b=self.ca(key,change);self.assertIsInstance(b[s],a.AcquisitionError);self.assertNotIn(s,b.releases)
 def test_boc_policy_target_is_distinct_from_effective_call_rate(self):
  s=self.spec('V39079')
  with patch.object(a,'request',return_value=FIXTURE['boc']['boc-target']):b=a.fetch([s],'2020-01-01',TODAY)
  self.assertEqual(str(b[s][-1].value),'2.25');self.assertEqual(s.indicator,'policy-rate');self.assertFalse(b.releases)
  body=copy.deepcopy(FIXTURE['boc']['boc-target']);body['seriesDetail']['V39079']['label']='Effective overnight rate'
  with patch.object(a,'request',return_value=body),self.assertRaisesRegex(a.AcquisitionError,'series-metadata-mismatch'):a.fetch([s],'2020-01-01',TODAY)

 def test_incomplete_native_periods_cannot_become_current_facts(self):
  body=copy.deepcopy(FIXTURE['ons']['D7G7:MM23']);body['months'][-1]['date']='2026 OCT'
  with self.assertRaisesRegex(a.AcquisitionError,'series-format-error'):self.ons('D7G7:MM23',body)
  def change(payloads,s):
   for row in payloads[0]:
    if str(row['object']['productId'])=='18100004':row['object'].update(cubeEndDate='2026-10-01',releaseTime='2026-10-09T08:30')
   for row in payloads[2]:
    if row['object']['productId']==18100004:row['object']['vectorDataPoint'][-1]['refPer']='2026-10-01'
  spec,batch=self.ca('18100004:2.2.0.0.0.0.0.0.0.0',change)
  self.assertIsInstance(batch[spec],a.AcquisitionError);self.assertFalse(batch.releases)

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'isolated PostgreSQL requires full gate')
class Database(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import psycopg
  from psycopg import sql
  cls.schema='official_stats_accept_'+uuid4().hex
  base=os.environ['CALENDAR_TEST_DATABASE_URL']
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(cls.schema)))
   for table in ['countries','sources','indicators','source_series','observations','calendar_event_revisions']:
    db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(cls.schema),sql.Identifier(table),sql.Identifier(table)))
  parts=urlsplit(base);q=dict(parse_qsl(parts.query));q['options']='-c search_path='+cls.schema+',public';cls.url=urlunsplit((*parts[:3],urlencode(q).replace('+','%20'),parts.fragment))
  with psycopg.connect(cls.url) as db:
   db.execute("insert into countries(iso2,iso3,name,currency_code) values('GB','GBR','Fixture GB','GBP')")
   db.execute("insert into indicators(slug,name,category,unit,frequency) values('cpi','Fixture CPI','inflation','percent','monthly')")
   for file in ['046_macro_refresh.sql','050_shared_economies.sql','052_official_statistics.sql','052_official_statistics.sql']:db.execute((ROOT/'database/migrations'/file).read_text())
  cls.spec=next(s for s in a.registry({'GB':'GBR'}) if s.external=='D7G7:MM23')
  print('Retained official statistics acceptance schema: '+cls.schema)
 def test_append_only_checks_bind_exact_observations_and_snapshots(self):
  import psycopg
  s=self.spec
  with patch.object(a,'request',return_value=FIXTURE['ons'][s.external]):batch=a.fetch([s],'2020-01-01',TODAY)
  with psycopg.connect(self.url) as db,patch.object(w,'datetime',FixtureTime),patch.object(w,'registry',return_value=[s]),contextlib.redirect_stdout(io.StringIO()):
   first=w.cycle(db,fetcher=lambda *_:batch,economy='gb');self.assertGreater(first['observations'],0)
   original=db.execute('select id,value,ingested_at,raw_payload from observations order by id').fetchall()
   self.assertEqual(db.execute('select count(*) from macro_official_release_checks').fetchone()[0],1)
   db.execute("update macro_dataset_refresh_state set next_check_at='2026-10-15T00:00:00Z'");db.commit()
   second=w.cycle(db,fetcher=lambda *_:batch,economy='gb');self.assertEqual(second['observations'],0)
   self.assertEqual(db.execute('select id,value,ingested_at,raw_payload from observations order by id').fetchall(),original)
   self.assertEqual(db.execute('select count(*) from macro_official_release_checks').fetchone()[0],2)
   row=db.execute('select source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof from macro_official_release_checks limit 1').fetchone();db.commit()
   for field in ['latestValue','latestPeriod','identity','method']:
    bad={**row[5],field:'999' if field=='latestValue' else '2020-01-01' if field=='latestPeriod' else 'forged-method-v1' if field=='method' else 'WRONG'}
    with self.assertRaisesRegex(Exception,'binding mismatch'):
     db.execute('insert into macro_official_release_checks(source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof) values(%s,%s,%s,%s,%s,%s)',(*row[:5],w.Jsonb(bad)))
    db.rollback()
   for statement in ["update macro_official_release_checks set valid_until=now()","delete from macro_official_release_checks"]:
    with self.assertRaisesRegex(Exception,'immutable'):db.execute(statement)
    db.rollback()
   db.execute("update macro_dataset_refresh_state set next_check_at='2026-10-15T00:00:00Z'");db.commit()
   failed=w.cycle(db,fetcher=lambda *_:(_ for _ in ()).throw(a.AcquisitionError('fixture-failure')),economy='gb')
   self.assertEqual(failed['failed'],1);self.assertEqual(db.execute('select count(*) from macro_official_release_checks').fetchone()[0],2)
   self.assertEqual(db.execute('select id,value,ingested_at,raw_payload from observations order by id').fetchall(),original)

 def test_upgrade_existing_healthy_history_acquires_missing_release_contract_once(self):
  import psycopg
  spec=next(s for s in a.registry({'GB':'GBR'}) if s.external=='DKO8:MM23')
  with patch.object(a,'request',return_value=FIXTURE['ons'][spec.external]):batch=a.fetch([spec],'2020-01-01',TODAY)
  unverified=a.AcquisitionBatch(dict(batch),batch.snapshots)
  with psycopg.connect(self.url) as db,patch.object(w,'datetime',FixtureTime),patch.object(w,'registry',return_value=[spec]),contextlib.redirect_stdout(io.StringIO()):
   db.execute("insert into indicators(slug,name,category,unit,frequency) values('core-cpi','Core CPI','inflation','percent','monthly') on conflict do nothing");db.commit()
   first=w.cycle(db,economy='gb',fetcher=lambda *_:unverified);self.assertEqual(first['updated'],1)
   calls=[]
   def fetch(*_):calls.append(True);return batch
   verified=w.cycle(db,economy='gb',fetcher=fetch);self.assertEqual(calls,[True]);self.assertEqual(verified['unchanged'],1);self.assertEqual(verified['observations'],0)
   skipped=w.cycle(db,economy='gb',fetcher=fetch);self.assertEqual(skipped['skipped'],1);self.assertEqual(calls,[True])

 def test_due_official_release_cannot_be_renewed_by_an_unchanged_old_edition(self):
  import psycopg
  s=self.spec;body=copy.deepcopy(FIXTURE['ons'][s.external]);body['description']['nextRelease']='15 October 2026'
  with patch.object(a,'request',return_value=body):batch=a.fetch([s],'2020-01-01',TODAY)
  with psycopg.connect(self.url) as db,patch.object(w,'datetime',FixtureTime),patch.object(w,'registry',return_value=[s]),contextlib.redirect_stdout(io.StringIO()):
   before=db.execute('select count(*) from macro_official_release_checks').fetchone()[0]
   original=db.execute('select id,value,raw_payload from observations order by id').fetchall()
   db.execute("update macro_dataset_refresh_state set next_check_at='2026-10-15T00:00:00Z'");db.commit()
   result=w.cycle(db,economy='gb',fetcher=lambda *_:batch);self.assertEqual(result['failed'],1)
   self.assertEqual(db.execute('select count(*) from macro_official_release_checks').fetchone()[0],before)
   self.assertEqual(db.execute('select id,value,raw_payload from observations order by id').fetchall(),original)
   self.assertEqual(db.execute('select error_code from macro_series_refresh_state where source_series_id=(select id from source_series where external_id=%s)',(s.external,)).fetchone()[0],'official-release-due')
   calls=[];skipped=w.cycle(db,economy='gb',fetcher=lambda *_:calls.append(True));self.assertEqual(skipped['skipped'],1);self.assertFalse(calls)

if __name__=='__main__':unittest.main()
