from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import sys, unittest, os
from uuid import uuid4
from pathlib import Path
from datetime import datetime,timedelta,timezone
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
from macro_release_watch import should_probe, due_release_ids, CONTRACTS
class ReleaseWatch(unittest.TestCase):
 def test_due_release_bypasses_healthy_cadence_not_failure_backoff(self):
  now=datetime.now(timezone.utc);later=now+timedelta(hours=12)
  self.assertTrue(should_probe(later,0,False,['release'],now))
  self.assertFalse(should_probe(later,1,False,['release'],now))
  self.assertFalse(should_probe(later,0,False,[],now))
  self.assertTrue(should_probe(now,1,False,[],now))
  self.assertTrue(should_probe(later,0,True,[],now))
 def test_registry_is_exact_dataset_currency_and_title(self):
  mro=next(c for c in CONTRACTS if c['dataset']=='ecb:mro')
  self.assertEqual(mro['currency'],'EUR');self.assertEqual(mro['titles'],['Main Refinancing Rate'])
  self.assertNotIn('German CPI',mro['titles'])
 def test_no_calendar_and_unknown_dataset_do_not_invent_release(self):
  class DB:
   def execute(self,*_):return self
   def fetchone(self):return (None,)
  now=datetime.now(timezone.utc)
  self.assertEqual(due_release_ids(DB(),'fred:CPIAUCSL',now,now),[])
  self.assertEqual(due_release_ids(DB(),'uncontracted',now,now),[])

@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'requires isolated PostgreSQL')
class DatabaseReleaseWatch(unittest.TestCase):
 def test_latest_revision_cutoff_scope_and_midcheck_release(self):
  import psycopg
  from psycopg import sql
  uri=os.environ['CALENDAR_TEST_DATABASE_URL'];schema='release_watch_'+uuid4().hex
  with psycopg.connect(uri) as base:base.execute(sql.SQL('create schema {}').format(sql.Identifier(schema)))
  with psycopg.connect(uri,options='-c search_path='+schema+',public') as db:
   db.execute('create table calendar_event_revisions (like public.calendar_event_revisions including all)')
   now=datetime(2026,10,15,12,tzinfo=timezone.utc);checked=now-timedelta(hours=2);occurrence=uuid4()
   def insert(occurrence,currency,title,scheduled,known):
    return str(db.execute("""insert into calendar_event_revisions(occurrence_id,snapshot_id,observed_at,available_at,content_hash,title,currency_code,impact,provider_timestamp,provider_local_date,timing_precision,release_status,raw_payload)
     values(%s,%s,%s,%s,%s,%s,%s,'High',%s,%s,'unverified','unknown','{}') returning id""",(occurrence,uuid4(),known,known,uuid4().hex,title,currency,scheduled,scheduled.date())).fetchone()[0])
   # A release during the preceding request is still due: probe uses start, not completion.
   expected=insert(occurrence,'USD','CPI y/y',now-timedelta(hours=1),now-timedelta(hours=4));db.commit()
   self.assertEqual(due_release_ids(db,'fred:CPIAUCSL',checked,now),[expected])
   self.assertEqual(due_release_ids(db,'fred:CPIAUCSL',now,now),[])
   # New known revision moved the same occurrence into the future; old date must not win.
   insert(occurrence,'USD','CPI y/y',now+timedelta(days=1),now-timedelta(minutes=30))
   insert(uuid4(),'GBP','CPI y/y',now-timedelta(hours=1),now-timedelta(hours=4))
   insert(uuid4(),'USD','CPI y/y',now-timedelta(hours=1),now+timedelta(days=1));db.commit()
   self.assertEqual(due_release_ids(db,'fred:CPIAUCSL',checked,now),[])
   print('Retained release-watch schema: '+schema)
if __name__=='__main__':unittest.main()

