import sys,unittest,csv,io
from pathlib import Path
from datetime import date
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a
import bis_policy as b
class Policy(unittest.TestCase):
 def setUp(self):self.s=b.specs(a.Spec,{'NZ':'NZL'})[0]
 def text(self,**changes):
  row={'FREQ':'D','REF_AREA':'NZ','UNIT_MEASURE':'368','UNIT_MULT':'0','TIME_PERIOD':'2024-06-01','OBS_VALUE':'5.5','OBS_STATUS':'A','COMPILATION':'Official Cash Rate','SOURCE_REF':'Reserve Bank of New Zealand','SUPP_INFO_BREAKS':'','TITLE':'New Zealand','OBS_CONF':'F','OBS_PRE_BREAK':''};row.update(changes)
  out=io.StringIO();writer=csv.DictWriter(out,fieldnames=row);writer.writeheader();writer.writerow(row);return out.getvalue()
 def parse(self,text):return b.parse(text,self.s,'2024-01-01',date(2024,7,1),a.Point)
 def test_native_identity_units_and_missing_values(self):
  p=self.parse(self.text())[0];self.assertEqual(str(p.value),'5.5');self.assertIsNone(p.published_at);self.assertIsNone(p.vintage);self.assertEqual(p.metadata['historyBasis'],'current-vintage');self.assertEqual(self.parse(self.text(OBS_VALUE='NaN',OBS_STATUS='M')),[])
 def test_wrong_country_units_frequency_or_future_date_fail(self):
  for changes in [{'REF_AREA':'AU'},{'UNIT_MULT':'2'},{'FREQ':'M'},{'TIME_PERIOD':'2025-01-01'},{'OBS_VALUE':'NaN'}]:
   with self.subTest(changes=changes),self.assertRaises((ValueError,ArithmeticError)):self.parse(self.text(**changes))
 def test_duplicate_period_fails(self):
  text=self.text();self.assertRaises(ValueError,self.parse,text+text.splitlines()[1]+'\n')
 def test_shared_snapshot_and_separate_indicator(self):
  self.assertEqual(self.s.indicator,'policy-benchmark-rate')
  with patch.object(a,'request',return_value=self.text()):batch=a.fetch([self.s],'2024-01-01',date(2024,7,1))
  self.assertEqual(len(batch.snapshots),1);self.assertEqual(batch.releases,{});self.assertEqual(len(batch[self.s]),1)
 def test_retained_live_nz_csv_ends_at_source_boundary_not_parser_cutoff(self):
  # Official v1/v2 GETs on27 October returned identical CSV. No live test request.
  text=(Path(__file__).parent/'fixtures/bis-policy/nz-daily-2026-10-27.csv').read_text()
  with patch.object(a,'request',return_value=text) as request:
   batch=a.fetch([self.s],'2026-07-29',date(2026,10,27))
  self.assertIn('endPeriod=2026-10-27',request.call_args.args[0])
  self.assertEqual(len(batch[self.s]),58)
  self.assertEqual(sum(row['OBS_STATUS']=='M' for row in csv.DictReader(io.StringIO(text))),22)
  self.assertEqual(max(p.period for p in batch[self.s]),'2026-10-16')
  rows=list(csv.DictReader(io.StringIO(text)));extra=dict(rows[-1]);extra['TIME_PERIOD']='2026-10-23';rows.append(extra)
  out=io.StringIO();writer=csv.DictWriter(out,fieldnames=rows[0]);writer.writeheader();writer.writerows(rows)
  points=b.parse(out.getvalue(),self.s,'2026-07-29',date(2026,10,27),a.Point)
  self.assertEqual(max(p.period for p in points),'2026-10-23','A newer valid row is never discarded')
if __name__=='__main__':unittest.main()
