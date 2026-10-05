// Explicit local process integration: isolated schema, fixture providers, copied app.
// Run from terminal root: node tests/fx-tracker/lifecycle.integration.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import net from 'node:net';
const root=process.cwd(), require=createRequire(path.join(root,'package.json'));
const {loadEnvConfig}=require('@next/env');
loadEnvConfig(root,false,{info(){},error(){}});
const {Pool}=require('pg');
assert(process.env.DATABASE_URL,'DATABASE_URL must be configured locally');
// Fail before any requests if the dedicated port belongs to another process.
await new Promise((resolve,reject)=>{const probe=net.createServer();probe.once('error',reject);probe.listen(3114,'127.0.0.1',()=>probe.close(resolve));});
const base=new Pool({connectionString:process.env.DATABASE_URL});
const schema=`fx_accept_${Date.now()}`;
const work=await fs.mkdtemp('/private/tmp/fx-lifecycle-');
const app=path.join(work,'app'), vault=path.join(work,'vault'), source=path.join(vault,'morning-digest');
await fs.mkdir(app,{recursive:true}); await fs.mkdir(source,{recursive:true});
for(const entry of ['app','components','lib','data','content','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts']){
 try{await fs.cp(path.join(root,entry),path.join(app,entry),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}
}
await fs.mkdir(path.join(app,'ingestion'),{recursive:true});
await fs.copyFile(path.join(root,'ingestion/fx_tracker_refresh.py'),path.join(app,'ingestion/fx_tracker_refresh.py'));
for(const entry of ['node_modules','.venv','public'])await fs.symlink(path.join(root,entry),path.join(app,entry));
await base.query(`create schema ${schema}`);
for(const table of ['fx_tracker_cache','fx_tracker_refresh_jobs'])await base.query(`create table ${schema}.${table} (like public.${table} including all)`);
const dbUrl=new URL(process.env.DATABASE_URL);dbUrl.searchParams.set('options',`-c search_path=${schema},public`);
// libpq URI options require %20; URLSearchParams uses +, unlike libpq.
dbUrl.search=dbUrl.search.replaceAll('+','%20');
const db=new Pool({connectionString:dbUrl.href});
const env={...process.env,NODE_ENV:'development',DATABASE_URL:dbUrl.href,FX_TRACKER_VAULT_PATH:vault,FX_TRACKER_REFRESH_ENABLED:'1',FX_TRACKER_LOCAL_MODE:'1',FX_TRACKER_REFRESH_TOKEN:'fixture-local-token',FX_TRACKER_PYTHON:path.join(root,'.venv/bin/python'),NEXT_TELEMETRY_DISABLED:'1'};
const url='http://127.0.0.1:3114';
let server=null, activeWorker=null;
const checks=[];
const check=name=>{checks.push(name);process.stdout.write(`PASS ${name}\n`);};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function stop(){if(server){const p=server;server=null;p.kill('SIGTERM');await Promise.race([once(p,'exit'),wait(5000)]);if(p.exitCode===null)p.kill('SIGKILL');}}
async function start(extra={}){
 const log=await fs.open(path.join(work,`server-${Date.now()}.log`),'a');
 server=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port','3114'],{cwd:app,env:{...env,...extra},stdio:['ignore',log.fd,log.fd]});await log.close();
 for(let i=0;i<80;i++){if(server.exitCode!==null)throw Error('Isolated Next server exited; inspect its private log');try{const r=await fetch(url+'/api/fx-tracker');if(r.status===200||r.status===503)return;}catch{}await wait(500);}
 throw Error('Isolated Next startup timed out');
}
async function read(){const r=await fetch(url+'/api/fx-tracker');assert.equal(r.status,200);return r.json();}
async function latest(){const r=await fetch(url+'/api/fx-tracker/refresh');assert.equal(r.status,200);return (await r.json()).job;}
async function post(){const r=await fetch(url+'/api/fx-tracker/refresh',{method:'POST',headers:{origin:url}});assert.equal(r.status,202);return (await r.json()).job;}
async function done(id){for(let i=0;i<100;i++){const j=await latest();if(j?.id===id&&!['queued','running'].includes(j.status))return j;await wait(200);}throw Error('Fixture job timed out');}
async function mode(value){await fs.writeFile(path.join(source,'control.json'),JSON.stringify({mode:value}));}
const pairs=JSON.parse(await fs.readFile(path.join(root,'tests/fx-tracker/fixtures/input.json'),'utf8')).pairs;
function bars(close){return Array.from({length:30},(_,i)=>{const d=new Date();d.setUTCDate(d.getUTCDate()-i);return {datetime:d.toISOString().slice(0,10),open:1,high:4,low:.5,close};});}
await fs.writeFile(path.join(source,'market_context.py'),`from pathlib import Path
import json, os, time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
BASE=Path(__file__).parent
WARSAW=ZoneInfo('Europe/Warsaw')
TD_KEY='fixture-not-a-key'
YAHOO_SYMBOLS={'USOIL':'CL=F','XAG/USD':'SI=F','SP500':'^GSPC','NAS100':'^NDX','GER40':'^GDAXI','EU50':'^STOXX50E'}
YAHOO_NOTE={p:'fixture provider' for p in YAHOO_SYMBOLS}
def state(): return json.loads((BASE/'control.json').read_text())['mode']
def rows():
 now=datetime.now(WARSAW)
 return [{'dt':(now-timedelta(days=i)).date().isoformat(),'o':1,'h':4,'l':.5,'c':3 if state()=='partial' else 2} for i in range(30)]
def fetch_td(pairs,*args):
 m=state()
 if m=='hang':
  (BASE/'worker-pid.json').write_text(json.dumps({'pid':os.getpid()}))
  time.sleep(180)
 if m in ('offline','rate-limit'): raise RuntimeError(m)
 time.sleep(.5)
 return {p:rows() for p in pairs if not(m=='partial' and p=='EUR/USD')}
def fetch_yahoo(*args):
 if state() in ('offline','rate-limit'): raise RuntimeError(state())
 return rows()
def _calendar_raw():
 if state() in ('offline','rate-limit'): return None,'unavailable'
 (BASE/'.ff_calendar_cache.json').write_text(json.dumps({'fetched':time.time(),'data':[]}))
 return [],'cache'
def tracker_calendar_rows(raw,now):return []
`);
try{
 await mode('success');await start();
 let snap=await read();assert.equal(snap.marketStatus,'missing');assert.equal(snap.markets.length,17);check('cold start without source/cache returns explicit missing data');
 const payload={generated_epoch:Date.now()/1000,pairs:Object.fromEntries(Object.keys(pairs).map(p=>[p,bars(1.5)]))};
 await fs.writeFile(path.join(source,'levels_data.json'),JSON.stringify({schemaVersion:1,kind:'LEVELS_DATA',payload}));
 snap=await read();assert(snap.markets.every(m=>m.bars.length>0));check('source publication imports all 17 markets');
 const requests=await Promise.all([post(),post()]);assert.equal(requests[0].id,requests[1].id);assert.equal((await done(requests[0].id)).status,'succeeded');check('concurrent requests share one job and real worker completes');
 const good=await read();const eur=good.markets.find(m=>m.instrument==='EUR/USD');assert.equal(eur.bars[0].close,2);
 await fs.writeFile(path.join(source,'levels_data.json'),'{invalid fixture');snap=await read();assert.equal(snap.markets.find(m=>m.instrument==='EUR/USD').bars[0].close,2);assert(snap.sourceIssues.some(i=>i.code==='invalid'));check('corrupt source does not erase last-good PostgreSQL cache');
 await mode('partial');let j=await post();assert.equal((await done(j.id)).status,'partial');snap=await read();assert.deepEqual(snap.markets.find(m=>m.instrument==='EUR/USD').bars,eur.bars);assert.equal(snap.markets.find(m=>m.instrument==='GBP/USD').bars[0].close,3);check('partial provider failure keeps failed instrument and updates successful ones');
 const retained=snap.markets.map(m=>m.bars);
 for(const failure of ['offline','rate-limit']){await mode(failure);j=await post();const outcome=await done(j.id);assert.equal(outcome.status,'failed');assert.equal(outcome.failedInstruments.length,17);snap=await read();assert.deepEqual(snap.markets.map(m=>m.bars),retained);check(`${failure} provider failure preserves all last-good bars and records failure`);}
 await mode('hang');j=await post();
 for(let i=0;i<50;i++){try{activeWorker=JSON.parse(await fs.readFile(path.join(source,'worker-pid.json'))).pid;break;}catch{}await wait(100);}
 assert(activeWorker>0);process.kill(activeWorker,'SIGTERM');activeWorker=null;
 await wait(400);await db.query("update fx_tracker_refresh_jobs set updated_at=now()-interval '11 minutes' where id=$1",[j.id]);
 const expired=await latest();assert.equal(expired.status,'failed');assert.equal(expired.phase,'worker heartbeat expired');check('terminated worker releases lock and stale heartbeat is reconciled');
 await mode('success');j=await post();assert.equal((await done(j.id)).status,'succeeded');check('retry after terminated worker completes without duplicate lock');
 const before=(await read()).markets.map(m=>m.bars);await stop();await start({FX_TRACKER_VAULT_PATH:path.join(work,'unavailable-vault')});snap=await read();assert.deepEqual(snap.markets.map(m=>m.bars),before);check('Next restart with unavailable source retains durable cache');
 await stop();await start({DATABASE_URL:'postgresql://fixture:fixture@127.0.0.1:1/fixture'});const unavailable=await fetch(url+'/api/fx-tracker');assert.equal(unavailable.status,503);check('database outage returns explicit 503 rather than empty successful data');
 await stop();await start({FX_TRACKER_VAULT_PATH:path.join(work,'unavailable-vault')});assert.deepEqual((await read()).markets.map(m=>m.bars),before);check('service returns to last-good snapshot after database access is restored');
 await fs.writeFile(path.join(work,'result.json'),JSON.stringify({checks,fixtureProvider:true,schema,work},null,2));
 console.log(`PASS ${checks.length} process checks; artifacts ${work}`);
}finally{
 if(activeWorker){try{process.kill(activeWorker,'SIGTERM');}catch{}}
 await stop();await db.end();
 // Only this invocation's new, isolated test schema is discarded; public data is untouched.
 assert(/^fx_accept_\d+$/.test(schema));await base.query(`drop schema ${schema} cascade`);await base.end();
}
