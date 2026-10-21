import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import currency_policy_news as p
class PolicyRefresh(unittest.TestCase):
 def test_only_curated_sources_use_existing_collector_and_backoff(self):
  calls=[];beats=[]
  def collector(db,source):calls.append(source);return {'completed':0,'failed':0,'skipped':1}
  r=p.refresh('fixture-only',lambda *a:beats.append(a),collector)
  self.assertEqual(calls,p.SOURCES);self.assertEqual(r['skipped'],len(p.SOURCES));self.assertEqual(r['failed'],0);self.assertEqual(set(r['unsupported']),{'NZD','PLN'});self.assertEqual(len(beats),len(p.SOURCES)+1)
 def test_one_failure_does_not_erase_other_sources(self):
  def collector(db,source):
   if source==p.SOURCES[0]:raise RuntimeError('fixture source unavailable')
   return {'completed':1,'failed':0,'skipped':0}
  r=p.refresh('fixture-only',collector=collector);self.assertEqual(r['failed'],1);self.assertEqual(r['checked'],len(p.SOURCES)-1)
if __name__=='__main__':unittest.main()
