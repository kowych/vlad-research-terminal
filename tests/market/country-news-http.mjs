// Owned Next preview + isolated SQL fixtures. No working env, provider or AI.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import {cp,mkdtemp,open,readFile,writeFile,symlink} from 'node:fs/promises';
import {spawn} from 'node:child_process';import {once} from 'node:events';
import {tmpdir} from 'node:os';import path from 'node:path';import net from 'node:net';
import {setTimeout as wait} from 'node:timers/promises';import pg from 'pg';
const root=process.cwd(),work=await mkdtemp(path.join(tmpdir(),'research-country-news-')),app=path.join(work,'app'),schema='market_http_'+randomUUID().replaceAll('-','');
const port=Number(process.env.COUNTRY_NEWS_TEST_PORT??3165),origin='http://127.0.0.1:'+port;
assert(port>1024&&![3000,5432,55432,3134,3147].includes(port));
const probe=net.createServer();await new Promise((ok,no)=>{probe.once('error',no);probe.listen(port,'127.0.0.1',ok);});await new Promise(ok=>probe.close(ok));
const base=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL}),url=new URL(process.env.TEST_DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');const db=new pg.Pool({connectionString:url.href});
const password='Country isolated fixture only',salt=randomBytes(16),hash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
const day=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10);
const occurrence=(title,days)=>({id:randomUUID(),revisionId:randomUUID(),knownAt:new Date().toISOString(),previousRevisionId:null,title,summary:'Saved official reporting for this isolated preview.',actionType:'policy',phase:'decision',date:{precision:'date',day:day(days),basis:'fixture'},reportedAt:day(days)+'T08:00:00Z',channel:'context',state:'reported',caseSlugs:[],countries:['FR','DE'],roles:[],claims:[],evidence:[],legacyThreadIds:[],reviewed:true});
const context=occurrence('Fixture · European policy update',1),trading=occurrence('Fixture · Earlier monetary decision',12);trading.legacyThreadIds=[randomUUID()];
const payload={rules:'shared-news-evidence-v6',events:[{id:trading.legacyThreadIds[0],title:trading.title,relevance:'MARKET_MOVING',verification:'OFFICIAL',countryIso2:['FR'],countryScopes:{FR:'direct'},indicators:['policy-rate'],instrumentIds:['eur-usd'],editorial:{disposition:'essential',phase:'decision',channel:'monetary-policy',reviewId:randomUUID(),brief:'A retained policy decision changes the policy scenario.',policyAreas:['EA']}}],health:[{name:'Fixture ECB',feedName:'Fixture ECB · Press',countries:['FR','DE'],status:'CURRENT',checkedAt:new Date().toISOString(),cadenceSeconds:900}],truncated:false,limitations:[],developments:{schemaVersion:1,cases:[],occurrences:[context,trading],windowDays:45,truncated:false}};
let server,keep=false;const flag=path.join(work,'api-mode');
const request=(route,options={})=>fetch(origin+route,{...options,headers:{origin,...options.headers}});
const counts=async()=>(await db.query("select (select count(*) from fx_tracker_refresh_jobs) jobs,(select count(*) from news_refresh_state where status in ('queued','running')) news,(select count(*) from fundamental_ai_budget_events) ai,(select count(*) from macro_refresh_runs) macro")).rows[0];
const publish=async body=>db.query("insert into news_context_versions(fingerprint,rule_version,as_of,payload) values($1,'shared-news-evidence-v6',clock_timestamp(),$2)",[randomUUID().replaceAll('-','').repeat(2),body]);
try{
 await base.query('create schema '+schema);for(const {tablename}of(await base.query("select tablename from pg_tables where schemaname='public'")).rows){assert.match(tablename,/^[a-z_][a-z0-9_]*$/);await db.query(`create table ${tablename} (like public.${tablename} including all)`);}
 await db.query("insert into countries(iso2,iso3,name) values('FR','FRA','Fixture France'),('DE','DEU','Fixture Germany')");await publish(payload);
 await cp(root,app,{recursive:true,filter:src=>{const rel=path.relative(root,src);return !rel.split(path.sep).some(p=>p.startsWith('.env'))&&!['.git','node_modules','.next','var','backups','reports','datasets','docs'].some(x=>rel===x||rel.startsWith(x+'/'))&&!rel.endsWith('.tsbuildinfo');}});await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));
 const route=path.join(app,'app/api/news/countries/[country]/route.ts'),original=await readFile(route,'utf8');await writeFile(route,"import {readFile} from 'node:fs/promises';\n"+original.replace(' try {',` try { if(await readFile(${JSON.stringify(flag)},'utf8')==='error')return Response.json({message:'Fixture read unavailable'},{status:503});`));await writeFile(flag,'ready');
 const fonts=path.join(work,'fonts.cjs');await writeFile(fonts,"module.exports=new Proxy({}, {get:()=> '@font-face { font-family: fixture; src: url(https://fixture.invalid/font.woff2); }'});\n");
 const profile=path.join(work,'preview.sb');await writeFile(profile,`(version 1)\n(allow default)\n(deny network-outbound)\n(allow network-outbound (remote ip "localhost:55432") (remote ip "localhost:${port}"))\n(deny file-read* file-write* (subpath "/Users/vladmuklanovich/Documents/Brain") (subpath "${root}/var/providers"))\n`);
 const ai=JSON.parse(await readFile(path.join(app,'data/fundamental-ai-config.json'),'utf8'));await writeFile(path.join(app,'data/fundamental-ai-config.json'),JSON.stringify({...ai,enabled:false,dailyUsd:0,runUsd:0}));
 const log=await open(path.join(work,'server.log'),'a',0o600);server=spawn('/usr/bin/sandbox-exec',['-f',profile,process.execPath,path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:app,detached:true,stdio:['ignore',log.fd,log.fd],env:{...process.env,NODE_ENV:'development',RESEARCH_TEST_ISOLATED:'1',DATABASE_URL:url.href,MARKET_FIXTURE_SCHEMA:schema,MARKET_FIXTURE_PORT:String(port),MARKET_FIXTURE_TRACE:path.join(work,'database-trace.jsonl'),NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-database.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fonts,NEWS_CONTEXT_PIN:'',OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:hash,FX_TRACKER_REFRESH_ENABLED:'1',FX_TRACKER_LOCAL_MODE:'1',TWELVEDATA_API_KEY:'',OPENAI_API_KEY:'',TWELVEDATA_STATE_DIR:path.join(work,'blocked-provider-state')}});await log.close();
 for(let n=0;n<120;n++){assert.equal(server.exitCode,null,'Preview exited: '+work);try{if((await request('/api/news/countries/fr')).ok)break;}catch{}await wait(500);}
 const before=await counts(),section=html=>html.slice(html.search(/aria-label="(?:Country news|Новости страны)"/));
 const html=section(await(await request('/macro/fr')).text());assert(html.includes('Fixture · European policy update'));assert(!html.includes('Refresh news'));assert(!html.includes('Update in Daily'));assert(html.includes('Sources checked'));
 const api=await(await request('/api/news/countries/fr')).json();assert.equal(api.occurrences.length,2);assert.equal(api.sources.length,1);
 for(const headers of [{},{authorization:'Bearer localhost-cannot-authorize'}])assert.equal((await request('/api/news/refresh',{method:'POST',headers})).status,403);
 const login=await request('/api/owner/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 assert(section(await(await request('/macro/fr',{headers:{cookie}})).text()).includes('Update in Daily'));
 const macroGuest=await(await request('/macro')).text(),macroOwner=await(await request('/macro',{headers:{cookie}})).text();
 assert(!macroGuest.includes('Update in Daily'));assert(!macroGuest.includes('Refresh news'));
 assert(macroOwner.includes('Update in Daily'));assert.match(macroOwner,/href="\/daily"[^>]*>Update in Daily/);assert(!macroOwner.includes('Refresh news'));
 const disabled=await(await request('/api/news/refresh')).json();assert.equal(disabled.enabled,false);assert.equal(disabled.refreshPath,'/daily');
 const ownerPost=await request('/api/news/refresh',{method:'POST',headers:{cookie}});assert.equal(ownerPost.status,410);assert.equal((await ownerPost.json()).refreshPath,'/daily');
 assert.equal((await request('/daily',{headers:{cookie}})).status,200,'Daily target opens without starting a refresh');
 const ru=section(await(await request('/macro/fr',{headers:{cookie:'muklanovich-language=ru'}})).text());assert(ru.includes('Источники проверены'));assert(ru.includes('Мировой контекст'));
 await publish({...payload,events:[],developments:{...payload.developments,occurrences:[]}});const empty=section(await(await request('/macro/fr')).text());assert(empty.includes('No saved news for this country yet.'));assert(!empty.includes('Missing reports do not establish'));
 await publish(payload);await writeFile(flag,'error');assert.equal((await request('/api/news/countries/fr')).status,503);assert(section(await(await request('/macro/fr')).text()).includes('Fixture · European policy update'));await writeFile(flag,'ready');assert.equal((await request('/api/news/countries/fr')).status,200);
 assert.deepEqual(await counts(),before,'Country reads and denied posts must not start jobs/AI/collectors');
 console.log(JSON.stringify({passed:true,origin,work,schema,pid:server.pid,checks:'populated/empty/error; RU/EN; owner-only country/Macro Daily links; Daily target GET; legacy owner POST410 and guest/token403; no jobs/providers/AI'}));keep=process.env.COUNTRY_NEWS_KEEP_PREVIEW==='1';if(keep)server.unref();
}finally{if(server&&!keep&&server.exitCode===null){process.kill(-server.pid,'SIGTERM');await Promise.race([once(server,'exit'),wait(5000)]);}await db.end();await base.end();}
