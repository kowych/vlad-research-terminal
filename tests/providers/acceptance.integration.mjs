// Actual Node→Python→PostgreSQL persistence, provider transport offline, isolated DB only.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
import pg from 'pg';
const schema='bounded_accept_'+randomUUID().replaceAll('-',''),temporary=await mkdtemp(path.join(tmpdir(),'research-bounded-db-'));
const base=new pg.Client({connectionString:process.env.TEST_DATABASE_URL});await base.connect();
await base.query('create schema '+schema);
const url=new URL(process.env.TEST_DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');
const db=new pg.Client({connectionString:url.href});await db.connect();
async function child(exe,args,env){
 const p=spawn(exe,args,{env,stdio:['ignore','pipe','pipe']});let output='';
 for(const stream of [p.stdout,p.stderr])stream.on('data',data=>{output+=data;});
 const status=await new Promise(resolve=>p.once('exit',resolve));
 assert(!output.includes('fixture-never-real'));
 if(status!==0)await writeFile(path.join(temporary,'last-child-error.txt'),output.replaceAll(decodeURIComponent(new URL(process.env.TEST_DATABASE_URL).password),'[test-password]'),{mode:0o600});
 return status;
}
const root=process.cwd(),quota=path.join(temporary,'quota'),trace=path.join(temporary,'trace.jsonl');
const env={...process.env,DATABASE_URL:url.href,TWELVEDATA_STATE_DIR:quota,TWELVEDATA_API_KEY:'fixture-never-real',
 FX_TRACKER_PYTHON:path.join(root,'.venv/bin/python'),PYTHONDONTWRITEBYTECODE:'1',PROVIDER_FIXTURE_REAL_DATABASE:'1',PROVIDER_FIXTURE_TRACE:trace,
 PYTHONPATH:[path.join(root,'tests/providers/worker-fixture'),path.join(root,'ingestion'),path.join(root,'tests/_support')].join(path.delimiter)};
async function job(){return (await db.query("insert into fx_tracker_refresh_jobs(status) values('queued') returning id")).rows[0].id;}
async function authorize(id,initialize=false){
 const code=`import os,time\nfrom provider_quota import Quota\nq=Quota()\n${initialize?"q.initialize();s=q.read();s['notBefore']=0;q.write(s)\n":''}q.authorize_acceptance('${id}',time.time()+120,1,time.time(),live_authorized=True)`;
 // Fixtures create permits only in the temporary ledger, never the actual provider directory.
 const clean={...env};delete clean.PYTHONPATH;
 clean.PYTHONPATH=path.join(root,'ingestion');
 assert.equal(await child(env.FX_TRACKER_PYTHON,['-B','-c',code],clean),0);
}
async function launch(id){return child(process.execPath,['scripts/daily-worker.mjs',id,'--td-acceptance'],env);}
try{
 for(const file of ['029_fx_tracker_cache.sql','037_instrument_context.sql'])await db.query(await readFile('database/migrations/'+file,'utf8'));
 await writeFile(trace,'');
 const first=await job();await authorize(first,true);assert.equal(await launch(first),0,'Worker fixture diagnostics: '+temporary);
 const row=(await db.query("select * from fx_tracker_cache where key='market:EUR/USD'")).rows[0];
 assert.equal(row.provider,'Twelve Data daily OHLC');assert.equal(row.payload.bars.length,60);
 assert.equal(Date.parse(row.payload.acquiredAt),row.generated_at.getTime());assert(row.imported_at>=row.generated_at);
 const revision=(await db.query('select id,identity_valid,series_slug from market_input_revisions')).rows[0];
 assert.equal(revision.identity_valid,true);assert.equal(revision.series_slug,row.payload.seriesId);
 assert.equal((await db.query('select count(*)::int n from market_bar_revisions')).rows[0].n,60);
 assert.equal((await db.query('select status,total,completed from fx_tracker_refresh_jobs where id=$1',[first])).rows[0].status,'succeeded');
 assert.equal(await launch(first),1);
 const other=await job();assert.equal(await launch(other),1);
 assert.equal((await db.query('select status from fx_tracker_refresh_jobs where id=$1',[other])).rows[0].status,'failed');
 const parallel=await job();await authorize(parallel);
 const statuses=await Promise.all([launch(parallel),launch(parallel)]);assert(statuses.includes(0));
 const requests=(await readFile(trace,'utf8')).trim().split('\n').map(JSON.parse).filter(e=>e.kind==='http-fixture');
 assert.equal(requests.length,2);assert(requests.every(e=>e.provider==='api.twelvedata.com'));
 assert.equal((await db.query('select count(*)::int n from market_input_revisions')).rows[0].n,2);
 const state=JSON.parse(await readFile(path.join(quota,'credits.json'),'utf8'));
 assert.equal(state.accountBudget,null);assert.equal(state.reservations.length,2);
 console.log('PASS real bounded worker: one cache/archive save, source labels/timestamps/60 bars, replay/other job denied, parallel one-use. Retained '+schema+' and '+temporary);
}finally{await db.end();await base.end();}
