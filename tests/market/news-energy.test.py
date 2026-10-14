import copy,json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'ingestion'))
from news_review import validate
from news_selection import assess
from news_cases import validate as validate_cases

class ReviewedEnergy(unittest.TestCase):
 def setUp(self):self.records=json.loads((ROOT/'data/news-energy-review-2026-10-13.json').read_text())
 def test_pilot_preserves_dates_attribution_and_exposure(self):
  for record in self.records:
   validate(record);self.assertIsNone(record['publishedAt'])
   decision=assess({'headline':record['title'],'source_slug':record['source'],'review':record})
   self.assertEqual(decision['assetExposure'],record['assetExposure']);self.assertEqual(decision['actionDate'],record['eventDate'])
  self.assertEqual(self.records[1]['admission']['phase'],'proposal')
  self.assertIn('acceptance and compliance remain unconfirmed',self.records[1]['brief'])
  self.assertIn('14:20 UTC',self.records[3]['brief'])
 def test_reviewed_exposure_rejects_false_scope_and_unsupported_phase(self):
  record=self.records[0]
  mutations=[{'instrument':'xau-usd'},{'scope':'direct'},{'mechanism':'war'},{'reason':''},{'reason':'x'*351},{'targetPrice':100}]
  for patch in mutations:
   with self.subTest(patch=patch),self.assertRaises(ValueError):validate({**record,'assetExposure':{**record['assetExposure'],**patch}})
  for patch in [{'phase':'proposal'},{'channel':'security'},{'disposition':'watch'}]:
   with self.subTest(patch=patch),self.assertRaises(ValueError):validate({**record,'admission':{**record['admission'],**patch}})
  for patch in [{'url':'https://evil.example/fake'},{'publishedAt':'2026-10-13T14:20:00'},{'knownAt':'2020-01-01'}]:
   with self.subTest(patch=patch),self.assertRaises(ValueError):validate({**record,**patch})
 def test_unreviewed_conflict_does_not_gain_an_explicit_exposure(self):
  for title in ['Houthis threaten attacks in the Red Sea','Saudi airport attack kills 13 people','Students protest in France','Hospital receives backup diesel','Traders see oil at $200']:
   self.assertNotIn('assetExposure',assess({'headline':title,'source_slug':'bbc-news-local'}))
 def test_case_urls_are_existing_evidence_references_not_acquisition(self):
  batch=json.loads((ROOT/'data/news-energy-cases-2026-10-13.json').read_text());validate_cases(batch)
  for claim in [c for e in batch['occurrences'] for c in e['claims']]:self.assertTrue(claim['articleUrls'])
  broken=copy.deepcopy(batch);broken['occurrences'][0]['claims'][0]['articleIds']=['bad']
  with self.assertRaises(ValueError):validate_cases(broken)
  broken=copy.deepcopy(batch);broken['occurrences'][0]['claims'][0]['articleUrls']=['https://user:secret@example.com/x']
  with self.assertRaises(ValueError):validate_cases(broken)

if __name__=='__main__':unittest.main()
