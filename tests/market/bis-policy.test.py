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
if __name__=='__main__':unittest.main()
