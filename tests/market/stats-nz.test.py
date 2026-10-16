"""Stats NZ native workbook definitions, original references, revisions and release selection."""
import base64
import copy
import hashlib
from html import escape
import io
import json
from pathlib import Path
import sys
from datetime import date
from decimal import Decimal
import unittest
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'ingestion'))
import macro_adapters as a
import stats_nz as nz
FIX=ROOT/'tests/market/fixtures/stats-nz'
PAGES=json.loads((FIX/'pages.json').read_text())['pages']

class Native(unittest.TestCase):
 def group(self,family):return [s for s in a.registry({'NZ':'NZL'}) if s.dataset=='statsnz:'+family]
 def request(self,url,kind=True,**_):
  path=nz.urlsplit(url).path;slug=path.rstrip('/').split('/')[-1]
  if kind=='binary':
   raw=(FIX/slug).read_bytes();return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
  if path.startswith('/information-releases/'):
   key='cpi-release' if slug.startswith('consumers-price-index-') else 'gdp-release' if slug.startswith('gross-domestic-product-') else 'labour-release' if slug.startswith('labour-market-statistics-') else 'bop-release'
  else:key={'consumers-price-index-cpi':'cpi-index','gross-domestic-product-gdp':'gdp-index','unemployment-rate':'labour-index','balance-of-payments':'bop-index'}[slug]
  return '<div data-value="'+escape(json.dumps(self.pages[key]),quote=True)+'"></div>'
 def fetch(self,family,pages=None):
  self.pages=pages or copy.deepcopy(PAGES);specs=self.group(family)
  with patch.object(a,'request',side_effect=self.request):return specs,a.fetch(specs,'2016-10-15',date(2026,10,16))
 def test_native_cpi_is_published_yoy_and_not_quarterly_change(self):
  (s,),batch=self.fetch('cpi');p=batch[s][-1]
  self.assertEqual(str(p.value),'4.1');self.assertEqual((p.period,p.end),('2026-04-01','2026-06-30'))
  self.assertEqual(p.published_at,'2026-07-20T22:45:00+00:00')
  self.assertEqual(batch.releases[s]['nextReleaseDate'],'2026-10-22')
 def test_gdp_qoq_is_not_annual_average_or_same_quarter_last_year(self):
  specs,batch=self.fetch('gdp');p=batch[specs[0]][-1]
  self.assertEqual(str(p.value),'0.2');self.assertEqual(specs[0].unit,'percent q/q, SA')
  self.assertEqual(str(batch[specs[1]][-1].value),'71805')
  self.assertEqual(str(batch[specs[0]][-2].value),'0.9')
  self.assertEqual(batch[specs[1]][-2].flag,'R')
 def test_labour_is_total_age_15_plus_and_not_one_sex_or_trend(self):
  specs,b=self.fetch('labour')
  self.assertEqual([str(b[s][-1].value) for s in specs],['5.6','2905'])
  self.assertEqual(str(b[specs[0]][1].value),'4.9')
  self.assertEqual(b[specs[0]][-1].metadata['cell'],'Q46')
 def test_external_stocks_flows_and_ratios_keep_distinct_bases(self):
  specs,b=self.fetch('bop');values={s.external:str(b[s][-1].value) for s in specs}
  self.assertEqual(values,{'BOPQ.S06AC100000000D':'-1670','IIPQ.S06AA100000000Q':'-178266','BOPQ.S06AR00CABTOGDP':'-3.2','BOPQ.S06AR0NIIPTOGDP':'-39.0'})
  self.assertEqual(len(b[specs[0]]),8)
  self.assertTrue(all(b.releases[s]['method']=='statsnz-latest-release-v1' for s in specs))
 def test_nominal_gdp_is_quarterly_nsa_and_not_the_income_measure(self):
  (s,),b=self.fetch('nominal');self.assertEqual(str(b[s][-1].value),'114916');self.assertIn('NSA, quarterly flow',s.unit)
  self.assertEqual(b[s][-1].metadata['cell'],'BK27')
 def test_new_release_index_cannot_certify_an_old_workbook(self):
  pages=copy.deepcopy(PAGES)
  releases=pages['gdp-index']['PageBlocks'][0]['Thumbnails']
  item=max(releases,key=lambda x:x['DateTaxonomyTerm']['PublicationDate'])
  item['PageLink']='/information-releases/gross-domestic-product-september-2026-quarter/'
  with self.assertRaises((a.AcquisitionError,FileNotFoundError,AssertionError,KeyError)):
   self.fetch('gdp',pages)
 def test_release_version_mismatch_and_offsite_download_fail(self):
  for kind in ('version','url'):
   pages=copy.deepcopy(PAGES)
   if kind=='version':pages['cpi-release']['DateTaxonomyTerm']['PublicationDate']='2026-07-21 10:46:00'
   else:
    for doc in pages['cpi-release']['PageBlocks'][0]['Documents']:doc['DocumentLink']='https://example.com/stolen.csv'
   with self.assertRaisesRegex(a.AcquisitionError,'statsnz-definition-or-release-mismatch'):self.fetch('cpi',pages)
 def test_workbook_hash_and_text_numbers_are_checked(self):
  with self.assertRaises(ValueError):nz.workbook({'base64':base64.b64encode(b'not-a-workbook').decode(),'sha256':'wrong'})
  self.assertEqual(nz.cell_number({'numeric':False,'value':'-178,266','format':'General'}),Decimal('-178266'))
  self.assertEqual(nz.cell_number({'numeric':True,'value':'4.9000000000000004','format':'0.0'}),Decimal('4.9'))
  for value in ['=1+1','USD 20','1,23','Infinity','NaN']:
   with self.assertRaises(ValueError):nz.cell_number({'numeric':False,'value':value,'format':'General'})
 def test_wrong_sheet_basis_or_series_cannot_silently_use_neighbour_cells(self):
  s=self.group('gdp')[0];filename=FIX/'gross-domestic-product-june-2026-quarter.xlsx';raw=filename.read_bytes();payload={'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
  sheets=nz.workbook(payload)
  for change in ('basis','code'):
   sheet=copy.deepcopy(sheets['Table 4'])
   if change=='basis':sheet['rows'][4]['A']='Actual current prices'
   else:sheet['rows'][32]['D']='WRONG'
   with self.assertRaises(ValueError):nz.sheet_points(s,sheet,'2026-09-16T22:45:00+00:00',a.Point,a.period_end)


# Shared coordinator/storage acceptance runs only against a retained isolated schema.
import os
import contextlib
from datetime import datetime,timezone
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
from uuid import uuid4
import macro_refresh as w
class FixtureTime(datetime):
 @classmethod
 def now(cls,tz=None):return datetime(2026,10,16,tzinfo=timezone.utc).astimezone(tz or timezone.utc)

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'isolated PostgreSQL requires full gate')
class Storage(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import psycopg
  from psycopg import sql
  cls.schema='statsnz_accept_'+uuid4().hex;base=os.environ['CALENDAR_TEST_DATABASE_URL']
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(cls.schema)))
   for table in ['countries','sources','indicators','source_series','observations','calendar_event_revisions']:
    db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(cls.schema),sql.Identifier(table),sql.Identifier(table)))
  parts=urlsplit(base);q=dict(parse_qsl(parts.query));q['options']='-c search_path='+cls.schema+',public';cls.url=urlunsplit((*parts[:3],urlencode(q).replace('+','%20'),parts.fragment))
  with psycopg.connect(cls.url) as db:
   db.execute("insert into countries(iso2,iso3,name,currency_code) values('NZ','NZL','Fixture NZ','NZD')")
   db.execute("insert into indicators(slug,name,category,unit,frequency) values('cpi','CPI','inflation','percent','monthly'),('real-gdp-growth','GDP growth','growth','percent','quarterly'),('unemployment-rate','Unemployment','labour','percent','monthly')")
   for f in ['046_macro_refresh.sql','050_shared_economies.sql','052_official_statistics.sql','053_stats_nz.sql','053_stats_nz.sql']:db.execute((ROOT/'database/migrations'/f).read_text())
  print('Retained Stats NZ acceptance schema: '+cls.schema)
 def test_native_snapshots_checks_and_observations_are_shared_and_append_only(self):
  import psycopg
  specs=[s for s in a.registry({'NZ':'NZL'}) if s.source=='stats-nz'];case=Native('test_native_cpi_is_published_yoy_and_not_quarterly_change')
  def fetch(group,*_):return case.fetch(group[0].definition['family'])[1]
  with psycopg.connect(self.url) as db,patch.object(w,'datetime',FixtureTime),patch.object(w,'registry',return_value=specs),contextlib.redirect_stdout(io.StringIO()):
   result=w.cycle(db,economy='nz',fetcher=fetch);self.assertEqual(result['failed'],0);self.assertEqual(result['updated'],10)
   self.assertEqual(db.execute("select count(*) from macro_official_release_checks where proof->>'method'='statsnz-latest-release-v1'").fetchone()[0],10)
   rows=db.execute('select id,value,period_start,period_end,published_at,raw_payload from observations order by id').fetchall();self.assertEqual(len(rows),101)
   for r in rows:self.assertTrue(r[5]['snapshotIds']);self.assertIsNotNone(r[4])
   db.execute("update macro_dataset_refresh_state set next_check_at='2026-10-15T00:00:00Z'");db.commit()
   result=w.cycle(db,economy='nz',fetcher=fetch);self.assertEqual(result['observations'],0);self.assertEqual(result['unchanged'],10)
   self.assertEqual(db.execute('select count(*) from macro_official_release_checks').fetchone()[0],20)
   self.assertEqual(db.execute('select id,value,period_start,period_end,published_at,raw_payload from observations order by id').fetchall(),rows)
   self.assertEqual(db.execute('select count(*) from economy_source_series').fetchone()[0],10)

if __name__=='__main__':unittest.main()
