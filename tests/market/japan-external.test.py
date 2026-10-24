"""Japan native identity, scale, source selection and shared storage; offline fixtures."""
from pathlib import Path as _TestPath
import sys as _test_sys
_test_sys.path.insert(0,str(_TestPath(__file__).resolve().parents[1]/'_support'))
from test_database import install as _install_test_database
_install_test_database()
import sys,json,base64,hashlib,io,csv,zipfile,copy,unittest,os,contextlib
from pathlib import Path
from datetime import date,datetime,timezone
from unittest.mock import patch
from uuid import uuid4
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'ingestion'))
import macro_adapters as a
import japan_external as j
import macro_refresh as w
FIX=ROOT/'tests/market/fixtures/japan-external';PAGES=json.loads((FIX/'pages.json').read_text())
def packed(raw):return {'base64':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest()}
def request(url,kind=True,**_):
 if kind=='binary':return packed((FIX/url.rsplit('/',1)[1]).read_bytes())
 return PAGES['index' if url==j.INDEX else 'release']
class Native(unittest.TestCase):
 def specs(self):return j.specs(a.Spec,{'JP':'JPN'})
 def batch(self,s):
  with patch.object(a,'request',side_effect=request):return a.fetch([s],'2016-10-17',date(2026,10,17))
 def test_nominal_gdp_is_original_quarterly_level_and_not_an_alternative_table(self):
  s=self.specs()[0];b=self.batch(s);self.assertEqual(len(b[s]),38);p=b[s][-1]
  self.assertEqual((p.period,p.end,str(p.value)),('2026-04-01','2026-06-30','170214.0'));self.assertEqual(s.unit,'billion JPY, NSA, quarterly flow')
  self.assertIn('/gaku-mg2622.csv',p.metadata['fileUrl']);self.assertEqual(len(b.snapshots),3);self.assertFalse(b.releases)
  self.assertIsNone(p.published_at);self.assertIsNone(p.vintage)
 def test_boj_selects_nsa_total_and_net_assets_with_native_scales(self):
  _,account,position=self.specs();b=self.batch(account);p=b[account][-1]
  self.assertEqual((len(b[account]),p.period,str(p.value)),(118,'2026-08-01','40619.67522224'));self.assertEqual(account.unit,'100 million JPY, NSA, monthly flow')
  p=self.batch(position)[position][-1];self.assertEqual((p.period,p.end,str(p.value)),('2026-04-01','2026-06-30','561087.092281533'))
  self.assertIsNone(p.published_at);self.assertEqual(position.external,'BPBP6PN9')
 def test_archive_identity_unit_filename_and_hash_are_mandatory(self):
  s=self.specs()[1]
  with zipfile.ZipFile(FIX/'bp_m_en.zip') as z:rows=list(csv.reader(io.StringIO(z.read('bp_m_en.csv').decode())))
  for kind in ['code','unit','label','duplicate','period']:
   r=copy.deepcopy(rows)
   if kind=='code':r[1][0]='BPBP6JYACBX12'
   elif kind=='unit':r[1][3]='Billion Yen'
   elif kind=='label':r[1][2]='Current account/Net balance (Seasonally-adjusted)'
   elif kind=='duplicate':r.append(r[1])
   else:r[0][4]='201613'
   text=io.StringIO();csv.writer(text).writerows(r);raw=io.BytesIO()
   with zipfile.ZipFile(raw,'w') as z:z.writestr('bp_m_en.csv',text.getvalue())
   with self.assertRaises(ValueError):j.archive_points(s,packed(raw.getvalue()),'2016-01-01',date(2026,10,17),a.Point,a.period_end)
  payload=packed((FIX/'bp_m_en.zip').read_bytes());payload['sha256']='wrong'
  with self.assertRaises(ValueError):j.archive_points(s,payload,'2016-01-01',date(2026,10,17),a.Point,a.period_end)
 def test_gdp_wrong_definition_or_period_does_not_become_canonical(self):
  raw=(FIX/'gaku-mg2622.csv').read_bytes()
  for old,new in [('Nominal, Original Series','Nominal, Seasonally Adjusted Series'),('(Billion Yen)','(Million Yen)'),('GDP(Expenditure Approach)','PrivateConsumption')]:
   with self.assertRaises(ValueError):j.gdp_points(raw.decode('cp932').replace(old,new).encode('cp932'),'2016-10-17',a.Point,a.period_end,'2026-04-01')
  with self.assertRaises(ValueError):j.gdp_points(raw,'2016-10-17',a.Point,a.period_end,'2026-07-01')
 def test_offsite_or_wrong_release_file_fails_without_fallback(self):
  s=self.specs()[0]
  for old,new in [('/jp/sna/','https://example.com/jp/sna/'),('gaku-mg2622.csv','gaku-mg2612.csv')]:
   def get(url,kind=True,**_):return PAGES['release'].replace(old,new) if url!=j.INDEX and kind is False else request(url,kind)
   with patch.object(a,'request',side_effect=get),self.assertRaises(a.AcquisitionError):a.fetch([s],'2016-10-17',date(2026,10,17))
class FixtureTime(datetime):
 @classmethod
 def now(cls,tz=None):return datetime(2026,10,17,tzinfo=timezone.utc).astimezone(tz or timezone.utc)
@unittest.skipUnless(os.environ.get('CALENDAR_TEST_DATABASE_URL'),'isolated PostgreSQL requires full gate')
class Storage(unittest.TestCase):
 def test_shared_intake_idempotence_migration_and_honest_clocks(self):
  import psycopg
  from psycopg import sql
  schema='jpexternal_accept_'+uuid4().hex;base=os.environ['CALENDAR_TEST_DATABASE_URL']
  with psycopg.connect(base) as db:
   db.execute(sql.SQL('create schema {}').format(sql.Identifier(schema)))
   for table in ['countries','sources','indicators','source_series','observations','calendar_event_revisions']:db.execute(sql.SQL('create table {}.{} (like public.{} including all)').format(sql.Identifier(schema),sql.Identifier(table),sql.Identifier(table)))
  parts=urlsplit(base);q=dict(parse_qsl(parts.query));q['options']='-c search_path='+schema+',public';url=urlunsplit((*parts[:3],urlencode(q).replace('+','%20'),parts.fragment))
  with psycopg.connect(url) as db:
   db.execute("insert into countries(iso2,iso3,name,currency_code) values('JP','JPN','JP','JPY')")
   db.execute("insert into sources(slug,name,tier,source_type,base_url) values('boj','BoJ fixture',1,'official','https://www.stat-search.boj.or.jp')")
   for f in ['046_macro_refresh.sql','050_shared_economies.sql','052_official_statistics.sql','058_japan_external.sql','058_japan_external.sql']:db.execute((ROOT/'database/migrations'/f).read_text())
   db.commit()
   with patch.object(w,'datetime',FixtureTime),patch.object(w,'registry',return_value=j.specs(a.Spec,{'JP':'JPN'})),patch.object(a,'request',side_effect=request),contextlib.redirect_stdout(io.StringIO()):
    result=w.cycle(db,economy='jp');self.assertEqual((result['updated'],result['failed'],result['observations']),(3,0,194))
    original=db.execute('select id,value,period_start,period_end,as_of_date,ingested_at,published_at,raw_payload from observations order by id').fetchall();self.assertTrue(all(r[6] is None and r[7]['vintage_basis']=='local-acquisition' and r[7]['snapshotIds'] for r in original))
    result=w.cycle(db,economy='jp',fetcher=lambda *_:self.fail('Cooldown refetch'));self.assertEqual(result['skipped'],3)
    self.assertEqual(db.execute('select id,value,period_start,period_end,as_of_date,ingested_at,published_at,raw_payload from observations order by id').fetchall(),original)
  print('Retained Japan external schema: '+schema)
if __name__=='__main__':unittest.main()
