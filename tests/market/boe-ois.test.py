"""Native OIS files, strict source definitions and bounded shared transport."""
import sys,unittest,base64,hashlib,io,zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from datetime import date
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import macro_adapters as a
import boe_ois as b
FIX=Path(__file__).parent/'fixtures/boe-ois/latest.zip'
def payload(raw):return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
def wrapped(name,raw):
 out=io.BytesIO()
 with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:z.writestr(name,raw)
 return out.getvalue()
def mutate(raw,fn):
 out=io.BytesIO()
 with zipfile.ZipFile(io.BytesIO(raw)) as z,zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as w:
  for name in z.namelist():w.writestr(name,fn(name,z.read(name)))
 return out.getvalue()
class Ois(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.archive=FIX.read_bytes()
  assert hashlib.sha256(cls.archive).hexdigest()=='98e899b9d4482317f7703f2d2c11b1cfd4cf63a938a6389877cbea8ec34a6978'
  with zipfile.ZipFile(io.BytesIO(cls.archive)) as z:cls.raw=z.read('OIS daily data current month.xlsx')
  cls.specs=b.specs(a.Spec,{'GB':'GBR'})
 def parse(self,raw=None,start='2026-10-01',today=date(2026,10,20)):
  return b.points(raw or self.raw,'native.xlsx',b.LATEST,'a'*64,start,today,a.Point)
 def test_native_file_preserves_quote_precision_and_lineage(self):
  p=self.parse()[6][-1]
  self.assertEqual(p.period,'2026-10-16');self.assertEqual(str(p.value),'4.1318053943574142')
  self.assertIsNone(p.vintage);self.assertIsNone(p.published_at)
  self.assertEqual(p.metadata['sheet'],'3. spot, short end');self.assertEqual(p.metadata['xlsxRaw'],str(p.value))
  rows=self.parse();self.assertEqual({len(v) for v in rows.values()},{12})
  self.assertEqual(len({v[-1].metadata['curveContentHash'] for v in rows.values()}),1)
  self.assertEqual(b.specs(a.Spec,{'US':'USA'}),[])
 def test_gilt_or_forward_workbook_cannot_substitute(self):
  for old,new in [(b'Bank of England UK OIS curve data',b'UK government curve data'),(b'UK OIS spot curve, short end',b'UK instantaneous OIS forward curve, short end')]:
   raw=mutate(self.raw,lambda name,data:data.replace(old,new))
   with self.assertRaises((KeyError,ValueError)):self.parse(raw)
 def test_wrong_tenor_date_system_or_future_curve_fails(self):
  raw=mutate(self.raw,lambda name,data:data.replace(b'date1904="false"',b'date1904="true"').replace(b'date1904="0"',b'date1904="1"') if name=='xl/workbook.xml' else data)
  # Some editions omit workbookPr's flag; add it explicitly for the regression.
  raw=mutate(raw,lambda name,data:data.replace(b'<workbookPr ',b'<workbookPr date1904="1" ',1) if name=='xl/workbook.xml' and b'date1904=' not in data else data)
  with self.assertRaises(ValueError):self.parse(raw)
  with self.assertRaises(ValueError):self.parse(today=date(2026,10,10))
  with self.assertRaises(ValueError):self.parse(start='2026-11-01')
 def test_bad_tenor_and_missing_latest_quote_fail(self):
  ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
  def change(address,remove=False):
   def edit(name,raw):
    if name!='xl/worksheets/sheet4.xml':return raw
    root=ET.fromstring(raw);cell=root.find('.//s:c[@r="'+address+'"]',ns)
    self.assertIsNotNone(cell)
    if remove:
     row=root.find('.//s:row[@r="17"]',ns);row.remove(cell)
    else:cell.find('s:v',ns).text='0.6'
    return ET.tostring(root)
   return mutate(self.raw,edit)
  with self.assertRaises(ValueError):self.parse(change('G4'))
  with self.assertRaises(ValueError):self.parse(change('G17',True))
 def test_large_transport_bound_is_only_for_exact_binary_archive(self):
  class Response:
   def __init__(self,url):self.url=url;self.size=None
   def __enter__(self):return self
   def __exit__(self,*_):pass
   def read(self,size):self.size=size;return b''
  for url,expected in [(b.ARCHIVE,16*1024*1024+1),(b.LATEST,a.LIMIT+1)]:
   response=Response(url)
   with patch.object(a,'urlopen',return_value=response):a.request(url,'binary')
   self.assertEqual(response.size,expected)
 def test_content_hash_versions_unchanged_sibling_nodes(self):
  changed=mutate(self.raw,lambda name,data:data.replace(b'4.1318053943574142',b'4.2318053943574142'))
  a0=self.parse();a1=self.parse(changed)
  self.assertNotEqual(a0[6][-1].value,a1[6][-1].value)
  self.assertEqual(a0[7][-1].value,a1[7][-1].value)
  self.assertNotEqual(a0[7][-1].metadata['curveContentHash'],a1[7][-1].metadata['curveContentHash'])
 def test_archive_bounds_hash_and_scope(self):
  bad=payload(self.archive);bad['sha256']='0'*64
  with self.assertRaises(ValueError):b.members(bad,True)
  with self.assertRaises(ValueError):b.members(payload(wrapped('../native.xlsx',self.raw)),True)
  with self.assertRaisesRegex(a.AcquisitionError,'boe-ois-definition-mismatch'):b.fetch(self.specs[:1],'2026-10-01',date(2026,10,20),None,a.Point,a.AcquisitionError)
 def test_shared_fetch_keeps_original_binary_and_no_fake_release_clock(self):
  # Synthetic archive wrapper uses the original workbook bytes for a scope/transport check.
  old=payload(wrapped('OIS daily data_2025 to present.xlsx',self.raw))
  with patch.object(a,'request',side_effect=lambda url,*_:old if url==b.ARCHIVE else payload(self.archive)) as request:
   batch=a.fetch(self.specs,'2026-10-01',date(2026,10,20))
  self.assertEqual(request.call_count,2);self.assertEqual(len(batch.snapshots),2)
  self.assertEqual(batch.snapshots[1]['payload']['sha256'],hashlib.sha256(self.archive).hexdigest())
  self.assertEqual(batch.releases,{})
  self.assertTrue(all(points[-1].metadata['fileUrl']==b.LATEST for points in batch.values()))

if __name__=='__main__':unittest.main()
