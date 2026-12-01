// Owned local HTTP acceptance: never trust an arbitrary preview's database.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {cp,mkdtemp,open,readFile,symlink,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
if(process.env.MARKET_TEST_ORIGIN)throw Error('An arbitrary preview origin is refused; this test owns its isolated server.');
const root=process.cwd(),work=await mkdtemp(path.join(tmpdir(),'research-http-isolated-'));
const app=path.join(work,'app'),schema='market_http_'+randomUUID().replaceAll('-','');
const base=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});
const scoped=new URL(process.env.TEST_DATABASE_URL);scoped.searchParams.set('options','-c search_path='+schema+',public');scoped.search=scoped.search.replaceAll('+','%20');
const db=new pg.Pool({connectionString:scoped.href});
const serverPort=await new Promise((resolve,reject)=>{const p=net.createServer();p.once('error',reject);p.listen(3117,'127.0.0.1',()=>{p.close(()=>resolve(3117));});});
const origin='http://127.0.0.1:'+serverPort,checks=[];
let server;
async function read(route){const response=await fetch(origin+route);assert.equal(response.status,200,route);return response.json();}
try{
 await base.query('create schema '+schema);
 const tables=(await base.query("select tablename from pg_tables where schemaname='public' order by tablename")).rows;
 for(const {tablename} of tables){assert.match(tablename,/^[a-z_][a-z0-9_]*$/);await db.query(`create table ${tablename} (like public.${tablename} including all)`);}
 for(const table of ['market_instruments','market_instrument_aliases','market_price_series'])await db.query(`insert into ${table} select * from public.${table}`);
 await db.query(await readFile('database/migrations/037_instrument_context.sql','utf8'));
 const fixture=JSON.parse(await readFile('tests/fx-tracker/fixtures/input.json','utf8'));
 const {sourceRecords}=await import(moduleUrl(new URL('../../lib/fx-tracker/core.ts',import.meta.url)));
 const records=sourceRecords('LEVELS_DATA',{generated_epoch:Date.now()/1000-1,pairs:fixture.pairs},'vault-json');
 for(const r of records)await db.query('insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,$2,$3,$4,$5)',[r.key,r.generatedAt,r.provider,r.transport,r.payload]);
 const fixtureRevisionIds=new Set((await db.query('select id::text from market_input_revisions')).rows.map(r=>r.id));assert.equal(fixtureRevisionIds.size,records.length);
 for(const entry of ['instrumentation.ts','app','components','lib','public-site/media-allowlist.json','scripts','data','content','public','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts'])await cp(path.join(root,entry),path.join(app,entry),{recursive:true});
 await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));
 const aiPath=path.join(app,'data/fundamental-ai-config.json'),ai=JSON.parse(await readFile(aiPath,'utf8'));await writeFile(aiPath,JSON.stringify({...ai,enabled:false,dailyUsd:0,runUsd:0}));
 const fontMock=path.join(work,'fonts.cjs');await writeFile(fontMock,"module.exports=new Proxy({}, {get:()=> '@font-face { font-family: fixture; src: url(https://fixture.invalid/font.woff2); }'});\n");
 const trace=path.join(work,'server-database.jsonl');
 const env={...process.env,NODE_ENV:'development',DATABASE_URL:scoped.href,MARKET_FIXTURE_SCHEMA:schema,MARKET_FIXTURE_PORT:String(serverPort),MARKET_FIXTURE_TRACE:trace,
  NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-database.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontMock,
  AUTO_DATA_REFRESH_ENABLED:'0',FX_TRACKER_REFRESH_ENABLED:'0',POSITIONS_WRITES_ENABLED:'0',OWNER_PASSWORD_HASH:'',TWELVEDATA_API_KEY:'',TWELVEDATA_STATE_DIR:path.join(work,'blocked-provider-state')};
 const log=await open(path.join(work,'server.log'),'a',0o600);
 server=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(serverPort)],{cwd:app,env,stdio:['ignore',log.fd,log.fd]});await log.close();
 let ready=false;for(let i=0;i<120;i++){assert.equal(server.exitCode,null,'Owned preview exited; inspect retained log');try{await read('/api/market/prices');ready=true;break;}catch{}await wait(500);}
 assert(ready,'Owned preview startup timed out; retained '+work);
 const identities=(await readFile(trace,'utf8')).trim().split('\n').map(JSON.parse);
 assert(identities.length>0);assert(identities.every(i=>i.database==='research_test'&&i.role==='research_test_runner'&&i.schema===schema&&i.port===5432&&i.instance===process.env.TEST_INSTANCE_ID));
 checks.push('owned HTTP server verifies protected instance, constrained role and exact fixture search path');
 const daily=await read('/api/fx-tracker');assert(daily.assessment.cards.length>=17);assert(daily.assessment.cards.some(c=>c.instrumentId==='eur-usd'));
 const count=async()=> (await db.query('select count(*)::int n from instrument_context_versions')).rows[0].n;
 const before=await count();assert(before>0,'Daily context write must land in fixture schema');
 const responses=await Promise.all(Array.from({length:4},()=>fetch(origin+'/api/market/prices')));
 for(const response of responses){assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');const quotes=await response.json();
  assert.equal('assessment' in quotes,false);assert.equal('calendar' in quotes,false);
  for(const card of daily.assessment.cards){const p=quotes.prices[card.instrumentId];assert.equal(p.price,card.latest.c);assert.equal(p.date,card.latest.date);assert.equal('bars' in p,false);assert(p.inputRevisionIds.length>0);assert(p.inputRevisionIds.every(id=>fixtureRevisionIds.has(id)),'Quote references must come from this fixture schema');}
 }
 checks.push('17 fixture markets plus synthetic DXY: exact Daily/archive price, timestamp and revision parity; four concurrent compact no-store responses');
 assert.equal((await fetch(origin+'/positions')).status,200);
 const macro=await read('/api/macro/gb');assert(macro.series.some(s=>s.slug==='fx-usd'));
 assert.equal(await count(),before,'Quote/Positions/Macro reads must not create context versions');
 checks.push('Positions HTML and GB Macro consume fixture archive without new context versions');
 for(const scope of ['', 'prices', 'h1', 'poi', 'all', 'daily', 'analysis'])assert.equal((await fetch(origin+'/api/fx-tracker/refresh'+(scope?'?scope='+scope:''),{method:'POST',headers:{origin}})).status,403);
 assert.equal((await db.query('select count(*)::int n from fx_tracker_refresh_jobs')).rows[0].n,0);
 checks.push('no refresh jobs; collectors and credentials disabled, external network independently denied');
 const summary={scope:'offline HTTP fixtures; not live-provider acceptance',origin,serverPid:server.pid,target:{host:'127.0.0.1',port:55432,database:'research_test',role:'research_test_runner',schema},checks,retained:work};
 await writeFile(path.join(work,'result.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
}finally{
 if(server&&server.exitCode===null){server.kill('SIGTERM');await Promise.race([once(server,'exit'),wait(5000)]);if(server.exitCode===null)server.kill('SIGKILL');}
 await db.end();await base.end();
}
