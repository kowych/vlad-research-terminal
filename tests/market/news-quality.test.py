"""Offline editorial quality sample plus isolated retained-evidence acceptance."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import json
import os
import sys
import unittest
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit,urlunsplit,urlencode,parse_qsl
from uuid import uuid4
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
from news_selection import assess
from news_review import validate,citation_identities,run as import_reviews
from news_primary import enrich,oil_facts
from rss_news import selected_feed_items, UK_SANCTIONS_FEED, parse_feed
from thread_news_events import Cluster,similar

class Quality(unittest.TestCase):
 def test_labelled_reference_and_adversarial_metadata(self):
  samples=json.loads((Path(__file__).parent/'fixtures/news-quality.json').read_text())
  for sample in samples:
   with self.subTest(sample=sample['headline']):self.assertEqual(assess(sample)['disposition'],sample['expected'])
  print('Labelled editorial examples checked: '+str(len(samples))+' (a bounded reference, not global recall)')
 def test_reviewed_occurrence_survives_primary_title_admission_and_country_routing(self):
  from classify_news import classify
  for source,headline,release in (
   ('us-bls-releases','Both payroll employment and unemployment rate rose',{'currency':'USD','kind':'employment','period':'2026-09','releaseDate':'2026-10-02'}),
   ('bank-of-japan-communications','Tankan (Sept.): Summary and Outline',{'currency':'JPY','kind':'tankan','period':'2026-Q3','releaseDate':'2026-10-01'})):
   article={'source_slug':source,'headline':headline,'published_at':'2026-10-02T12:30:00Z','review':{'release':release}}
   admission=assess(article)
   self.assertEqual(admission['release'],release)
   self.assertEqual(admission['occurrenceKey'],':'.join(['release',release['currency'],release['kind'],release['period'],release['releaseDate']]))
  report={'source_slug':'reviewed-market-report','headline':'Global bond selloff and French financing stress','review':{'brief':'US 10-year yield reached 5.34%.'}}
  countries,_,_,_,_,impacts=classify(report)
  self.assertEqual({c.iso2 for c in countries},{'FR','US'});self.assertEqual([i.instrument for i in impacts],['us-10y'])
  g7={'source_slug':'eu-council-communications','headline':'G7 agrees oil reserve release'}
  self.assertEqual({c.iso2 for c in classify(g7)[0]},{'US','GB','CA','JP','DE','FR','IT'})
  official=assess({'source_slug':'eu-council-communications','headline':'G7 statement on energy security','review':{'title':'G7 agrees oil reserve release','brief':'G7 announces an oil and diesel release.','eventDate':'2026-10-02'}})
  secondary=assess({'source_slug':'bbc-news-local','headline':'G7 agrees oil reserve release','published_at':'2026-10-03T14:00:00Z','review':{'eventDate':'2026-10-02'}})
  self.assertEqual(official['disposition'],'essential');self.assertEqual(official['occurrenceKey'],'g7-energy-reserves:decision:2026-10-02');self.assertEqual(official['occurrenceKey'],secondary['occurrenceKey'])
 def test_review_schema_rejects_backdating_unknown_fields_login_or_ambiguous_period(self):
  record={'source':'us-bls-releases','url':'https://www.bls.gov/news.release/x.htm','publishedAt':None,'title':'Employment result','brief':'Original factual synthesis.','reviewer':'Fixture'}
  self.assertEqual(validate(record),record)
  for bad in ({'knownAt':'2000-01-01'}, {'url':'https://localhost/x'}, {'publishedAt':'2026-10-01T10:00:00'}, {'release':{'currency':'USD','kind':'employment','period':'September','releaseDate':'2026-10-02'}}):
   with self.assertRaises(ValueError):validate({**record,**bad})
 def test_reviewed_boj_https_matches_existing_rss_http_without_relabeling_raw(self):
  record={'source':'bank-of-japan-communications','url':'https://www.boj.or.jp/en/statistics/tk/tankan09a.htm'}
  self.assertEqual(citation_identities(record),[record['url'],'http://www.boj.or.jp/en/statistics/tk/tankan09a.htm'])
  self.assertEqual(citation_identities({'source':'us-bls-releases','url':'https://www.bls.gov/x'}),['https://www.bls.gov/x'])
 def test_reviewed_primary_channels_do_not_invent_a_supply_shutdown(self):
  from classify_news import classify
  records=json.loads((Path(__file__).resolve().parents[2]/'data/news-primary-case-review-2026-10-07.json').read_text())
  expected=[('essential','trade-policy'),('essential','trade-policy'),('watch','policy'),('watch','energy-safety')]
  for record,(disposition,channel) in zip(records,expected):
   validate(record)
   article={'source_slug':record['source'],'headline':record['title'],'review':record}
   decision=assess(article)
   self.assertEqual((decision['disposition'],decision['channel']),(disposition,channel))
   self.assertEqual(classify(article)[-1],[],'No invented directional energy exposure')
  for bad in ({'admission':{'disposition':'essential'}},{'admission':{**records[0]['admission'],'knownAt':'2000-01-01'}},{'admission':{**records[0]['admission'],'phase':'already-enforced'}}):
   with self.assertRaises(ValueError):validate({**records[0],**bad})
 def test_govuk_updated_is_discovery_time_not_action_or_publication(self):
  now=datetime(2026,10,7,tzinfo=timezone.utc)
  item={'title':'Sanctions notice','link':'https://www.gov.uk/government/news/fixture','updated':'2026-10-01T10:17:00+01:00','pub_date':None}
  variants=[item,{**item,'updated':'2020-01-01T00:00:00Z'},{**item,'updated':'2027-01-01T00:00:00Z'},{**item,'updated':None},{**item,'link':'https://evil.example/government/news/fake'},{**item,'link':'https://www.gov.uk/guidance/list'}]
  self.assertEqual(selected_feed_items(variants,UK_SANCTIONS_FEED,now),[item]);self.assertIsNone(item['pub_date'])
  self.assertEqual(selected_feed_items(variants,'https://other.example/feed',now),variants)
  xml=b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>id</id><title>Sanctions</title><link href="https://www.gov.uk/government/news/fixture"/><updated>2026-10-01T10:17:00+01:00</updated></entry></feed>'
  self.assertIsNone(parse_feed(xml)[0]['pub_date'])
 def test_iaea_https_review_adopts_feed_http_identity(self):
  r={'source':'iaea-news','url':'https://www.iaea.org/newscenter/pressreleases/update-369-iaea-director-general-statement-on-situation-in-ukraine'}
  self.assertEqual(citation_identities(r),[r['url'],r['url'].replace('https://','http://',1)])
 def test_similar_headlines_do_not_merge_different_actions_or_months(self):
  now=datetime.now(timezone.utc)
  a=Cluster('a','Oil reserves release','energy',now,4,frozenset({'US'}),frozenset({'oil','release'}),'release:USD:employment:2026-09:2026-10-02')
  b=Cluster('b',a.title,a.event_type,now,4,a.countries,a.tokens,'release:USD:employment:2026-08:2026-09-04')
  self.assertFalse(similar(a,b));self.assertTrue(similar(a,Cluster('c','Different headline',a.event_type,now,4,a.countries,frozenset(),a.occurrence_key)))
  self.assertFalse(similar(Cluster('d',a.title,a.event_type,now,4,a.countries,a.tokens),Cluster('e',a.title,a.event_type,now,4,a.countries,a.tokens)))
 def test_primary_enrichment_is_bounded_allowlisted_and_extracts_facts(self):
  page=b'<html><script>EIA forecasts Brent will average $999/b in 4Q26, $999/b higher than in last month\'s forecast</script><p>EIA forecasts Brent will average $105/b in 4Q26, $14/b higher than in last month\'s forecast.</p></html>'
  self.assertIn('$105/b',oil_facts(page)['brief']);self.assertNotIn('$999',oil_facts(page)['brief'])
  now=datetime(2026,10,7,tzinfo=timezone.utc);calls=[]
  items=[{'title':'Winter fuel outlook','link':f'https://www.eia.gov/pressroom/releases/press{i}.php','pub_date':'2026-10-06T17:00:00Z'} for i in range(4)]
  result=enrich(items,'https://www.eia.gov/rss/press_rss.xml',lambda url:calls.append(url) or page,now)
  self.assertEqual(len(calls),2);self.assertEqual(sum('primary_facts' in i for i in result),2)
  self.assertEqual(enrich(items,'https://other.example/feed',lambda _:self.fail('must not fetch'),now),items)
  self.assertNotIn('primary_facts',enrich([{**items[0],'link':'https://evil.example/page'}],'https://www.eia.gov/rss/x',lambda _:self.fail('must not fetch'),now)[0])
 def test_primary_failure_remains_explicit_without_discarding_metadata(self):
  def fail(_):raise ValueError('Login/invalid body')
  result=enrich([{'title':'Winter fuel outlook','link':'https://www.eia.gov/pressroom/releases/press1.php','pub_date':'2026-10-06T17:00:00Z'}],'https://www.eia.gov/rss/x',fail,datetime(2026,10,7,tzinfo=timezone.utc))
  self.assertEqual(result[0]['enrichment_error'],'ValueError')

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'Full gate required')
class Evidence(unittest.TestCase):
 def test_reviews_are_idempotent_immutable_and_reclassification_uses_new_knowledge(self):
  import psycopg
  from psycopg import sql
  import classify_news,thread_news_events
  root=Path(__file__).resolve().parents[2];schema='news_quality_accept_'+uuid4().hex;base=os.environ['CALENDAR_TEST_DATABASE_URL']
  tables=('sources','countries','indicators','market_instruments','news_feeds','raw_documents','news_articles','ingestion_runs','news_item_revisions','news_classification_state','news_event_clusters','news_event_scores','news_event_articles','news_event_countries','news_event_indicators','news_entities','news_event_entities','news_event_market_impacts','news_event_threads','news_event_thread_clusters')
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(schema)))
   for t in tables:db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(schema),sql.Identifier(t),sql.Identifier(t)))
  parts=urlsplit(base);params=dict(parse_qsl(parts.query));params['options']='-c search_path='+schema+',public';url=urlunsplit((*parts[:3],urlencode(params).replace('+','%20'),parts.fragment))
  with psycopg.connect(url) as db:
   db.execute((root/'database/migrations/043_news_quality.sql').read_text())
   db.execute("insert into countries(iso2,iso3,name) values('US','USA','United States')")
  record={'source':'us-bls-releases','url':'https://www.bls.gov/news.release/fixture.htm','publishedAt':'2026-10-02T12:30:00Z','title':'US jobs report','brief':'Payroll growth 29,000.','reviewer':'Isolated fixture','release':{'currency':'USD','kind':'employment','period':'2026-09','releaseDate':'2026-10-02'}}
  import_reviews(url,[record]);import_reviews(url,[record]);classify_news.run(url);thread_news_events.run(url)
  with psycopg.connect(url) as db:
   self.assertEqual(db.execute('select count(*) from news_editorial_reviews').fetchone()[0],1)
   self.assertEqual(db.execute('select count(*) from news_editorial_assessments').fetchone()[0],1)
   known=db.execute('select checked_at from news_editorial_reviews').fetchone()[0];self.assertGreater(known,datetime(2026,10,2,tzinfo=timezone.utc));db.commit()
   with self.assertRaisesRegex(Exception,'immutable'):db.execute("update news_editorial_reviews set reviewer='tampered'")
   db.rollback()
  import_reviews(url,[{**record,'brief':'Corrected payroll growth 28,000.'}]);classify_news.run(url);thread_news_events.run(url)
  with psycopg.connect(url) as db:
   self.assertEqual(db.execute('select count(*) from news_editorial_reviews').fetchone()[0],2)
   self.assertEqual(db.execute('select count(*) from news_event_clusters where status=\'open\'').fetchone()[0],1)
   self.assertEqual(db.execute('select count(*) from news_editorial_assessments').fetchone()[0],2)
  print('Retained editorial acceptance schema: '+schema)

if __name__=='__main__':unittest.main()
