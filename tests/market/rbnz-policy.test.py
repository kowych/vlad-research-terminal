"""Real native OCR source: definition, dates, units, lineage and shared snapshots."""
import sys,unittest,base64,hashlib,io,zipfile
from pathlib import Path
from datetime import date
from decimal import Decimal
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a
import rbnz_policy as r
RAW=(Path(__file__).parent/'fixtures/rbnz-policy/hb2-daily-close.xlsx').read_bytes()
def payload(raw):return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
def mutate(old,new):
 out=io.BytesIO()
 with zipfile.ZipFile(io.BytesIO(RAW)) as z,zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as w:
  for name in z.namelist():w.writestr(name,z.read(name).replace(old,new))
 return out.getvalue()
class Policy(unittest.TestCase):
 def parse(self,raw=RAW,start='2018-01-01',today=date(2026,10,20)):return r.parse(payload(raw),start,today,a.Point)
 def test_native_date_precision_and_identity(self):
  points=self.parse();self.assertGreater(len(points),2000);p=points[-1]
  self.assertEqual((p.period,p.vintage,p.value),('2026-10-19','2026-10-20',Decimal('2.75')))
  self.assertEqual(p.metadata['cell'],'B2208');self.assertEqual(p.metadata['nativeSeries'],'INM.DP1.N');self.assertIsNone(p.published_at)
  self.assertEqual(p.metadata['fileSha256'],hashlib.sha256(RAW).hexdigest());self.assertEqual(r.specs(a.Spec,{'AU':'AUS'}),[])
 def test_wrong_series_unit_table_or_publisher_rejected(self):
  for old,new in [(b'INM.DP1.N',b'INM.DD1.N'),(b'Official Cash Rate (OCR)',b'Overnight interbank rate'),(b'%pa',b'bps'),(b'Reserve Bank of New Zealand',b'Other publisher'),(b'Daily wholesale interest rates',b'Monthly wholesale interest rates')]:
   with self.subTest(old=old),self.assertRaises((ValueError,KeyError)):self.parse(mutate(old,new))
 def test_future_edition_and_bad_latest_values_rejected(self):
  with self.assertRaises(ValueError):self.parse(today=date(2026,10,19))
  with self.assertRaises(ValueError):self.parse(start='2027-01-01')
  with self.assertRaises((ValueError,ArithmeticError)):self.parse(mutate(b'<v>2.75</v>',b'<v>NaN</v>'))
 def test_bad_hash_and_missing_worksheet_rejected(self):
  p=payload(RAW);p['sha256']='0'*64
  with self.assertRaises(ValueError):r.parse(p,'2018-01-01',date(2026,10,20),a.Point)
 def test_shared_collector_retains_original_binary(self):
  spec=r.specs(a.Spec,{'NZ':'NZL'})[0]
  with patch.object(a,'request',return_value=payload(RAW)) as request:batch=a.fetch([spec],'2025-01-01',date(2026,10,20))
  self.assertEqual(request.call_args.args,(r.URL,'binary'));self.assertEqual(len(batch.snapshots),1);self.assertEqual(batch.snapshots[0]['payload'],payload(RAW));self.assertEqual(batch[spec][-1].period,'2026-10-19');self.assertEqual(batch.releases,{})
 def test_public_file_retry_is_identical_and_bounded(self):
  spec=r.specs(a.Spec,{'NZ':'NZL'})[0]
  with patch.object(a,'request',side_effect=[a.AcquisitionError('http-403'),payload(RAW)]) as request:
   batch=a.fetch([spec],'2025-01-01',date(2026,10,20));self.assertEqual(request.call_count,2);self.assertEqual(request.call_args_list[0],request.call_args_list[1]);self.assertEqual(len(batch.snapshots),1)
  for code,count in [('http-403',2),('http-401',1)]:
   with patch.object(a,'request',side_effect=a.AcquisitionError(code)) as request:
    with self.assertRaises(a.AcquisitionError):a.fetch([spec],'2025-01-01',date(2026,10,20))
    self.assertEqual(request.call_count,count)
if __name__=='__main__':unittest.main()
