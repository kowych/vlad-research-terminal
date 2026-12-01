import sys,unittest,socket
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
from datetime import datetime,timezone
import daily_sma as d
class XauProfile(unittest.TestCase):
 def node(self,zone='Australia/Sydney',stamp='2026-10-04'):
  return {'status':'ok','meta':{'symbol':'XAU/USD','interval':'1day','exchange_timezone':zone},'values':[{'datetime':stamp,'open':'100','high':'102','low':'99','close':'101'}]}
 def parse(self,node):
  s=next(s for s in d.SOURCES['instruments'] if s['id']=='xau-usd');return d.parse_node(node,['XAU/USD'],s,'D1',{'interval':'1day','outputsize':24,'timezone':'UTC'})
 def test_explicit_sydney_profile_dst_and_no_utc_inference(self):
  for date,hours in [('2026-10-04',23),('2026-04-05',25),('2026-11-07',24)]:
   values,meta,rejected=self.parse(self.node(stamp=date));bars=d.normalise_xau_d1(values,datetime(2026,11,20,tzinfo=timezone.utc),rejected)
   self.assertEqual((datetime.fromisoformat(bars[0]['end'])-datetime.fromisoformat(bars[0]['start'])).total_seconds(),hours*3600);self.assertEqual(meta['effectiveTimezone'],'Australia/Sydney');self.assertFalse(rejected)
  for zone in [None,'UTC','Europe/London']:
   with self.assertRaises(d.InputFailure):self.parse(self.node(zone))
 def test_offsets_nonmidnight_and_legacy_identity_fail_closed(self):
  for stamp in ['2026-10-04T00:00:00Z','2026-10-04 07:00:00','bad']:
   with self.assertRaises(d.InputFailure):self.parse(self.node(stamp=stamp))
  s=next(s for s in d.SOURCES['instruments'] if s['id']=='xau-usd');legacy={**s,'series':{**s['series'],'D1':'xau-usd.twelvedata.poi.d1.v1'}}
  with self.assertRaises(d.InputFailure):d.parse_node(self.node(),['XAU/USD'],legacy,'D1',{'interval':'1day','outputsize':24,'timezone':'UTC'})
 def test_h4_missing_zone_independent(self):
  s=next(s for s in d.SOURCES['instruments'] if s['id']=='xau-usd');n=self.node(None,'2026-11-02 00:00:00');n['meta']['interval']='4h';values,meta,rejected=d.parse_node(n,['XAU/USD'],s,'H4',{'interval':'4h','outputsize':150,'timezone':'UTC'});self.assertTrue(values);self.assertEqual(meta['effectiveTimezone'],'UTC')
if __name__=='__main__':
 socket.socket.connect=lambda *_:(_ for _ in ()).throw(AssertionError('No network'))
 unittest.main()
