"""Offline feed contracts and isolated PostgreSQL revision/recovery acceptance."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import unittest
from datetime import datetime, timezone
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
from uuid import uuid4

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import rss_news as rss

class Parsing(unittest.TestCase):
 def test_optional_adapters_do_not_invent_missing_publication_dates(self):
  import alpha_vantage_news as alpha
  import federal_register_risk as register
  for value in (None,'bad'):
   self.assertIsNone(alpha.parse_time(value));self.assertIsNone(register.published_at(value))
 def test_discovery_index_time_is_distinct_and_missing_time_unknown(self):
  import gdelt_discovery as gdelt
  self.assertIsNone(gdelt.indexed_at(None))
  self.assertEqual(gdelt.indexed_at('20261007T120000Z').hour,12)

 def test_missing_invalid_and_unzoned_dates_stay_unknown(self):
  for value in (None,'','garbage','2026-10-01T10:00:00','Thu, 01 Oct 2026 10:00:00'):
   self.assertIsNone(rss.published_at(value))
  self.assertEqual(rss.published_at('2026-10-01T12:00:00+02:00').hour,10)
 def test_empty_valid_feed_is_healthy_and_invalid_xml_rejected(self):
  self.assertEqual(rss.parse_feed(b'<rss><channel/></rss>'),[])
  for data in (b'<html/>',b'<!DOCTYPE rss [<!ENTITY x "x">]><rss><channel/></rss>',b'<rss',b'x'*(rss.MAX_BYTES+1)):
   with self.assertRaises((ValueError,rss.ET.ParseError)):rss.parse_feed(data)
 def test_atom_updated_does_not_manufacture_publication(self):
  item=rss.parse_feed(b'<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="uk"><entry><id>x</id><link href="https://example.com/x"/><title>Test</title><updated>2026-10-01T12:00:00Z</updated></entry></feed>')[0]
  self.assertIsNone(item['pub_date']);self.assertEqual(item['language'],'uk')
 def test_summary_changes_count_as_corrections(self):
  item={'link':'https://example.com/a?utm_source=x','title':'Policy','description':'Before','pub_date':None}
  self.assertNotEqual(rss.revision_hash(item,'en'),rss.revision_hash({**item,'description':'After'},'en'))
  self.assertEqual(rss.canonicalize_url(item['link']),'https://example.com/a')
 def test_relative_publisher_links_resolve_to_the_feed_origin(self):
  items=rss.parse_feed(b'<rss><channel><item><title>Energy</title><link>/pressroom/release.php</link></item></channel></rss>','https://www.eia.gov/rss/press_rss.xml')
  self.assertEqual(items[0]['link'],'https://www.eia.gov/pressroom/release.php')
 def test_empty_primary_facts_preserve_metadata_hash_contract(self):
  item={'link':'https://example.com/policy','title':'Policy','description':'Unchanged','pub_date':None}
  self.assertEqual(rss.revision_hash(item,'en'),rss.revision_hash({**item,'primary_facts':{}},'en'))
 def test_incidental_primary_page_markup_does_not_create_fact_revisions(self):
  item={'link':'https://www.eia.gov/pressroom/releases/press593.php','title':'Outlook','primary_facts':{'brief':'Brent forecast $105/b.','pageHash':'first','method':'eia-public-domain-facts-v1'}}
  self.assertEqual(rss.revision_hash(item,'en'),rss.revision_hash({**item,'primary_facts':{**item['primary_facts'],'pageHash':'changed-markup'}},'en'))
  self.assertNotEqual(rss.revision_hash(item,'en'),rss.revision_hash({**item,'primary_facts':{**item['primary_facts'],'brief':'Brent forecast $106/b.'}},'en'))
 def test_nonpublic_endpoint_and_redirect_checks(self):
  with self.assertRaises(ValueError):rss.validate_endpoint('http://example.com/feed')
  with patch.object(rss.socket,'getaddrinfo',return_value=[(None,None,None,None,('127.0.0.1',443))]):
   with self.assertRaises(ValueError):rss.validate_endpoint('https://example.com/feed')
 def test_backoff_respects_retry_after_and_is_bounded(self):
  error=HTTPError('https://example.com',429,'Busy',{'Retry-After':'3600'},None)
  delay=rss.retry_seconds(error,1,datetime.now(timezone.utc));self.assertGreaterEqual(delay,3600);self.assertLessEqual(delay,3660)
  self.assertLessEqual(rss.retry_seconds(error,100,datetime.now(timezone.utc)),86400)

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'isolated PostgreSQL needs full gate')
class Database(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import psycopg
  from psycopg import sql
  base_url=os.environ['CALENDAR_TEST_DATABASE_URL'];cls.schema='news_feed_accept_'+uuid4().hex
  with psycopg.connect(base_url) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(cls.schema)))
   for name in ('sources','news_feeds','raw_documents','news_articles','ingestion_runs','news_event_articles','news_item_revisions','news_classification_state'):
    db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(cls.schema),sql.Identifier(name),sql.Identifier(name)))
  parts=urlsplit(base_url);params=dict(parse_qsl(parts.query));params['options']='-c search_path='+cls.schema+',public';cls.url=urlunsplit((*parts[:3],urlencode(params).replace('+','%20'),parts.fragment))
  with psycopg.connect(cls.url,row_factory=rss.dict_row) as db:
   db.execute((Path(__file__).resolve().parents[2]/'database/migrations/042_news_feed_reliability.sql').read_text())
   cls.source=db.execute("insert into sources(slug,name,tier,source_type,base_url) values('feed-fixture','Fixture',1,'official','https://example.com') returning id").fetchone()['id']
   cls.feed=db.execute("insert into news_feeds(source_id,name,feed_url,content_policy,country_scope) values(%s,'Fixture feed','https://example.com/feed','metadata_only',array['US']) returning *",(cls.source,)).fetchone()
  print('Retained news feed acceptance schema: '+cls.schema)
 def test_identity_corrections_reversions_and_immutable_history(self):
  import psycopg
  item={'guid':'stable','link':'https://example.com/policy','title':'Rate decision','description':'First','pub_date':None,'language':'en'}
  with psycopg.connect(self.url,row_factory=rss.dict_row) as db:
   with db.cursor() as cursor:
    self.assertEqual(rss.store_item(cursor,self.feed,item),'written')
    self.assertEqual(rss.store_item(cursor,self.feed,item),'unchanged')
    self.assertEqual(rss.store_item(cursor,self.feed,{**item,'link':'https://example.com/moved','description':'Corrected'}),'written')
    self.assertEqual(rss.store_item(cursor,self.feed,item),'written')
   self.assertEqual(db.execute('select count(*) n from raw_documents').fetchone()['n'],1)
   self.assertEqual(db.execute('select count(*) n from news_item_revisions').fetchone()['n'],3)
   self.assertIsNone(db.execute('select published_at from news_articles').fetchone()['published_at'])
   db.commit()
   with self.assertRaisesRegex(Exception,'immutable'):db.execute("update news_item_revisions set headline='tampered'")
   db.rollback()
 def test_one_failed_feed_and_304_are_independent_and_cooldown_prevents_requests(self):
  import psycopg
  with psycopg.connect(self.url) as db:
   db.execute("insert into news_feeds(source_id,name,feed_url,content_policy) values(%s,'Broken','https://example.com/broken','metadata_only')",(self.source,))
  calls=[]
  def fetch(feed):
   calls.append(feed['name'])
   if feed['name']=='Broken':raise HTTPError(feed['feed_url'],403,'Forbidden',{},None)
   return [],304,'etag','modified'
  with contextlib.redirect_stdout(io.StringIO()):
   result=rss.run(self.url,fetcher=fetch)
   again=rss.run(self.url,fetcher=fetch)
  self.assertEqual(result['completed'],1);self.assertEqual(result['failed'],1);self.assertEqual(again['skipped'],2);self.assertEqual(len(calls),2)
  with psycopg.connect(self.url,row_factory=rss.dict_row) as db:
   states=db.execute('select name,last_http_status,last_success_at,last_error from news_feeds order by name').fetchall()
   self.assertEqual(states[0]['last_http_status'],403);self.assertIsNone(states[0]['last_success_at'])
   self.assertEqual(states[1]['last_http_status'],304);self.assertIsNotNone(states[1]['last_success_at']);self.assertIsNone(states[1]['last_error'])

 def test_z_rejected_item_stays_out_of_revisions_while_other_items_are_saved(self):
  import psycopg
  with psycopg.connect(self.url) as db:
   db.execute("update news_feeds set next_check_at=clock_timestamp()-interval '1 second' where id=%s",(self.feed['id'],))
  good={'guid':'safe-fixture','link':'https://example.com/accepted','title':'Accepted fixture','description':'Verified separately','pub_date':'2026-10-26T08:00:00+00:00'}
  with contextlib.redirect_stdout(io.StringIO()):
   result=rss.run(self.url,fetcher=lambda feed:([good,{'title':'REJECTED_ITEM'}],200,None,None))
  self.assertEqual(result['failed'],0)
  with psycopg.connect(self.url,row_factory=rss.dict_row) as db:
   state=db.execute('select last_error,failure_count from news_feeds where id=%s',(self.feed['id'],)).fetchone()
   self.assertEqual(state['last_error'],'1 invalid or conflicting items');self.assertEqual(state['failure_count'],0)
   self.assertEqual(db.execute("select count(*) n from news_item_revisions where headline='REJECTED_ITEM'").fetchone()['n'],0)
   self.assertEqual(db.execute("select count(*) n from raw_documents where title_raw='REJECTED_ITEM'").fetchone()['n'],0)

class DublinDateContract(unittest.TestCase):
 def test_rss2_dublin_core_date_preserves_publisher_instant(self):
  from rss_news import parse_feed
  raw=b'<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item><title>Monetary policy assessment</title><link>https://www.snb.ch/en/decision</link><dc:date>2026-09-24T07:30:00Z</dc:date></item></channel></rss>'
  self.assertEqual(parse_feed(raw)[0]['pub_date'],'2026-09-24T07:30:00Z')

if __name__=='__main__':unittest.main()
