import '../_support/database-test.mjs';
// Explicit local process integration: isolated schema, fixture providers, copied app.
// Run from terminal root: node tests/fx-tracker/lifecycle.integration.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn,execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import net from 'node:net';
import {tmpdir} from 'node:os';
const root=process.cwd(), require=createRequire(path.join(root,'package.json'));

const {Pool}=require('pg');
assert(process.env.DATABASE_URL,'DATABASE_URL must be configured locally');
// Fail before any requests if the dedicated port belongs to another process.
await new Promise((resolve,reject)=>{const probe=net.createServer();probe.once('error',reject);probe.listen(3114,'127.0.0.1',()=>probe.close(resolve));});
const base=new Pool({connectionString:process.env.DATABASE_URL});
const schema=`fx_accept_${Date.now()}`;
const work=await fs.mkdtemp(path.join(tmpdir(),'fx-lifecycle-'));
const app=path.join(work,'app'), vault=path.join(work,'vault'), source=path.join(vault,'morning-digest');
await fs.mkdir(app,{recursive:true}); await fs.mkdir(source,{recursive:true});
for(const entry of ['app','components','lib','public-site/media-allowlist.json','data','content','scripts','docs','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts']){
 try{await fs.cp(path.join(root,entry),path.join(app,entry),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}
}
const ai=JSON.parse(await fs.readFile(path.join(app,'data/fundamental-ai-config.json'),'utf8'));await fs.writeFile(path.join(app,'data/fundamental-ai-config.json'),JSON.stringify({...ai,enabled:false,dailyUsd:0,runUsd:0}));
await fs.mkdir(path.join(app,'ingestion'),{recursive:true});
await fs.mkdir(path.join(app,'data'),{recursive:true});
await fs.copyFile(path.join(root,'data/fundamental-release-contracts.json'),path.join(app,'data/fundamental-release-contracts.json'));
for(const name of ['fx_tracker_refresh.py','ff_calendar_import.py','ff_calendar_results.py']) await fs.copyFile(path.join(root,'ingestion',name),path.join(app,'ingestion',name));
// Keep real lock/recovery behavior inside the isolated fixture, without competing with the live collector.
const fixtureLock=Number(Date.now()%1000000000)+1000000000;const refreshPath=path.join(app,'ingestion/fx_tracker_refresh.py');await fs.writeFile(refreshPath,(await fs.readFile(refreshPath,'utf8')).replaceAll('87203941',String(fixtureLock)));
for(const name of ['abs_statistics.py','japan_cpi.py','stats_nz.py','official_statistics.py','macro_release_watch.py','economy_definitions.py','macro_refresh.py','fred_us.py','world_bank_core.py','eurostat_country_metrics.py','ecb_euro_area.py','bank_of_england_uk.py','boj_japan.py','rba_macro.py','publish_context.py'])await fs.copyFile(path.join(root,'ingestion',name),path.join(app,'ingestion',name));
await fs.copyFile(path.join(root,'ingestion/macro_adapters.py'),path.join(app,'ingestion/macro_adapters_real.py'));
// The combined coordinator is tested with an explicit offline POI fixture.
await fs.writeFile(path.join(app,'ingestion/price_location.py'),`from pathlib import Path
import json
BASE=Path(${JSON.stringify(source)})
def refresh(conn,mc,heartbeat,**kwargs):
 mode=json.loads((BASE/'control.json').read_text())['mode']
 with (BASE/'poi-calls.txt').open('a') as f:f.write('check\\n')
 failed=['EUR/JPY H4'] if mode=='poi-failure' else []
 heartbeat('Checking H4',28,failed,28)
 return {'completed':28,'total':28,'failed':failed,'success':27 if failed else 28}
`);
for(const entry of ['node_modules','.venv','public'])await fs.symlink(path.join(root,entry),path.join(app,entry));
await base.query(`create schema ${schema}`);
for(const table of ['fundamental_assessment_runs','fundamental_ai_budget_events','daily_pair_research_runs','daily_pair_research_withdrawals','daily_pair_research_validations','fx_tracker_cache','fx_tracker_refresh_jobs','calendar_source_snapshots','calendar_occurrences','calendar_event_revisions','calendar_snapshot_members','calendar_refresh_state','calendar_result_source_snapshots','calendar_event_results','calendar_result_event_links','countries','sources','indicators','source_series','observations','macro_dataset_refresh_state','macro_series_refresh_state','macro_refresh_runs'])await base.query(`create table ${schema}.${table} (like public.${table} including all)`);
const dbUrl=new URL(process.env.DATABASE_URL);dbUrl.searchParams.set('options',`-c search_path=${schema},public`);
// libpq URI options require %20; URLSearchParams uses +, unlike libpq.
dbUrl.search=dbUrl.search.replaceAll('+','%20');
const db=new Pool({connectionString:dbUrl.href});
await db.query(await fs.readFile(path.join(root,'database/migrations/037_instrument_context.sql'),'utf8'));
await db.query(await fs.readFile(path.join(root,'database/migrations/049_price_location.sql'),'utf8'));
await db.query(await fs.readFile(path.join(root,'database/migrations/040_macro_context_versions.sql'),'utf8'));
await db.query(await fs.readFile(path.join(root,'database/migrations/041_news_context_versions.sql'),'utf8'));
await db.query("insert into calendar_refresh_state(source_slug) values('forex-factory')");
await db.query("insert into countries(iso2,iso3,name) values('GB','GBR','Fixture GB')");
await db.query("insert into sources(slug,name,tier,source_type,base_url) values('bank-of-england','Fixture',1,'official','https://example.com')");
await db.query("insert into indicators(slug,name,category,unit,frequency) values('policy-rate','Rate','policy','percent','daily')");
const env={...process.env,NODE_ENV:'development',DATABASE_URL:dbUrl.href,FX_TRACKER_VAULT_PATH:vault,FX_TRACKER_REFRESH_ENABLED:'1',FX_TRACKER_LOCAL_MODE:'1',FX_TRACKER_REFRESH_TOKEN:'fixture-local-token',FX_TRACKER_PYTHON:path.join(root,'.venv/bin/python'),NEXT_TELEMETRY_DISABLED:'1'};
const url='http://127.0.0.1:3114';
function importSource(){return execFileSync(process.execPath,[path.join(root,'scripts/tracker-import.mjs')],{cwd:root,env,encoding:'utf8'});}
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
async function post(scope=''){const r=await fetch(url+'/api/fx-tracker/refresh'+scope,{method:'POST',headers:{origin:url}});assert.equal(r.status,202);return (await r.json()).job;}
async function done(id){for(let i=0;i<100;i++){const j=await latest();if(j?.id===id&&!['queued','running'].includes(j.status))return j;await wait(200);}throw Error('Fixture job timed out');}
async function mode(value){await fs.writeFile(path.join(source,'control.json'),JSON.stringify({mode:value}));}
const pairs=JSON.parse(await fs.readFile(path.join(root,'tests/fx-tracker/fixtures/input.json'),'utf8')).pairs;
function bars(close){return Array.from({length:30},(_,i)=>{const d=new Date();d.setUTCDate(d.getUTCDate()-i);return {datetime:d.toISOString().slice(0,10),open:1,high:4,low:.5,close};});}
await fs.writeFile(path.join(app,'ingestion/twelve_data.py'),`from pathlib import Path
import json, os, time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
BASE=Path(${JSON.stringify(source)})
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
 raw=[{'title':'Fixture CPI','country':'USD','date':datetime.now(WARSAW).isoformat(),'impact':'Medium','forecast':'0','previous':'0'}]
 (BASE/'.ff_calendar_cache.json').write_text(json.dumps({'fetched':time.time(),'data':raw}))
 return raw,'cache'
def tracker_calendar_rows(raw,now):return []
`);
// Real coordinator/storage, fixture adapter only. No provider request can escape.
// Explicit offline policy fixture: the coordinator must exercise its new dependency.
await fs.writeFile(path.join(app,'ingestion/currency_policy_news.py'),`from pathlib import Path
import os
def refresh(database_url,heartbeat):
 base=Path(os.environ['FX_TRACKER_VAULT_PATH'])/'morning-digest'
 with (base/'policy-calls.txt').open('a') as f:f.write('check\\n')
 heartbeat()
 return {'checked':7,'failed':0,'skipped':0}
`);
await fs.writeFile(path.join(app,'ingestion/macro_adapters.py'),`from macro_adapters_real import *
from pathlib import Path
import json
import os
SPEC=Spec('GB','bank-of-england','policy-rate','fixture-gb','Rate','percent','daily','fixture:country')
def registry(countries):return [SPEC] if 'GB' in countries else []
def fetch(specs,start,today):
 base=Path(os.environ['FX_TRACKER_VAULT_PATH'])/'morning-digest'
 with (base/'macro-calls.txt').open('a') as calls:calls.write('check\\n')
 if json.loads((base/'control.json').read_text())['mode']=='macro-failure':raise AcquisitionError('fixture-source-unavailable')
 return {s:[Point(today.isoformat(),today.isoformat(),Decimal('4'))] for s in specs}
`);
try{
 await mode('success');
 await fs.writeFile(path.join(source,'.ff_calendar_cache.json'),JSON.stringify({fetched:Date.now()/1000,data:[{title:'Fixture CPI',country:'USD',date:new Date().toISOString(),impact:'Medium',forecast:'0',previous:'0'}]}));
 await start();
 let snap=await read();assert.equal(snap.marketStatus,'missing');assert.equal(snap.markets.length,17);check('cold start without source/cache returns explicit missing data');
 const payload={generated_epoch:Date.now()/1000,pairs:Object.fromEntries(Object.keys(pairs).map(p=>[p,bars(1.5)]))};
 await fs.writeFile(path.join(source,'levels_data.json'),JSON.stringify({schemaVersion:1,kind:'LEVELS_DATA',payload}));
 snap=await read();assert.equal(snap.marketStatus,'missing');importSource();snap=await read();assert(snap.markets.every(m=>m.bars.length>0));check('GET has no source import; explicit ingestion publishes all 17 canonical markets');
 const requests=await Promise.all([post(),post()]);assert.equal(requests[0].id,requests[1].id);assert.equal((await done(requests[0].id)).status,'succeeded');check('concurrent requests share one job and real worker completes');
 assert.equal((await db.query('select count(*)::int n from observations')).rows[0].n,1);assert.equal((await fs.readFile(path.join(source,'macro-calls.txt'),'utf8')).trim(),'check');
 let countryJob=await latest();assert.equal(countryJob.total,18);assert.equal(countryJob.completed,18);assert.match(countryJob.phase,/Country series: 1 checked/);check('Daily job also checks country data through the real coordinator');
 const countryCheck=(await db.query('select checked_at from macro_series_refresh_state')).rows[0].checked_at;
 countryJob=await post();assert.equal((await done(countryJob.id)).status,'succeeded');assert.match((await latest()).phase,/1 skipped/);assert.equal((await db.query('select count(*)::int n from observations')).rows[0].n,1);assert.equal((await fs.readFile(path.join(source,'macro-calls.txt'),'utf8')).trim(),'check');check('second Daily refresh respects country cooldown without provider calls or duplicates');
 await mode('macro-failure');await db.query("update macro_dataset_refresh_state set next_check_at=now()-interval '1 minute'");countryJob=await post();assert.equal((await done(countryJob.id)).status,'partial');assert.match((await latest()).phase,/1 failed/);assert.deepEqual((await db.query('select checked_at from macro_series_refresh_state')).rows[0].checked_at,countryCheck);assert.equal((await db.query('select count(*)::int n from observations')).rows[0].n,1);check('country-source failure is visible while prices and last-good country data remain');
 const macroRuns=(await db.query('select count(*)::int n from macro_refresh_runs')).rows[0].n;
 countryJob=await post('?scope=prices');assert.equal((await done(countryJob.id)).status,'succeeded');assert.equal((await db.query('select count(*)::int n from macro_refresh_runs')).rows[0].n,macroRuns);check('automatic price-gap scope does not collect country data');
 assert.equal((await fetch(url+'/api/fx-tracker/refresh?scope=unknown',{method:'POST',headers:{origin:url}})).status,400);check('invalid scope is rejected before creating a job');await mode('success');
 const beforeDailyMacro=(await db.query('select count(*)::int n from macro_refresh_runs')).rows[0].n;
 const dailyJob=await post('?scope=daily');const dailyDone=await done(dailyJob.id);assert.equal(dailyDone.status,'succeeded');assert.equal(dailyDone.completed,45);assert(!dailyDone.phase.includes('Country'));assert.equal((await db.query('select count(*)::int n from macro_refresh_runs')).rows[0].n,beforeDailyMacro);check('lean Daily refresh updates prices and screening without macro acquisition');
 const leanResponse=await fetch(url+'/api/fx-tracker?view=daily');assert.equal(leanResponse.status,200);const lean=await leanResponse.json();assert(lean.markets.every(m=>m.bars.length===0));assert(!lean.newsVersion);assert(!lean.dailyBias);check('Daily HTTP projection omits full bars and macro/news payloads');
 const beforeAnalysisCache=(await db.query('select count(*)::int n from fx_tracker_cache')).rows[0].n,poiBeforeAnalysis=await fs.readFile(path.join(source,'poi-calls.txt'),'utf8');
 const analysisJob=await post('?scope=analysis');await done(analysisJob.id);assert.equal((await db.query('select count(*)::int n from fx_tracker_cache')).rows[0].n,beforeAnalysisCache);assert.equal(await fs.readFile(path.join(source,'poi-calls.txt'),'utf8'),poiBeforeAnalysis);assert.equal((await db.query('select count(*)::int n from macro_refresh_runs')).rows[0].n,beforeDailyMacro);check('explicit analysis worker leaves source stores untouched with model budget disabled');
 const combined=await post('?scope=all');const allResult=await done(combined.id);assert.equal(allResult.status,'succeeded');assert.equal(allResult.total,46);assert.equal(allResult.completed,46);assert.match(allResult.phase,/Screening updated/);assert.equal((await fs.readFile(path.join(source,'poi-calls.txt'),'utf8')).trim(),'check\ncheck');check('combined refresh checks legacy prices, screening and due countries under one worker');
 await mode('poi-failure');const poiFailure=await post('?scope=all');const partialPoi=await done(poiFailure.id);assert.equal(partialPoi.status,'partial');assert(partialPoi.failedInstruments.includes('EUR/JPY H4'));assert.match(partialPoi.phase,/Country series:/);check('screening failure preserves prices and country checks in the combined job');await mode('success');
 const good=await read();const eur=good.markets.find(m=>m.instrument==='EUR/USD');assert.equal(eur.bars[0].close,2);
 await fs.writeFile(path.join(source,'levels_data.json'),'{invalid fixture');const report=importSource();assert.match(report,/3 unavailable\/invalid/);snap=await read();assert.equal(snap.markets.find(m=>m.instrument==='EUR/USD').bars[0].close,2);check('corrupt source does not erase last-good PostgreSQL cache');
 await mode('partial');let j=await post();assert.equal((await done(j.id)).status,'partial');snap=await read();assert.deepEqual(snap.markets.find(m=>m.instrument==='EUR/USD').bars,eur.bars);assert.equal(snap.markets.find(m=>m.instrument==='GBP/USD').bars[0].close,3);check('partial provider failure keeps failed instrument and updates successful ones');
 const retained=snap.markets.map(m=>m.bars);
 for(const failure of ['offline','rate-limit']){await mode(failure);j=await post();const outcome=await done(j.id);assert.equal(outcome.status,'failed');assert.equal(outcome.failedInstruments.length,17);snap=await read();assert.deepEqual(snap.markets.map(m=>m.bars),retained);check(`${failure} provider failure preserves all last-good bars and records failure`);}
 await mode('hang');j=await post();
 for(let i=0;i<50;i++){try{activeWorker=JSON.parse(await fs.readFile(path.join(source,'worker-pid.json'))).pid;break;}catch{}await wait(100);}
 assert(activeWorker>0);process.kill(activeWorker,'SIGTERM');activeWorker=null;
 await wait(400);await db.query("update fx_tracker_refresh_jobs set updated_at=now()-interval '11 minutes' where id=$1",[j.id]);
 const expired=await latest();assert.equal(expired.status,'failed');assert.equal(expired.phase,'Daily refresh interrupted');check('terminated worker releases lock and reports interruption immediately');
 await db.query("insert into fx_tracker_refresh_jobs(status,updated_at) values('queued',now()-interval '11 minutes')");const abandoned=await latest();assert.equal(abandoned.status,'failed');assert.equal(abandoned.phase,'worker heartbeat expired');check('abandoned queued job still reconciles its expired heartbeat');
 await mode('success');j=await post();assert.equal((await done(j.id)).status,'succeeded');check('retry after terminated worker completes without duplicate lock');
 const before=(await read()).markets.map(m=>m.bars);await stop();await start({FX_TRACKER_VAULT_PATH:path.join(work,'unavailable-vault')});snap=await read();assert.deepEqual(snap.markets.map(m=>m.bars),before);check('Next restart with unavailable source retains durable cache');
 await stop();await start({DATABASE_URL:'postgresql://fixture:fixture@127.0.0.1:1/fixture'});const unavailable=await fetch(url+'/api/fx-tracker');assert.equal(unavailable.status,503);check('database outage returns explicit 503 rather than empty successful data');
 await stop();await start({FX_TRACKER_VAULT_PATH:path.join(work,'unavailable-vault')});assert.deepEqual((await read()).markets.map(m=>m.bars),before);check('service returns to last-good snapshot after database access is restored');
 await stop();await start({FX_TRACKER_PYTHON:path.join(work,'unavailable-python')});j=await post();const runtime=await done(j.id);assert.equal(runtime.status,'failed');assert.equal(runtime.phase,'Daily runtime unavailable');assert.deepEqual((await read()).markets.map(m=>m.bars),before);check('missing Python runtime finishes the queued job explicitly without erasing data');
 await fs.writeFile(path.join(work,'result.json'),JSON.stringify({checks,fixtureProvider:true,schema,work},null,2));
 console.log(`PASS ${checks.length} process checks; artifacts ${work}`);
}finally{
 if(activeWorker){try{process.kill(activeWorker,'SIGTERM');}catch{}}
 await stop();await db.end();
 // Retain the isolated schema and artifacts; no destructive cleanup.
 await base.end();
}
