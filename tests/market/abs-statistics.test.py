"""ABS publisher identities, native signs/scales and release-version regression checks."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import base64
import copy
from datetime import date
import hashlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'ingestion'))
import macro_adapters as a
import abs_statistics as abs
FIX=ROOT/'tests/market/fixtures/abs';PAGES=json.loads((FIX/'pages.json').read_text())['pages']
class Native(unittest.TestCase):
 def fetch(self,family,pages=None,sheets=None,today=date(2026,10,16)):
  pages=pages or copy.deepcopy(PAGES);calls=[]
  def request(url,kind=True,**_):
   calls.append(url)
   if kind=='binary':
    raw=(FIX/url.rsplit('/',1)[1]).read_bytes();return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
   return pages[family]
  specs=[s for s in a.registry({'AU':'AUS'}) if s.source=='abs' and s.definition['family']==family]
  with patch.object(a,'request',side_effect=request):
   if sheets is None:batch=a.fetch(specs,'2016-10-16',today)
   else:
    with patch.object(abs,'workbook',return_value=sheets):batch=a.fetch(specs,'2016-10-16',today)
  return specs,batch,calls
 def sheets(self,filename):
  raw=(FIX/filename).read_bytes();return abs.workbook({'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()})
 def test_published_yoy_precision_and_latest_period_are_native(self):
  ss,b,calls=self.fetch('cpi');self.assertEqual([str(b[s][-1].value) for s in ss],['4.0','3.6'])
  self.assertTrue(all(len(b[s])==17 for s in ss));self.assertEqual(len(calls),3)
  self.assertTrue(all(b[s][-1].period=='2026-08-01' and b[s][-1].end=='2026-08-31' for s in ss))
  self.assertEqual(b.releases[ss[0]]['nextReleaseDate'],'2026-10-28')
 def test_labour_is_seasonally_adjusted_total_persons_not_trend_or_sex_subset(self):
  ss,b,_=self.fetch('labour');self.assertEqual([str(b[s][-1].value) for s in ss],['4.7','14782.7'])
  self.assertEqual(b[ss[0]][-1].published_at,'2026-10-15T00:30:00Z')
  self.assertEqual(b.releases[ss[0]]['publisherRelease'],'15/10/2026 11:30am AEDT')
  self.assertEqual(b[ss[0]][-1].metadata['xlsxRaw'],'4.7183487');self.assertEqual(b[ss[0]][-1].period,'2026-09-01')
  self.assertIn('thousand',ss[1].unit)
 def test_quarter_is_full_flow_and_growth_is_published_not_annualized(self):
  ss,b,_=self.fetch('gdp');self.assertEqual([str(b[s][-1].value) for s in ss],['0.4','699461','742502'])
  self.assertTrue(all(b[s][-1].period=='2026-04-01' and b[s][-1].end=='2026-06-30' for s in ss))
  self.assertEqual(b.releases[ss[0]]['publishedAt'],'2026-09-02T01:30:00Z')
 def test_external_liability_sign_is_retained_with_explicit_indicator(self):
  ss,b,_=self.fetch('external');self.assertEqual([str(b[s][-1].value) for s in ss],['-24803','-27220','638918'])
  self.assertEqual(ss[1].unit,'million AUD, SA, quarterly flow');self.assertEqual(ss[2].indicator,'net-international-liability-position');self.assertEqual(ss[2].metadata['signConvention'],'liabilities minus assets; positive means net liability')
 def test_wrong_native_id_geography_adjustment_unit_or_frequency_fails(self):
  base=self.sheets('62020001.xlsx')
  for row,value in [(1,'Unemployment rate ; Males ;'),(2,'000'),(3,'Trend'),(5,'Quarter'),(10,'A84423050B')]:
   sheets=copy.deepcopy(base);sheets['Data1']['rows'][row]['BN']=value
   with self.assertRaisesRegex(a.AcquisitionError,'abs-definition-or-release-mismatch'):self.fetch('labour',sheets=sheets)
 def test_workbook_lag_missing_observation_and_series_count_mismatch_fail(self):
  base=self.sheets('62020001.xlsx')
  for kind in ['end','count','missing']:
   sheets=copy.deepcopy(base);rows=sheets['Data1']['rows']
   if kind=='end':rows[8]['BN']='46235'
   if kind=='count':rows[9]['BN']='583'
   if kind=='missing':del rows[max(rows)]['BN']
   with self.assertRaisesRegex(a.AcquisitionError,'abs-definition-or-release-mismatch'):self.fetch('labour',sheets=sheets)
 def test_future_clock_timezone_disagreement_and_incomplete_reference_fail(self):
  for old,new in [('2026-10-15T00:30:00Z','2026-10-17T00:30:00Z'),('11:30am AEDT','11:30am AEST'),('September 2026','October 2026')]:
   pages=copy.deepcopy(PAGES);pages['labour']=pages['labour'].replace(old,new)
   with self.assertRaisesRegex(a.AcquisitionError,'abs-definition-or-release-mismatch'):self.fetch('labour',pages=pages)
 def test_old_workbook_offsite_redirect_and_rebased_volume_fail(self):
  for family,old,new in [('cpi','/aug-2026/','/jul-2026/'),('cpi','href="/statistics/','href="https://example.com/statistics/'),('gdp','2023-24','2024-25')]:
   pages=copy.deepcopy(PAGES);pages[family]=pages[family].replace(old,new)
   with self.assertRaisesRegex(a.AcquisitionError,'abs-definition-or-release-mismatch'):self.fetch(family,pages=pages)
 def test_nonstandard_excel_epoch_is_rejected(self):
  import io,zipfile
  raw=(FIX/'62020001.xlsx').read_bytes();out=io.BytesIO()
  with zipfile.ZipFile(io.BytesIO(raw)) as src,zipfile.ZipFile(out,'w') as dest:
   for info in src.infolist():
    data=src.read(info.filename)
    if info.filename=='xl/workbook.xml':data=data.replace(b'<workbookPr',b'<workbookPr date1904="1"',1)
    dest.writestr(info,data)
  payload=out.getvalue()
  def request(url,kind=True,**_):
   return {'base64':base64.b64encode(payload).decode(),'sha256':hashlib.sha256(payload).hexdigest()} if kind=='binary' else PAGES['labour']
  ss=[s for s in a.registry({'AU':'AUS'}) if s.source=='abs' and s.definition['family']=='labour']
  with patch.object(a,'request',side_effect=request),self.assertRaisesRegex(a.AcquisitionError,'abs-definition-or-release-mismatch'):a.fetch(ss,'2016-10-16',date(2026,10,16))

import os,contextlib,io
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
from uuid import uuid4
import macro_refresh as w
from datetime import datetime,timezone
class FixtureTime(datetime):
 @classmethod
 def now(cls,tz=None):return datetime(2026,10,16,tzinfo=timezone.utc).astimezone(tz or timezone.utc)
@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'isolated PostgreSQL requires full gate')
class Storage(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import psycopg
  from psycopg import sql
  cls.schema='abs_accept_'+uuid4().hex;base=os.environ['CALENDAR_TEST_DATABASE_URL']
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(cls.schema)))
   for table in ['countries','sources','indicators','source_series','observations','calendar_event_revisions']:
    db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(cls.schema),sql.Identifier(table),sql.Identifier(table)))
  parts=urlsplit(base);q=dict(parse_qsl(parts.query));q['options']='-c search_path='+cls.schema+',public';cls.url=urlunsplit((*parts[:3],urlencode(q).replace('+','%20'),parts.fragment))
  with psycopg.connect(cls.url) as db:
   db.execute("insert into countries(iso2,iso3,name,currency_code) values('AU','AUS','Fixture AU','AUD')")
   db.execute("insert into indicators(slug,name,category,unit,frequency) values('cpi','CPI','inflation','percent','monthly'),('unemployment-rate','Unemployment rate','labour','percent','monthly'),('real-gdp-growth','Real GDP growth','growth','percent','quarterly')")
   for file in ['046_macro_refresh.sql','050_shared_economies.sql','052_official_statistics.sql','053_stats_nz.sql','054_japan_cpi.sql','055_abs_statistics.sql','055_abs_statistics.sql']:db.execute((ROOT/'database/migrations'/file).read_text())
  print('Retained ABS acceptance schema: '+cls.schema)
 def test_shared_intake_append_only_bindings_cooldown_and_ordered_migration_replay(self):
  import psycopg
  case=Native('test_published_yoy_precision_and_latest_period_are_native')
  def fetcher(ss,*_):return case.fetch(ss[0].definition['family'])[1]
  with psycopg.connect(self.url) as db,patch.object(w,'datetime',FixtureTime),contextlib.redirect_stdout(io.StringIO()):
   result=w.cycle(db,economy='au',source='abs',fetcher=fetcher)
   self.assertEqual((result['updated'],result['failed'],result['observations']),(10,0,500))
   observations=db.execute('select id,value,period_start,period_end,published_at,raw_payload from observations order by id').fetchall()
   checks=db.execute('select id,source_series_id,observation_id,proof from macro_official_release_checks order by id').fetchall()
   self.assertEqual(len(checks),10);self.assertTrue(all(r[3]['method']=='abs-current-workbook-v1' for r in checks));self.assertTrue(all(r[4] is not None for r in observations));db.commit()
   for file in ['052_official_statistics.sql','053_stats_nz.sql','054_japan_cpi.sql','055_abs_statistics.sql']:db.execute((ROOT/'database/migrations'/file).read_text())
   self.assertEqual(db.execute('select id,value,period_start,period_end,published_at,raw_payload from observations order by id').fetchall(),observations)
   self.assertEqual(db.execute('select id,source_series_id,observation_id,proof from macro_official_release_checks order by id').fetchall(),checks)
   self.assertEqual(w.cycle(db,economy='au',source='abs',fetcher=lambda *_:self.fail('Cooldown refetch'))['skipped'],10)
   row=db.execute('select source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof from macro_official_release_checks limit 1').fetchone();db.commit()
   with self.assertRaisesRegex(Exception,'binding mismatch'):db.execute('insert into macro_official_release_checks(source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof) values(%s,%s,%s,%s,%s,%s)',(*row[:5],w.Jsonb({**row[5],'method':'sbj-estat-monthly-file-v1'})))
   db.rollback()
if __name__=='__main__':unittest.main()
