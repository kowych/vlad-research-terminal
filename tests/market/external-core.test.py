"""Native BEA/FRED and fixed EA21 definitions. No network in tests."""
import sys,json,copy,os,io,contextlib,unittest
from pathlib import Path
from datetime import date
from unittest.mock import patch
from urllib.parse import urlsplit,parse_qs
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'ingestion'));import macro_adapters as a
FIX=ROOT/'tests/market/fixtures/external-core'
def specs():return [s for s in a.registry({'US':'USA','FR':'FRA'}) if s.indicator in ['nominal-gdp-level','current-account-balance','net-international-investment-position']]
def load(name):return json.loads((FIX/name).read_text())
class Native(unittest.TestCase):
 def test_us_native_units_dates_and_no_invented_publication_clock(self):
  for s in [s for s in specs() if s.country=='US']:
   with patch.dict(os.environ,{'FRED_API_KEY':'never-log'}),patch.object(a,'request',side_effect=[load('fred-'+s.external+'.json'),load('fred-obs-'+s.external+'.json')]):b=a.fetch([s],'2026-01-01',date(2026,10,17))
   self.assertEqual(len(b[s]),2);self.assertEqual(b[s][-1].period,'2026-04-01');self.assertEqual(b[s][-1].end,'2026-06-30');self.assertIsNone(b[s][-1].published_at);self.assertIsNone(b[s][-1].vintage)
   self.assertTrue(all('never-log' not in str(snapshot) and 'api_key=' not in snapshot['url'] for snapshot in b.snapshots))
 def test_us_metadata_and_quarter_labels_fail_closed(self):
  s=next(s for s in specs() if s.external=='IIPUSNETIQ');meta=load('fred-IIPUSNETIQ.json')
  for key,value in [('title','U.S. Assets'),('units_short','Bil. of $'),('frequency','Quarterly'),('seasonal_adjustment_short','SA')]:
   bad=copy.deepcopy(meta);bad['seriess'][0][key]=value
   with patch.dict(os.environ,{'FRED_API_KEY':'never-log'}),patch.object(a,'request',return_value=bad) as request,self.assertRaises(a.AcquisitionError):a.fetch([s],'2026-01-01',date(2026,10,17))
   self.assertEqual(request.call_count,1)
  data=load('fred-obs-IIPUSNETIQ.json');data['observations'][0]['date']='2026-03-31'
  with patch.dict(os.environ,{'FRED_API_KEY':'never-log'}),patch.object(a,'request',side_effect=[meta,data]),self.assertRaisesRegex(a.AcquisitionError,'reference-label-mismatch'):a.fetch([s],'2026-01-01',date(2026,10,17))
 def test_ea21_dimensions_scales_and_latest_stock_lag_are_explicit(self):
  labels={'nominal-gdp-level':'gdp','current-account-balance':'account','net-international-investment-position':'position'}
  for s in [s for s in specs() if s.economy=='euro-area']:
   data=load('ea21-'+labels[s.indicator]+'.json')
   with patch.object(a,'request',return_value=data):b=a.fetch([s],'2016-10-17',date(2026,10,17))
   self.assertEqual(s.geography,'EA21');self.assertIsNone(s.country);self.assertEqual(s.metadata['composition'],'fixed-21-country-aggregate')
   self.assertEqual(b[s][-1].period,'2026-01-01' if s.indicator=='net-international-investment-position' else '2026-04-01')
   self.assertIsNone(b[s][-1].published_at)
 def test_ea20_world_counterpart_and_gross_stock_cannot_substitute(self):
  s=next(s for s in specs() if s.indicator=='net-international-investment-position' and s.economy=='euro-area');data=load('ea21-position.json')
  for dimension,value in [('geo','EA20'),('partner','WRL_REST'),('stk_flow','A_LE'),('sector10','S121')]:
   bad=copy.deepcopy(data);bad['dimension'][dimension]['category']['index']={value:0}
   with patch.object(a,'request',return_value=bad),self.assertRaisesRegex(a.AcquisitionError,'dimension-mismatch'):a.fetch([s],'2016-10-17',date(2026,10,17))
if __name__=='__main__':unittest.main()
