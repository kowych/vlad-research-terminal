// Guarded test55432 + owned Next copy. Real packets are read-only artifacts;
// all DB writes below are synthetic fixtures in a new test-only schema.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import {cp,mkdir,mkdtemp,open,readFile,symlink,writeFile,stat} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
import {occurrence,publication} from './fixtures/daily-scenario.mjs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {nextFxH4Boundary} from '../../lib/market/fx-session-clock.mjs';
const root=process.cwd(),work=await mkdtemp('/tmp/research-scenario-http-'),app=path.join(work,'app'),schema='market_http_'+randomUUID().replaceAll('-','');
const base=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL}),scoped=new URL(process.env.TEST_DATABASE_URL);
scoped.searchParams.set('options','-c search_path='+schema+',public');scoped.search=scoped.search.replaceAll('+','%20');
const db=new pg.Pool({connectionString:scoped.href}),port=Number(process.env.SCENARIO_TEST_PORT??3196),origin='http://127.0.0.1:'+port,checks=[];
assert(Number.isInteger(port)&&port>1024&&![3000,5432,55432].includes(port));
const privateDirectory='/tmp/research-scenario-private',password='Scenario isolated preview only';
let server,keep=false,cookie='';
async function request(route,{auth=true,...options}={}){return fetch(origin+route,{...options,headers:{origin,...(auth&&cookie?{cookie}:{}),...options.headers}});}
async function counts(){return (await db.query('select (select count(*) from market_input_revisions)::int inputs,(select count(*) from market_interval_bar_revisions)::int bars,(select count(*) from fx_tracker_refresh_jobs)::int jobs,(select count(*) from instrument_context_versions)::int contexts,(select count(*) from news_context_versions)::int news')).rows[0];}
try{
 await base.query('create schema '+schema);
 for(const {tablename} of (await base.query("select tablename from pg_tables where schemaname='public'")).rows){assert.match(tablename,/^[a-z_][a-z0-9_]*$/);await db.query(`create table ${tablename} (like public.${tablename} including all)`);}
 for(const table of ['market_instruments','market_instrument_aliases','market_price_series'])await db.query(`insert into ${table} select * from public.${table}`);
 const asOf=new Date().toISOString(),generated=new Date(Date.now()-1000).toISOString();
 for(const [pair,offset] of [['eur-usd',0],['usd-jpy',50],['gbp-usd',10]]){
  const id=randomUUID(),series=pair+'.twelvedata.poi.h4.v1';
  await db.query("insert into market_input_revisions(id,cache_key,fingerprint,generated_at,source_imported_at,available_at,provider,transport,payload,series_slug) values($1::uuid,$2,$1::text,$3,$3,$3,'Fixture','offline','{}',$4)",[id,'poi:'+pair+':H4',generated,series]);
  let start=nextFxH4Boundary(Date.parse('2026-03-01T00:00Z')),n=0;const values=[];
  while(start+14400000<=Date.parse(generated)){const x=100+offset+Math.sin(n/8)*4+n/300;values.push({input:id,series,start:new Date(start).toISOString(),end:new Date(start+14400000).toISOString(),open:x,high:x+1,low:x-1,close:x+.2});start=nextFxH4Boundary(start);n++;}
  await db.query(`insert into market_interval_bar_revisions(input_revision_id,series_slug,bar_start,bar_end,open,high,low,close,value_hash) select x.input::uuid,x.series,x.start::timestamptz,x.end::timestamptz,x.open,x.high,x.low,x.close,md5(x.start) from jsonb_to_recordset($1::jsonb) x(input text,series text,start text,"end" text,open float8,high float8,low float8,close float8)`,[JSON.stringify(values)]);
 }
 const newsFixture=publication([occurrence('fixture-usd','USD',asOf),occurrence('fixture-jpy','JPY',asOf)],asOf);
 await db.query('insert into news_context_versions(fingerprint,rule_version,as_of,published_at,payload) values($1,$2,$3,$3,$4)',[randomUUID(),'fixture',asOf,newsFixture.payload]);
 const {collectScenarioPackets}=await import(moduleUrl(new URL('../../lib/research/daily-scenario-source.server.ts',import.meta.url)));
 const fixtureClient=await db.connect();let collected,newsReads=0;const before=await counts();
 try{await fixtureClient.query('begin isolation level repeatable read read only');collected=await collectScenarioPackets({query:(sql,values)=>{if(sql.includes('from news_context_versions'))newsReads++;if(values?.includes('euro-area'))throw Error('Fixture EUR macro unavailable');return fixtureClient.query(sql,values);}},asOf);await fixtureClient.query('rollback');}finally{fixtureClient.release();}
 assert.deepEqual(await counts(),before);assert.equal(collected.packets.length,3);assert(collected.packets.every(p=>p.timeframes.H4.ohlc.length===120&&p.timeframes.D1.ohlc.length===120));assert(collected.packets.every(p=>p.status==='technical-ready'));assert.deepEqual(collected.packets.map(p=>p.news.items.length),[1,2,1]);assert.equal(newsReads,1);assert(collected.packets.every(p=>p.calendar.riskKnown===false));assert(collected.packets[0].limitations.some(s=>s.includes('Fixture EUR macro unavailable')));assert(!collected.packets[1].limitations.some(s=>s.includes('EUR')));
 checks.push('real archive SQL → new detector B/B → three independently scoped packets; one shared saved WorldContext → currency-specific news/relevance; optional EUR read failure is isolated from USD/JPY; missing calendar/monetary does not block technical; no writes in repeatable-read READ ONLY transaction');
 if(process.env.SCENARIO_SAVED_PREVIEW==='1')for(const packet of collected.packets)await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Test fixture','owner-only',$2)",['daily-scenario:packet:current:'+packet.pair,packet]);
 const preview=JSON.parse(await readFile(path.join(privateDirectory,'eur-usd.json'),'utf8'));assert.equal(preview.pair,'eur-usd');
 const display=JSON.parse(await readFile(path.join(privateDirectory,'display.json'),'utf8'));
 await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('daily:manual:display',clock_timestamp(),'Test preview','offline',$1)",[display]);
 // Optional read-only capture of a real control; copied only into this guarded
 // test schema. Never overwrite working packets or private historical preview.
 if(process.env.SCENARIO_RETAINED_CONTROL){
  const file=process.env.SCENARIO_RETAINED_CONTROL;assert.match(file,/^\/tmp\/research-scenario-card-fix\/saved\.json$/);
  const retained=JSON.parse(await readFile(file,'utf8'));
  for(const row of retained.cache.filter(r=>r.key.startsWith('daily-scenario:packet:current:')||r.key.startsWith('daily-scenario:pilot:current:')||r.key.startsWith('daily-scenario:reevaluation:')||['daily:manual:display','daily:manual:state'].includes(r.key)))await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Retained control test','owner-only',$2) on conflict(key) do update set payload=excluded.payload",[row.key,row.payload]);
  checks.push('exact retained three-pair control, original responses/rejections and monetary inputs-changed copied only into isolated test JSONB');
 }
 for(const entry of ['instrumentation.ts','app','components','lib','scripts','data','content','public','public-site','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts'])await cp(path.join(root,entry),path.join(app,entry),{recursive:true,filter:source=>!source.includes('/public-site/.next')&&!source.includes('/public-site/out')&&!source.includes('/public-site/node_modules')});
 await mkdir(path.join(app,'docs'),{recursive:true});await cp(path.join(root,'docs/prompts'),path.join(app,'docs/prompts'),{recursive:true});
 await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));
 const salt=randomBytes(16),ownerHash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
 const fontMock=path.join(work,'fonts.cjs');await writeFile(fontMock,"module.exports=new Proxy({}, {get:()=> '@font-face {font-family:fixture;src:url(https://fixture.invalid/font.woff2)}'});\n");
 const trace=path.join(work,'server-database.jsonl'),env={...process.env,NODE_ENV:'development',DATABASE_URL:scoped.href,MARKET_FIXTURE_SCHEMA:schema,MARKET_FIXTURE_PORT:String(port),MARKET_FIXTURE_TRACE:trace,NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-database.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontMock,
  DAILY_SCENARIO_PREVIEW_DIR:process.env.SCENARIO_SAVED_PREVIEW==='1'?'':privateDirectory,AUTO_DATA_REFRESH_ENABLED:'0',FX_TRACKER_REFRESH_ENABLED:'0',POSITIONS_WRITES_ENABLED:'0',OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:ownerHash,TWELVEDATA_API_KEY:'',OPENAI_API_KEY:'',RESEARCH_PUBLIC_DEPLOY:'0',TWELVEDATA_STATE_DIR:path.join(work,'blocked-provider-state')};
 const log=await open(path.join(work,'server.log'),'a',0o600);server=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:app,env,detached:true,stdio:['ignore',log.fd,log.fd]});await log.close();
 let ready=false;for(let i=0;i<120;i++){assert.equal(server.exitCode,null,'Owned preview exited: '+work);try{if((await request('/api/daily-scenario/eur-usd',{auth:false})).status===403){ready=true;break;}}catch{}await wait(500);}assert(ready,'Owned startup timeout');
 for(const pair of ['eur-usd','usd-jpy','gbp-usd'])assert.equal((await request('/api/daily-scenario/'+pair,{auth:false})).status,403);
 const guest=await(await request('/daily',{auth:false})).text();assert(!guest.includes('data-scenario-preview='));assert(!guest.includes(preview.version));
 const login=await request('/api/owner/login',{auth:false,method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password})});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
 const dbBefore=await counts(),mtime=(await stat(path.join(privateDirectory,'eur-usd.json'))).mtimeMs;
 for(const pair of (process.env.SCENARIO_SAVED_PREVIEW==='1'?['eur-usd','usd-jpy','gbp-usd']:['eur-usd','usd-jpy'])){const response=await request('/api/daily-scenario/'+pair);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');const p=await response.json();assert.equal(p.pair,pair);assert(p.size.bytes>0);if(process.env.SCENARIO_RETAINED_CONTROL){assert.equal(p.pilot.attempt.status,pair==='eur-usd'?'rejected':'verified-scenario');if(pair==='eur-usd')assert(p.reevaluation.results[0].readyForVerifier);else{assert.equal(p.pilot.accepted.verdict.decision,'accept');assert.equal(p.displayInput.facts.find(f=>f.id==='coverage:monetary').data.review,'inputs-changed');}}}
 assert.equal((await request('/api/daily-scenario/not-a-pair')).status,404);
 const owner=await(await request('/daily')).text();assert(owner.includes('ownerScenarioPairs'));assert(owner.includes('gbp-usd'));assert(!owner.includes('"open":true'));
 await request('/daily');await request('/api/daily-scenario/eur-usd');assert.deepEqual(await counts(),dbBefore);assert.equal((await stat(path.join(privateDirectory,'eur-usd.json'))).mtimeMs,mtime);
 for(const scope of ['','?scope=all'])assert.equal((await request('/api/fx-tracker/refresh'+scope,{auth:false,method:'POST'})).status,403);
 const identities=(await readFile(trace,'utf8')).trim().split('\n').map(JSON.parse);assert(identities.length);assert(identities.every(i=>i.database==='research_test'&&i.role==='research_test_runner'&&i.schema===schema&&i.instance===process.env.TEST_INSTANCE_ID));
 checks.push('guest 403 even on localhost; owner session required; pair allowlist; private no-store; closed cards lazy; repeated page/packet reads create no jobs, source revisions, news/context or artifact updates; external sockets/DNS independently denied');
 await writeFile(path.join(work,'browser-session.json'),JSON.stringify({origin,cookie,password}),{mode:0o600});
 if(process.argv.includes('--serve'))await writeFile(process.env.SCENARIO_PREVIEW_INFO??'/tmp/research-scenario-private/preview-location.json',JSON.stringify({origin,work,schema,pid:server.pid}),{mode:0o600});
 console.log(JSON.stringify({origin,work,schema,checks,fixtureStatuses:collected.packets.map(p=>({pair:p.pair,status:p.status})),retained:process.argv.includes('--serve')}));
 keep=process.argv.includes('--serve');if(keep)server.unref();
}finally{if(server&&!keep&&server.exitCode===null){server.kill('SIGTERM');await Promise.race([once(server,'exit'),wait(5000)]);if(server.exitCode===null)server.kill('SIGKILL');}await db.end();await base.end();}
