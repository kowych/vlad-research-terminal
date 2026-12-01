"""Metadata attribution admits context, never an automatic Trading decision."""
import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
from news_selection import assess
from classify_news import classify
class Context(unittest.TestCase):
 def test_talks_conflict_and_attributed_political_claims_are_watch_without_asset_bets(self):
  samples=[("First day of Ukraine peace talks 'very productive', US says",'Delegations from Kyiv, Washington and Moscow are in the United Arab Emirates for the first trilateral talks since February.'),('China and US resume trade negotiations','Delegations will meet next week.'),('French president says ceasefire proposal could lead to peace','No agreement has been reached.'),('Trump threatens military action against Iran','The White House described the comments as a warning.'),('Russian missiles attack Ukraine','The government reports damage.'),("White House defends Trump comment to let Iran take out US cities",'The White House said Trump was warning of the risk of a nuclear Iran.')]
  for headline,summary in samples:
   with self.subTest(headline=headline):
    article={'headline':headline,'summary':summary,'source_slug':'bbc-news-local','published_at':'2026-11-10T14:36:57Z'};d=assess(article);self.assertEqual(d['disposition'],'watch');self.assertTrue(d['worldContext']);self.assertEqual(classify(article)[-1],[]);self.assertEqual(d['phase'],'report');self.assertNotEqual(d['phase'],'decision');self.assertEqual(d['actionDate'],'2026-11-10')
 def test_noise_stays_background_and_existing_financial_admission_stays_strict(self):
  for headline in ['Britain celebrity wedding in London','Crypto thieves attack family in robbery','French students in salary talks','Trump threatens attack','What is the Ukraine peace plan?','Nuclear careers training course in Japan']:
   with self.subTest(headline=headline):self.assertEqual(assess({'headline':headline,'source_slug':'bbc-news-local'})['disposition'],'background')
  for article in [{'headline':'Consumer price index released','source_slug':'us-bls-releases'},{'headline':'China adopts new semiconductor export controls','source_slug':'eu-council-communications'}]:self.assertEqual(assess(article)['disposition'],'essential')
if __name__=='__main__':unittest.main()
