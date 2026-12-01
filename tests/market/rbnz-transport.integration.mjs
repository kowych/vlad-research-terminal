// Real Node macro-worker -> Python adapter -> SQL snapshots -> monetary reader.
// Only urllib's network boundary is stubbed; never contact a provider.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import pg from 'pg';
import {manual27Policy} from '../_support/manual27-policy.mjs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const schema='rbnz_transport_'+randomUUID().replaceAll('-','');
const base=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});
const url=new URL(process.env.TEST_DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');
const db=new pg.Pool({connectionString:url.href}),folder=await mkdtemp(path.join(tmpdir(),'research-rbnz-transport-test-'));
const at=new Date('2026-10-28T12:00:00Z');
const python=path.resolve('.venv/bin/python'),launcher=path.join(folder,'python'),trace=path.join(folder,'requests.jsonl');
await writeFile(launcher,`#!${python}
import sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path.cwd()/'tests/_support'))
from test_database import install
install()
sys.path.insert(0,str(Path.cwd()/'ingestion'))
import macro_adapters as a,macro_refresh as w,rbnz_policy as r
from urllib.error import HTTPError
from datetime import datetime,timezone
class Clock(datetime):
 @classmethod
 def now(cls,tz=None):return datetime(2026,10,28,12,tzinfo=timezone.utc)
w.datetime=Clock
class Response:
 url=r.DOC
 def __enter__(self):return self
 def __exit__(self,*args):pass
 def read(self,limit):return Path('tests/market/fixtures/rbnz-policy/b2-page-2026-10-27.html').read_bytes()[:limit]
def network(request,timeout):
 assert request.full_url==r.DOC and request.get_method()=='GET' and timeout==25
 with open(os.environ['RBNZ_TEST_TRACE'],'a') as f:f.write(json.dumps({'url':request.full_url,'method':request.get_method(),'headers':dict(request.header_items())})+'\\n')
 if os.environ['RBNZ_TEST_MODE']=='denied':raise HTTPError(request.full_url,403,'Forbidden',{},None)
 return Response()
a.urlopen=network
sys.argv=sys.argv[2:]
raise SystemExit(w.main())
`,{mode:0o700});
const run=mode=>spawnSync(process.execPath,['scripts/macro-worker.mjs','--source','reserve-bank-new-zealand-data','--dataset','rbnz:b2-daily-ocr'],{cwd:process.cwd(),env:{...process.env,DATABASE_URL:url.href,FX_TRACKER_PYTHON:launcher,RBNZ_TEST_MODE:mode,RBNZ_TEST_TRACE:trace},encoding:'utf8',timeout:30000});
try{
 await base.query('create schema '+schema);
 for(const table of ['countries','sources','indicators','source_series','observations','economies','economy_source_series','macro_series_refresh_state','macro_dataset_refresh_state','macro_dataset_snapshots','macro_refresh_runs','fundamental_ranking_publications','calendar_event_revisions'])await db.query(`create table ${table} (like public.${table} including all)`);
 await manual27Policy(db,at);
 const native=await db.query("select id::text,value::text,raw_payload from observations where source_series_id=(select ss.id from source_series ss join sources s on s.id=ss.source_id where s.slug='reserve-bank-new-zealand-data') order by id");
 const before=(await db.query("select checked_at from macro_dataset_refresh_state where dataset_key='rbnz:b2-daily-ocr'")).rows[0];
 const snapshots=(await db.query('select count(*)::int n from macro_dataset_snapshots')).rows[0].n;
 const denied=run('denied');assert.equal(denied.status,1,denied.stdout+denied.stderr);
 assert(denied.stdout.includes('"format": "html"'));assert(denied.stdout.includes('"transport": "python-urllib"'));
 const failed=(await db.query("select checked_at,status,error_code,next_check_at from macro_dataset_refresh_state where dataset_key='rbnz:b2-daily-ocr'")).rows[0];
 assert.equal(+failed.checked_at,+before.checked_at);assert.equal(failed.error_code,'http-403');assert.equal(failed.status,'failed');assert(failed.next_check_at>at);
 assert.equal((await db.query('select count(*)::int n from macro_dataset_snapshots')).rows[0].n,snapshots);
 const saved=(await db.query('select result from macro_refresh_runs order by started_at desc limit 1')).rows[0].result;
 assert.deepEqual(saved.sourceFailures,[{dataset:'rbnz:b2-daily-ocr',error:'http-403',request:{endpoint:'https://www.rbnz.govt.nz/statistics/series/exchange-and-interest-rates/wholesale-interest-rates',responseEndpoint:'https://www.rbnz.govt.nz/statistics/series/exchange-and-interest-rates/wholesale-interest-rates',format:'html',method:'GET',transport:'python-urllib',httpStatus:403,redirected:false}}]);
 const api=await import(moduleUrl(new URL('../../lib/research/monetary-support.server.ts',import.meta.url)));
 assert.deepEqual((await api.readMonetaryBoardFromClient(db,at)).issues,[]);assert.equal((await api.readMonetaryBoardFromClient(db,at)).rows.length,8);
 assert.equal(run('denied').status,0);assert.equal((await readFile(trace,'utf8')).trim().split('\n').length,1,'Backoff must prevent a second request');
 // Test fixture only: simulate reaching the next permissible check time.
 await db.query("update macro_dataset_refresh_state set next_check_at=$1::timestamptz-interval '1 second' where dataset_key='rbnz:b2-daily-ocr'",[at]);
 const success=run('ok');assert.equal(success.status,0,success.stdout+success.stderr);
 // Bind SQL-generated fixture availability to this historical reproduction's
 // clock, independently of the real calendar date on which the test is run.
 const known=new Date(+at-1000);
 await db.query('update observations set ingested_at=least(ingested_at,$1)',[known]);
 await db.query('update macro_dataset_snapshots set known_at=least(known_at,$1)',[known]);
 await db.query("update macro_series_refresh_state set checked_at=$1 where dataset_key='rbnz:b2-daily-ocr'",[known]);
 const board=await api.readMonetaryBoardFromClient(db,at);assert.deepEqual(board.issues,[]);assert.equal(board.rows.length,8);
 assert(!board.rows.some(r=>r.currency==='NZD'));const nz=(await db.query("select o.period_start::text date,o.value::float8 value,o.raw_payload from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id where s.slug='reserve-bank-new-zealand-data' order by o.period_start desc,o.ingested_at desc limit 1")).rows[0];assert.equal(nz.date,'2026-10-23');assert.equal(nz.value,2.75);assert(nz.raw_payload.snapshotIds.length);
 const preserved=(await db.query('select id::text,value::text,raw_payload from observations where id=any($1::uuid[]) order by id',[native.rows.map(r=>r.id)])).rows;assert.deepEqual(preserved,native.rows);
 assert.equal((await db.query('select count(*)::int n from macro_dataset_snapshots')).rows[0].n,snapshots+1);
 console.log('PASS test55432 actual macro-worker/adapter: HTML403 diagnostics persisted, last successful check/history unchanged, backoff/no retry; valid HTTP fixture -> snapshot/storage -> independent NZD Macro storage retained and all eight required Daily monetary inputs ready. No live provider/AI proof. Retained '+schema);
}finally{await db.end();await base.end();}
