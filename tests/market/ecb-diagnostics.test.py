"""Saved evidence did not retain the live cause; these are labelled transport fixtures."""
import sys,socket,ssl,json,io,unittest
from pathlib import Path
from datetime import date
from decimal import Decimal
from urllib.error import URLError,HTTPError
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a
KEY='FM.B.U2.EUR.4F.KR.DFR.LEV'
URL='https://data-api.ecb.europa.eu/service/data/FM/B.U2.EUR.4F.KR.DFR.LEV?format=csvdata&lastNObservations=1'
SPEC=a.Spec(None,'ecb-data-portal','policy-rate',KEY,'DFR','percent','daily','ecb:dfr',economy='euro-area',metadata={'referenceBasis':'effective date'})
CSV='KEY,TIME_PERIOD,OBS_VALUE\n'+KEY+',2026-09-16,2.5\n'
class Response:
 url=URL
 def __init__(self,data):self.data=data
 def __enter__(self):return self
 def __exit__(self,*args):pass
 def read(self,n):return self.data
class Ecb(unittest.TestCase):
 def setUp(self):
  p=patch.object(socket.socket,'connect',side_effect=AssertionError('No external requests'));p.start();self.addCleanup(p.stop)
 def test_effective_dates_and_unchanged_value_are_not_relabelled_as_today(self):
  with patch.object(a,'urlopen',return_value=Response(CSV.encode())) as http:
   batch=a.fetch([SPEC],'2026-08-11',date(2026,11,10));http.assert_called_once()
  point=batch[SPEC][0];self.assertEqual((point.period,point.end,point.value),('2026-09-16','2026-09-16',Decimal('2.5')));self.assertEqual(len(batch.snapshots),1)
 def test_exact_safe_transport_causes_do_not_retain_upstream_text(self):
  for failure,code in [(URLError(ssl.SSLCertVerificationError(1,'SECRET url')), 'ecb-tls-certificate-verification'),(URLError(socket.gaierror(-2,'SECRET')),'ecb-dns'),(TimeoutError('SECRET'),'ecb-timeout'),(URLError(ConnectionResetError('SECRET')),'ecb-connection'),(HTTPError(URL,503,'SECRET',{'Retry-After':'120'},None),'http-503')]:
   with self.subTest(code=code),patch.object(a,'urlopen',side_effect=failure):
    with self.assertRaises(a.AcquisitionError) as error:a.request(URL,False)
    self.assertEqual(error.exception.code,code);d=error.exception.diagnostic;self.assertEqual(d['stage'],'transport');self.assertNotIn('SECRET',json.dumps(d));self.assertIn('expected',d);self.assertIn('observed',d)
    if code=='http-503':self.assertEqual(error.exception.retry_seconds,120)
 def test_decode_columns_series_dates_values_and_empty_are_distinct(self):
  for body,code,field in [(b'\xff','ecb-utf8-decode','response'),(b'"KEY,TIME_PERIOD,OBS_VALUE','ecb-csv-malformed','csv.rows'),(b'<html>failure SECRET</html>','ecb-csv-columns','csv.columns'),(CSV.replace(KEY,'OTHER').encode(),'series-mismatch','KEY'),(CSV.replace('2026-09-16','2026-02-30').encode(),'ecb-period-invalid','TIME_PERIOD'),(CSV.replace('2.5','NaN').encode(),'ecb-value-invalid','OBS_VALUE'),(b'KEY,TIME_PERIOD,OBS_VALUE\n','ecb-empty-response','csv.rows')]:
   with self.subTest(code=code),patch.object(a,'urlopen',return_value=Response(body)):
    with self.assertRaises(a.AcquisitionError) as error:a.fetch([SPEC],'2026-08-11',date(2026,11,10))
    self.assertEqual(error.exception.code,code);self.assertEqual(error.exception.diagnostic['field'],field);self.assertNotIn('SECRET',json.dumps(error.exception.diagnostic))
if __name__=='__main__':unittest.main()
