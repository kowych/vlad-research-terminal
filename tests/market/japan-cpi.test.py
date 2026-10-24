"""National/region, CPI basket, growth basis, index base and publisher-edition regressions."""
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
import japan_cpi as jp
FIX=ROOT/'tests/market/fixtures/japan-cpi';PAGES=json.loads((FIX/'pages.json').read_text())['pages']
class Native(unittest.TestCase):
 def specs(self):return [s for s in a.registry({'JP':'JPN'}) if s.source=='statistics-bureau-japan']
 def fetch(self,pages=None,today=date(2026,10,16),workbook=None):
  pages=pages or copy.deepcopy(PAGES);calls=[]
  def request(url,kind=True,**_):
   calls.append(url)
   if kind=='binary':
    raw=(FIX/'am01-1.xlsx').read_bytes();return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
   return pages['schedule' if url==jp.SCHEDULE else 'national' if url==jp.NATIONAL else 'ministry' if url==jp.MINISTRY else 'monthly' if 'month=' in url else 'portal']
  specs=self.specs()
  with patch.object(a,'request',side_effect=request):
   if workbook is not None:
    with patch.object(jp,'workbook',return_value=workbook):batch=a.fetch(specs,'2016-10-16',today)
   else:batch=a.fetch(specs,'2016-10-16',today)
  return specs,batch,calls
 def test_published_yoy_is_not_index_or_mom_and_baskets_remain_explicit(self):
  specs,b,_=self.fetch()
  self.assertEqual([str(b[s][-1].value) for s in specs],['102.2','1.9','1.7','1.9','1.6'])
  self.assertTrue(all(len(b[s])==118 for s in specs))
  self.assertTrue(all(b[s][-1].period=='2026-08-01' for s in specs))
  self.assertTrue(all(b[s][-1].published_at is None for s in specs))
  self.assertEqual(b[specs[2]][-1].metadata['publicationDate'],'2026-09-18')
  self.assertEqual(b.releases[specs[2]]['nextReleaseDate'],'2026-10-23')
  self.assertIn('fresh food',specs[2].metadata['basket']);self.assertIn('except alcohol',specs[4].unit)
  self.assertTrue(all(b.releases[s]['method']=='sbj-estat-monthly-file-v1' for s in specs))
 def test_official_next_release_uses_japan_not_the_tokyo_column(self):
  schedule=jp.release_schedule(PAGES['schedule'])
  self.assertEqual(schedule['2026-08-01'],'2026-09-18');self.assertEqual(schedule['2026-09-01'],'2026-10-23')
  self.assertEqual(schedule['2026-12-01'],'2027-01-22');self.assertEqual(schedule['2027-01-01'],'2027-02-19')
  with self.assertRaises(ValueError):jp.release_schedule('<table><tr><th>Tokyo</th><th>Japan</th></tr></table>')

 def test_tokyo_and_annual_tables_cannot_impersonate_monthly_japan(self):
  for change in [('Subgroup Index for Japan','Subgroup Index for Ku-area of Tokyo'),('Subgroup Index for Japan Monthly','Subgroup Index for Japan Annual Average')]:
   pages=copy.deepcopy(PAGES);pages['monthly']=pages['monthly'].replace(*change)
   with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(pages)
 def test_a_lagging_portal_cannot_certify_the_new_ministry_period(self):
  pages=copy.deepcopy(PAGES);pages['national']=pages['national'].replace('8月分','9月分').replace('9月18日公表','10月23日公表')
  with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(pages,today=date(2026,10,26))
 def test_an_old_index_base_and_offsite_file_fail_without_a_fallback(self):
  pages=copy.deepcopy(PAGES);pages['ministry']=pages['ministry'].replace('000001243876','000001150147')
  with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(pages)
  pages=copy.deepcopy(PAGES);pages['monthly']=pages['monthly'].replace('/en/stat-search/file-download?','https://example.com/en/stat-search/file-download?')
  with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(pages)
 def test_native_growth_sheet_basket_and_geography_are_all_verified(self):
  raw=(FIX/'am01-1.xlsx').read_bytes();base=jp.workbook({'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()})
  for kind in ['mom','basket','geography','base']:
   sheets=copy.deepcopy(base)
   if kind=='mom':sheets['am01-1 (3)']=sheets['am01-1 (2)']
   if kind=='basket':sheets['am01-1 (3)']['rows'][12]['J']='Food'
   if kind=='geography':sheets['am01-1 (3)']['rows'][694]['D']='13'
   if kind=='base':sheets['am01-1']['rows'][8]['AI']='2020=100'
   with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(workbook=sheets)
 def test_same_period_revision_keeps_original_release_and_new_edition_dates(self):
  pages=copy.deepcopy(PAGES);pages['monthly']=pages['monthly'].replace('Update date 2026-09-18','Update date 2026-10-02').replace('data-release_count="1"','data-release_count="2"')
  specs,b,_=self.fetch(pages)
  self.assertTrue(all(b[s][-1].vintage=='2026-10-02' for s in specs))
  self.assertTrue(all(b.releases[s]['publicationDate']=='2026-09-18' and b.releases[s]['editionDate']=='2026-10-02' for s in specs))
  self.assertTrue(all(b.releases[s]['releasePhase']=='revised' for s in specs))
 def test_stale_or_future_editions_and_incomplete_periods_cannot_pass(self):
  for old,new in [('Update date 2026-09-18','Update date 2026-09-17'),('Update date 2026-09-18','Update date 2026-10-17')]:
   pages=copy.deepcopy(PAGES);pages['monthly']=pages['monthly'].replace(old,new)
   with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(pages)
  pages=copy.deepcopy(PAGES);pages['national']=pages['national'].replace('8月分','9月分')
  with self.assertRaisesRegex(a.AcquisitionError,'sbj-definition-or-release-mismatch'):self.fetch(pages)


import os
import contextlib
import io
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
  cls.schema='japan_cpi_accept_'+uuid4().hex;base=os.environ['CALENDAR_TEST_DATABASE_URL']
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(cls.schema)))
   for table in ['countries','sources','indicators','source_series','observations','calendar_event_revisions']:
    db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(cls.schema),sql.Identifier(table),sql.Identifier(table)))
  parts=urlsplit(base);q=dict(parse_qsl(parts.query));q['options']='-c search_path='+cls.schema+',public';cls.url=urlunsplit((*parts[:3],urlencode(q).replace('+','%20'),parts.fragment))
  with psycopg.connect(cls.url) as db:
   db.execute("insert into countries(iso2,iso3,name,currency_code) values('JP','JPN','Fixture JP','JPY')")
   db.execute("insert into indicators(slug,name,category,unit,frequency) values('cpi','CPI','inflation','percent','monthly'),('core-cpi','Core CPI','inflation','percent','monthly')")
   for file in ['046_macro_refresh.sql','050_shared_economies.sql','052_official_statistics.sql','053_stats_nz.sql','054_japan_cpi.sql','054_japan_cpi.sql']:db.execute((ROOT/'database/migrations'/file).read_text())
  print('Retained Japan CPI acceptance schema: '+cls.schema)
 def test_scoped_collection_preserves_references_and_ordered_migration_replay(self):
  import psycopg
  case=Native('test_published_yoy_is_not_index_or_mom_and_baskets_remain_explicit')
  with psycopg.connect(self.url) as db,patch.object(w,'datetime',FixtureTime),contextlib.redirect_stdout(io.StringIO()):
   result=w.cycle(db,economy='jp',source='statistics-bureau-japan',fetcher=lambda *_:case.fetch()[1])
   self.assertEqual((result['updated'],result['failed'],result['observations']),(5,0,590))
   observations=db.execute('select id,value,period_start,period_end,published_at,raw_payload from observations order by id').fetchall()
   checks=db.execute('select id,source_series_id,observation_id,proof from macro_official_release_checks order by id').fetchall()
   self.assertEqual(len(checks),5);self.assertTrue(all(r[3]['method']=='sbj-estat-monthly-file-v1' for r in checks));self.assertTrue(all(r[4] is None for r in observations))
   db.commit()
   for file in ['052_official_statistics.sql','053_stats_nz.sql','054_japan_cpi.sql']:db.execute((ROOT/'database/migrations'/file).read_text())
   self.assertEqual(db.execute('select id,value,period_start,period_end,published_at,raw_payload from observations order by id').fetchall(),observations)
   self.assertEqual(db.execute('select id,source_series_id,observation_id,proof from macro_official_release_checks order by id').fetchall(),checks)
   skipped=w.cycle(db,economy='jp',source='statistics-bureau-japan',fetcher=lambda *_:self.fail('Cooldown must not refetch'))
   self.assertEqual(skipped['skipped'],5);self.assertEqual(db.execute('select count(*) from source_series').fetchone()[0],5)
   row=db.execute('select source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof from macro_official_release_checks limit 1').fetchone();db.commit()
   bad={**row[5],'method':'ons-latest-edition-v1'}
   with self.assertRaisesRegex(Exception,'binding mismatch'):
    db.execute('insert into macro_official_release_checks(source_series_id,observation_id,dataset_key,valid_until,snapshot_ids,proof) values(%s,%s,%s,%s,%s,%s)',(*row[:5],w.Jsonb(bad)))
   db.rollback()

if __name__=='__main__':unittest.main()
