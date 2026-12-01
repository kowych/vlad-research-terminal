import '../_support/database-test.mjs';
import assert from 'node:assert/strict';import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import {cp,mkdir,mkdtemp,open,readFile,writeFile,symlink} from 'node:fs/promises';import {spawn,execFileSync} from 'node:child_process';import {once} from 'node:events';import {tmpdir} from 'node:os';import path from 'node:path';import {setTimeout as wait} from 'node:timers/promises';import pg from 'pg';
import {manual27Policy} from '../_support/manual27-policy.mjs';
import {manualFixture} from './manual-fixture.mjs';
import net from 'node:net';
const root=process.cwd(),work=await mkdtemp(path.join(tmpdir(),'research-daily-manual-')),app=path.join(work,'app'),schema='market_http_'+randomUUID().replaceAll('-',''),port=Number(process.env.DAILY_TEST_PORT??3150),origin='http://127.0.0.1:'+port;
assert(port>1024&&![3000,5432,55432,3134,3147].includes(port));
// Never send fixture login/Refresh requests to a preview left on this port.
const probe=net.createServer();await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(port,'127.0.0.1',resolve);});await new Promise(resolve=>probe.close(resolve));
const base=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL}),scoped=new URL(process.env.TEST_DATABASE_URL);scoped.searchParams.set('options','-c search_path='+schema+',public');scoped.search=scoped.search.replaceAll('+','%20');const db=new pg.Pool({connectionString:scoped.href});
const password='Daily isolated fixture only',salt=randomBytes(16),hash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
let server,cookie='',keep=false;
async function request(route,{auth=false,foreign=false,headers={},...options}={}){return fetch(origin+route,{...options,headers:{...headers,origin:foreign?'https://foreign.example':origin,...(auth?{cookie}:{})}});}
const count=async()=>Number((await db.query('select count(*) n from fx_tracker_refresh_jobs')).rows[0].n);
async function stopped(){if(server&&server.exitCode===null){process.kill(-server.pid,'SIGTERM');await Promise.race([once(server,'exit'),wait(5000)]);if(server.exitCode===null)process.kill(-server.pid,'SIGKILL');}}
async function start(env){const log=await open(path.join(work,'server.log'),'a',0o600);server=spawn('/usr/bin/sandbox-exec',['-f',path.join(work,'preview.sb'),process.execPath,path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:app,env,detached:true,stdio:['ignore',log.fd,log.fd]});await log.close();for(let i=0;i<150;i++){assert.equal(server.exitCode,null,'Preview exited: '+work);try{if((await request('/api/fx-tracker/refresh')).ok)return;}catch{}await wait(350);}throw Error('Preview unavailable: '+work);}
async function finish(id){for(let i=0;i<100;i++){const j=(await db.query('select status from fx_tracker_refresh_jobs where id=$1',[id])).rows[0];if(['succeeded','partial','failed'].includes(j.status))return j.status;await wait(150);}throw Error('Fixture job did not finish');}
try{
 await base.query('create schema '+schema);for(const {tablename} of (await base.query("select tablename from pg_tables where schemaname='public'")).rows){assert.match(tablename,/^[a-z_][a-z0-9_]*$/);await db.query(`create table ${tablename} (like public.${tablename} including all)`);}
 const saved=manualFixture();await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('daily:manual:display',now(),'fixture','fixture',$1),('daily:manual:state',now(),'fixture','fixture',$2)",[saved,{lastSuccessfulAt:'2026-10-21T18:00:00.000Z',attempt:null}]);
 await cp(root,app,{recursive:true,filter:src=>{const rel=path.relative(root,src);return !rel.split(path.sep).some(part=>part.startsWith('.env'))&&!['.git','node_modules','.next','var','backups','reports','datasets','docs','.env.local','.env.openai.local','ingestion/.env.local'].some(x=>rel===x||rel.startsWith(x+'/'))&&!rel.endsWith('.tsbuildinfo');}});
 await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));await cp(path.join(root,'docs/prompts'),path.join(app,'docs/prompts'),{recursive:true});
 await cp(path.join(root,'tests/_support/manual-daily-worker.mjs'),path.join(app,'scripts/daily-full-worker.mjs'));
 const quotaDir=path.join(work,'blocked-provider-state');
 await mkdir(quotaDir,{recursive:true});
 const arm=()=>writeFile(path.join(quotaDir,'credits.json'),JSON.stringify({schemaVersion:1,reservations:[],notBefore:0,accountBudget:{remaining:41,validUntil:Date.now()/1000+600,confirmedAt:Date.now()/1000,manualRefresh:true,jobId:null}}),{mode:0o600});
 await manual27Policy(db);
 await db.query("update macro_dataset_refresh_state set failures=1,next_check_at=clock_timestamp()+interval '1 hour',error_code='http-403' where dataset_key='rbnz:b2-daily-ocr'");
 // The shared test preload deliberately blanks all provider keys. Stub only
 // credential presence in this owned copy; quota, budgets, SQL readiness and
 // owner checks stay real, and OS outbound network denial stays in force.
 await writeFile(path.join(app,'.env.openai.local'),'OPENAI_API_KEY=sk-fixture-never-sent\n',{mode:0o600});
 const preflightPath=path.join(app,'lib/fx-tracker/refresh-preflight.server.ts');
 await writeFile(preflightPath,(await readFile(preflightPath,'utf8')).replace('if(!state.configurationReady)', 'if(false)'));
 const ai=JSON.parse(await readFile(path.join(app,'data/fundamental-ai-config.json'),'utf8'));await writeFile(path.join(app,'data/fundamental-ai-config.json'),JSON.stringify({...ai,enabled:true,dailyUsd:.25,runUsd:.25}));
 const fonts=path.join(work,'fonts.cjs');await writeFile(fonts,"module.exports=new Proxy({}, {get:()=> '@font-face { font-family: fixture; src: url(https://fixture.invalid/font.woff2); }'});\n");
 await writeFile(path.join(work,'preview.sb'),`(version 1)\n(allow default)\n(deny network-outbound)\n(allow network-outbound (remote ip "localhost:55432") (remote ip "localhost:${port}"))\n(deny file-read* file-write* (subpath "/Users/vladmuklanovich/Documents/Brain") (subpath "${root}/var/providers"))\n`);
 const env={...process.env,NODE_ENV:'development',RESEARCH_TEST_ISOLATED:'1',DATABASE_URL:scoped.href,MARKET_FIXTURE_SCHEMA:schema,MARKET_FIXTURE_PORT:String(port),MARKET_FIXTURE_TRACE:path.join(work,'database-trace.jsonl'),NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-database.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fonts,AUTO_DATA_REFRESH_ENABLED:'1',FX_TRACKER_REFRESH_ENABLED:'1',FX_TRACKER_LOCAL_MODE:'1',FX_TRACKER_REFRESH_TOKEN:'fixture-token-cannot-authorize',OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:hash,TWELVEDATA_API_KEY:'fixture-key-no-market',OPENAI_API_KEY:'fixture-key-no-model',TWELVEDATA_STATE_DIR:path.join(work,'blocked-provider-state')};
 await start(env);
 for(const route of ['/api/fx-tracker/refresh','/api/news/refresh','/api/calendar/refresh']){assert.equal((await request(route,{method:'POST'})).status,403);assert.equal((await request(route,{method:'POST',headers:{authorization:'Bearer fixture-token-cannot-authorize'}})).status,403);}
 const t=performance.now(),first=await request('/api/fx-tracker?view=daily');assert.equal(first.status,200);const text=await first.text();assert(!text.includes('DO_NOT_PUBLISH'));assert(!text.includes('932.17'));const readMs=Math.round(performance.now()-t);
 const html=await(await request('/daily')).text();assert(!html.includes('Refresh Data →'));assert(!html.includes('DO_NOT_PUBLISH'));assert(html.includes('Last complete refresh'));assert(html.includes('Saved analysis'));assert.equal(await count(),0);
 await wait(1500);assert.equal(await count(),0,'Opening and time must never create a job');
 const login=await request('/api/owner/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password})});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
 const ownerHtml=await(await request('/daily',{auth:true})).text();assert.match(ownerHtml,/<button[^>]*>Refresh<\/button>/);
 assert.equal((await request('/api/fx-tracker/refresh',{method:'POST',auth:true,foreign:true})).status,403);
 assert.equal((await request('/api/fx-tracker/refresh?scope=analysis',{method:'POST',auth:true})).status,400);
 const beforePreflight=(await(await request('/api/fx-tracker/refresh')).json()).update;
 const denied=await request('/api/fx-tracker/refresh',{method:'POST',auth:true});assert.equal(denied.status,409);const deniedBody=await denied.json();assert.match(deniedBody.message,/TD/);assert(!deniedBody.message.includes('NZD'),'Stale policy inputs must not become a launch-permission failure');assert.equal(await count(),0);
 assert.deepEqual((await(await request('/api/fx-tracker/refresh')).json()).update,beforePreflight,'Rejected preflight must not become a data attempt or change last-success time');
 await arm();
 await db.query("insert into calendar_refresh_state(source_slug,status,next_allowed_at) values('forex-factory','failed',clock_timestamp()+interval '1 hour')");
 const calendarBlocked=await request('/api/fx-tracker/refresh',{method:'POST',auth:true});assert.equal(calendarBlocked.status,409);assert.match((await calendarBlocked.json()).message,/Calendar/);assert.equal(await count(),0);
 await db.query('delete from calendar_refresh_state');
 const budgetRun=randomUUID(),budgetCall=randomUUID();
 await db.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata) values($1,$2,'reserved',250000,'{}')",[budgetRun,budgetCall]);
 const aiBlocked=await request('/api/fx-tracker/refresh',{method:'POST',auth:true});assert.equal(aiBlocked.status,409);assert.match((await aiBlocked.json()).message,/AI.*budget is exhausted/);assert.equal(await count(),0);
 await db.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,actual_microusd,metadata) values($1,$2,'completed',250000,0,'{}')",[budgetRun,budgetCall]);
 const smallBudgetCall=randomUUID();
 await db.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata) values($1,$2,'reserved',200000,'{}')",[budgetRun,smallBudgetCall]);
 const insufficient=await request('/api/fx-tracker/refresh',{method:'POST',auth:true});assert.equal(insufficient.status,409);assert.match((await insufficient.json()).message,/monetary analyst\/verifier minimum/);assert.equal(await count(),0);
 await db.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,actual_microusd,metadata) values($1,$2,'completed',200000,0,'{}')",[budgetRun,smallBudgetCall]);
 // Keep the actual stale BIS reference and native backoff: a permitted Refresh
 // must be allowed to try renewal, not require a separate preparatory refresh.
 assert.equal((await db.query("select failures from macro_dataset_refresh_state where dataset_key='rbnz:b2-daily-ocr'")).rows[0].failures,1);
 const posts=await Promise.all([request('/api/fx-tracker/refresh',{method:'POST',auth:true}),request('/api/fx-tracker/refresh',{method:'POST',auth:true})]);assert(posts.every(r=>r.status===202),JSON.stringify(await Promise.all(posts.map(async r=>({status:r.status,body:await r.clone().json()})))));const jobs=await Promise.all(posts.map(r=>r.json()));assert.equal(jobs[0].job.id,jobs[1].job.id);assert.equal(await count(),1);
 // No further browser/client request is needed while the detached job works.
 assert.equal(await finish(jobs[0].job.id),'succeeded');const success=(await(await request('/api/fx-tracker/refresh')).json()).update;assert(success.lastSuccessfulAt);assert.equal(success.attempt.stages.pairs.status,'rejected');
 await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('daily:test:mode',now(),'fixture','fixture','{\"mode\":\"partial\"}')");
 await arm();const partial=await(await request('/api/fx-tracker/refresh',{method:'POST',auth:true})).json();assert.equal(await finish(partial.job.id),'partial');
 const after=(await(await request('/api/fx-tracker/refresh')).json()).update;assert.equal(after.lastSuccessfulAt,success.lastSuccessfulAt);assert.equal(after.attempt.stages.calendar.reason,'Next week unavailable');assert.deepEqual(after.attempt.stages.pairs.blockedPairs,['eur-usd']);
 const partialHtml=await(await request('/daily',{auth:true})).text();assert(partialHtml.includes('<summary>Details</summary>'));const summary=partialHtml.match(/<p[^>]*data-latest-attempt[^>]*>[\s\S]*?<\/p>/)?.[0].replace(/<[^>]*>/g,'');assert(summary?.includes('Latest attempt')&&summary?.includes('Incomplete attempt'),'Compact summary must describe the newer attempt');assert(!summary?.includes('Next week unavailable'),'Detailed reasons belong in the disclosure');assert(partialHtml.includes('Next week unavailable'));
 const safe=(await db.query("select payload from fx_tracker_cache where key='daily:manual:display'")).rows[0].payload;assert(!JSON.stringify(safe).includes('DO_NOT_PUBLISH'));assert(!JSON.stringify(safe).includes('932.17'));
 const runId=safe.pairResearch['eur-usd'].runId;await db.query("insert into daily_pair_research_withdrawals(run_id,pair_id,reason) values($1,'eur-usd','fixture withdrawal')",[runId]);
 const withdrawn=await(await request('/api/fx-tracker?view=daily')).json();assert.equal(withdrawn.pairResearch['eur-usd'],undefined);assert(withdrawn.pairResearch['gbp-usd']);
 await stopped();await start(env);const reloaded=(await(await request('/api/fx-tracker/refresh')).json()).update;assert.deepEqual(reloaded,after);assert.equal(await count(),2);
 await db.query("update fx_tracker_cache set payload='{\"mode\":\"warning\"}' where key='daily:test:mode'");
 await arm();const warning=await(await request('/api/fx-tracker/refresh',{method:'POST',auth:true})).json();assert.equal(await finish(warning.job.id),'succeeded');
 const warningState=(await(await request('/api/fx-tracker/refresh')).json()).update;assert.equal(warningState.lastSuccessfulAt,warningState.attempt.finishedAt);assert.deepEqual(warningState.attempt.stages.news.warnings,['Fixture item quarantined']);
 const warningHtml=await(await request('/daily',{auth:true})).text();assert(warningHtml.includes('<summary>Details</summary>'));assert(warningHtml.includes('Fixture item quarantined'));assert(!warningHtml.includes('<p role="status">Incomplete attempt'));

 // The real owner endpoint binds an isolated permission before its detached
 // fixture child starts. Even missing monetary and cooling calendar do not
 // re-enable old AI or become technical-pilot launch requirements.
 const controlKey='daily-scenario:refresh-permission',controlPermission={status:'ready',mode:'isolated-scenario-v1',maximumMicrousd:35000,maximumCalls:6,pairs:['eur-usd','usd-jpy','gbp-usd'],version:'daily-scenario-review-v7-code-positions',model:'gpt-6-luna',reasoning:'low'};
 await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'owner','private',$2)",[controlKey,controlPermission]);
 await db.query("insert into calendar_refresh_state(source_slug,status,next_allowed_at) values('forex-factory','failed',clock_timestamp()+interval '1 hour')");
 await arm();const controlPosts=await Promise.all([request('/api/fx-tracker/refresh',{method:'POST',auth:true}),request('/api/fx-tracker/refresh',{method:'POST',auth:true})]);assert(controlPosts.every(r=>r.status===202));const controlJobs=await Promise.all(controlPosts.map(r=>r.json()));assert.equal(controlJobs[0].job.id,controlJobs[1].job.id);
 const boundPermission=(await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload;assert.equal(boundPermission.status,'running');assert.equal(boundPermission.jobId,controlJobs[0].job.id);
 // Only SQL polling below: no browser/request connection keeps the job alive.
 assert.equal(await finish(controlJobs[0].job.id),'succeeded');for(let n=0;n<20;n++){if((await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload.status==='closed')break;await wait(50);}assert.equal((await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload.status,'closed');
 await db.query('delete from calendar_refresh_state');
 const afterControlCount=await count();await request('/daily',{auth:true});await request('/api/fx-tracker/refresh');assert.equal(await count(),afterControlCount,'Read/reopen must not start another control');
 // A real child SIGKILL cannot run its finally. The server must close the
 // job-bound test-only allowance without making any provider request.
 await writeFile(path.join(quotaDir,'credits.json'),JSON.stringify({schemaVersion:1,reservations:[],notBefore:0,accountBudget:{remaining:41,validUntil:Date.now()/1000+120,confirmedAt:Date.now()/1000,manualRefresh:true,jobId:null}}),{mode:0o600});
 await db.query("update fx_tracker_cache set payload='{\"mode\":\"kill\"}' where key='daily:test:mode'");
 await db.query('update fx_tracker_cache set payload=$2 where key=$1',[controlKey,controlPermission]);
 const killed=await(await request('/api/fx-tracker/refresh',{method:'POST',auth:true})).json();
 assert.equal(JSON.parse(await readFile(path.join(quotaDir,'credits.json'),'utf8')).accountBudget.jobId,killed.job.id);
 let workerPid;for(let i=0;i<80;i++){workerPid=(await db.query("select payload->>'pid' pid from fx_tracker_cache where key='fixture:worker-pid'")).rows[0]?.pid;if(workerPid)break;await wait(50);}assert(workerPid);process.kill(Number(workerPid),'SIGKILL');assert.equal(await finish(killed.job.id),'failed');
 let permit;for(let i=0;i<80;i++){permit=JSON.parse(await readFile(path.join(quotaDir,'credits.json'),'utf8'));if(permit.accountBudget===null)break;await wait(50);}assert.equal(permit.accountBudget,null);assert.equal(permit.lastManualClose.unusedCredits,41);for(let n=0;n<20;n++){if((await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload.status==='closed')break;await wait(50);}assert.equal((await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload.status,'closed');
 // Standing approval lives in the same fixture quota store. No re-arming
 // between jobs, no market transport, and no change to the production store.
 const quota=args=>JSON.parse(execFileSync(path.join(root,'.venv/bin/python'),['-B','ingestion/provider_quota.py',...args],{cwd:app,env:{...env,TWELVEDATA_STATE_DIR:quotaDir},encoding:'utf8'}));
 quota(['enable-standing','--daily-limit','800','--job-limit','41','--spent-today','0']);
 assert.equal((await request('/api/fx-tracker/refresh',{method:'POST'})).status,403);
 const closedControl=(await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload;
 const standing=await(await request('/api/fx-tracker/refresh',{method:'POST',auth:true})).json();
 let standingPid;for(let i=0;i<100;i++){standingPid=(await db.query("select payload->>'pid' pid from fx_tracker_cache where key='fixture:worker-pid'")).rows[0]?.pid;if(standingPid&&Number(standingPid)!==Number(workerPid))break;await wait(50);}assert(standingPid&&Number(standingPid)!==Number(workerPid));
 execFileSync(path.join(root,'.venv/bin/python'),['-B','-c',"import sys;sys.path.insert(0,'ingestion');from provider_quota import Quota;Quota().reserve(8)"],{cwd:app,env:{...env,RESEARCH_DAILY_MANUAL:'1',RESEARCH_DAILY_JOB_ID:standing.job.id,TWELVEDATA_STATE_DIR:quotaDir}});
 process.kill(Number(standingPid),'SIGKILL');assert.equal(await finish(standing.job.id),'failed');
 await db.query("update fx_tracker_cache set payload='{\"mode\":\"warning\"}' where key='daily:test:mode'");
 const following=await(await request('/api/fx-tracker/refresh',{method:'POST',auth:true})).json();assert(following.job);assert.equal(await finish(following.job.id),'succeeded');
 quota(['close-manual','--job-id',following.job.id]);assert.deepEqual((await db.query('select payload from fx_tracker_cache where key=$1',[controlKey])).rows[0].payload,closedControl,'Ordinary follow-up must not inherit/modify consumed control permission');
 const orphan=randomUUID();quota(['claim-manual','--job-id',orphan]);await db.query("insert into fx_tracker_refresh_jobs(id,status,phase) values($1,'failed','fixture crashed worker')",[orphan]);
 await stopped();await start(env);
 const recovered=await(await request('/api/fx-tracker/refresh',{method:'POST',auth:true})).json();assert(recovered.job);assert.equal(await finish(recovered.job.id),'succeeded');quota(['close-manual','--job-id',recovered.job.id]);
 const ledger=JSON.parse(await readFile(path.join(quotaDir,'credits.json'),'utf8'));
 assert.equal(ledger.standingManual.dailyLimit,800);assert.equal(ledger.standingManual.jobLimit,41);assert.equal(ledger.standingManual.jobs[standing.job.id].used,8);assert(ledger.standingManual.jobs[orphan].closedAt);assert.equal(ledger.standingManual.activeJob,null);assert.equal(Object.values(ledger.standingManual.days).reduce((a,b)=>a+b,0),8);
 const beforeExhaustion=await count(),lastAttempt=(await(await request('/api/fx-tracker/refresh')).json()).update;
 ledger.standingManual.days[new Date().toISOString().slice(0,10)]=779;await writeFile(path.join(quotaDir,'credits.json'),JSON.stringify(ledger));
 const insufficientTD=await request('/api/fx-tracker/refresh',{method:'POST',auth:true});assert.equal(insufficientTD.status,409);assert.match((await insufficientTD.json()).message,/fewer than 41/);assert.equal(await count(),beforeExhaustion);
 ledger.standingManual.days[new Date().toISOString().slice(0,10)]=800;await writeFile(path.join(quotaDir,'credits.json'),JSON.stringify(ledger));
 const exhaustedTD=await request('/api/fx-tracker/refresh',{method:'POST',auth:true});assert.equal(exhaustedTD.status,409);assert.match((await exhaustedTD.json()).message,/UTC-day allowance exhausted/);assert.deepEqual((await(await request('/api/fx-tracker/refresh')).json()).update,lastAttempt);assert.equal(await count(),beforeExhaustion);
 console.log(JSON.stringify({passed:true,origin,work,schema,readMs,checks:'guest/token/origin denied; no GET/clock jobs; TD/calendar/AI preflight409 creates no job/attempt/grant claim; stale NZD/native backoff still permits one job;  one concurrent job; detached completion; rejection is terminal; partial keeps full success; withdrawals/privacy; restart persistence; complete warning remains visible; SIGKILL revokes unused manual allowance; standing800/41 persists without re-arm after kill/restart; orphan release retains spend; insufficient/exhausted daily TD refuses before job',previewWorker:'test-only stage fixture; production pipeline transport not called',pid:server.pid}));
 keep=process.env.DAILY_TEST_KEEP_PREVIEW==='1';if(keep)server.unref();
}finally{if(!keep)await stopped();await db.end();await base.end();}
