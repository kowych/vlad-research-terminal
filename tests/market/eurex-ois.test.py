"""Native discount factors; reject quote-type, identity, maturity and revision errors."""
import sys,unittest,base64,hashlib,csv,io
from pathlib import Path
from datetime import date
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import eurex_ois as e
import macro_adapters as a
RAW=(Path(__file__).parent/'fixtures/eurex-ois/discounts.csv').read_bytes()
URL='https://www.eurex.com/resource/blob/5649526/16a3446e7eecda9af96a253d12459af2/data/settlement-prices_20261019.csv'
def payload(raw):return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
class Native(unittest.TestCase):
 def setUp(self):self.specs=e.specs(a.Spec,{'US':'USA','JP':'JPN'})
 def parse(self,raw=RAW):return e.parse(payload(raw),URL,date(2026,10,20),self.specs,a.Point)
 def test_native_values_dates_and_lineage(self):
  values=self.parse();self.assertEqual(len(values),27)
  usd=next(p[0] for s,p in values.items() if s.external=='EUREX:USD.FEDFUNDS.1D:S:182D')
  self.assertEqual(str(usd.value),'0.97921518258167');self.assertEqual(usd.period,'2026-10-19');self.assertIsNone(usd.published_at)
  self.assertEqual(usd.metadata['nativeValue'],str(usd.value));self.assertEqual(usd.metadata['timestampTimezone'],'publisher-unspecified')
  self.assertEqual({s.economy for s in self.specs if s.country is not None},{None})
 def test_wrong_curve_type_missing_duplicate_or_bad_factor_rejected(self):
  for raw in [RAW.replace(b'USD.FEDFUNDS.1D',b'USD.SOFR.1D'),RAW.replace(b',S,',b',Z,'),RAW.split(b'\n',2)[0]+b'\n'+RAW.split(b'\n',2)[2],RAW+RAW.splitlines(keepends=True)[1],RAW.replace(b'0.97921518258167',b'NaN')]:
   with self.assertRaises((ValueError,ArithmeticError)):self.parse(raw)
 def test_bad_maturity_valuation_clock_and_future_edition_rejected(self):
  for raw in [RAW.replace(b'2027-04-19 00:00:00',b'2027-04-20 00:00:00'),RAW.replace(b'2026-10-19 23:59:00',b'2026-10-18 23:59:00',1)]:
   with self.assertRaises(ValueError):self.parse(raw)
  with self.assertRaises(ValueError):e.parse(payload(RAW),URL,date(2026,10,18),self.specs,a.Point)
 def test_file_hash_and_latest_link_contract(self):
  bad=payload(RAW);bad['sha256']='0'*64
  with self.assertRaises(ValueError):e.parse(bad,URL,date(2026,10,20),self.specs,a.Point)
  self.assertEqual(e.latest_url('<a href="'+URL+'">Download</a>',date(2026,10,20))[0],URL)
  with self.assertRaises(ValueError):e.latest_url('<a href="https://other.test/settlement-prices_20261019.csv">x</a>',date(2026,10,20))
 def test_changed_node_versions_whole_currency_only(self):
  before=self.parse();after=self.parse(RAW.replace(b'0.97921518258167',b'0.97911518258167'))
  for s in before:self.assertEqual(before[s][0].metadata['curveContentHash']==after[s][0].metadata['curveContentHash'],s.definition['currency']!='USD')
 def test_shared_batch_retains_original_file_and_separate_page(self):
  with patch.object(a,'request',side_effect=lambda url,*_:('<a href="'+URL+'">Download</a>') if url==e.DOC else payload(RAW)):
   batch=a.fetch(self.specs,'2023-01-01',date(2026,10,20))
  self.assertEqual(len(batch),27);self.assertEqual(len(batch.snapshots),2);self.assertEqual(batch.releases,{})
 def test_large_transport_only_for_exact_native_file(self):
  class Response:
   def __init__(self,url):self.url=url;self.size=None
   def __enter__(self):return self
   def __exit__(self,*_):pass
   def read(self,size):self.size=size;return b''
  for url,expected in [(URL,64*1024*1024+1),(e.DOC,a.LIMIT+1),(URL+'?x=1',a.LIMIT+1)]:
   response=Response(url)
   with patch.object(a,'urlopen',return_value=response):a.request(url,'binary')
   self.assertEqual(response.size,expected)
if __name__=='__main__':unittest.main()
