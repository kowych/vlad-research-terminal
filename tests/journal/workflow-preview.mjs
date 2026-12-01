// Owned isolated HTTP/UI fixture. No operational env or data is read.
import '../_support/database-test.mjs';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {cp,mkdir,symlink,writeFile,open,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createServer} from 'node:net';
async function freePort(){const socket=createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));return port;}
import path from 'node:path';import {spawn} from 'node:child_process';
import {randomUUID,randomBytes,scryptSync} from 'node:crypto';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const source=process.env.R4_PREVIEW_SOURCE;
const root=process.cwd(),work=process.env.ENTRY_PREVIEW_WORK??'/tmp/research-journal-entry-20261104',app=path.join(work,'app'),port=process.env.ENTRY_PREVIEW_PORT?Number(process.env.ENTRY_PREVIEW_PORT):await freePort(),origin='http://127.0.0.1:'+port,password='Journal workflow isolated fixture';
if(!Number.isInteger(port)||port<1025||[3000,5432,55432].includes(port))throw Error('Unsafe test port');
if(!work.startsWith('/tmp/research-journal-entry-')||existsSync(path.join(work,'preview.json')))throw Error('Existing preview is retained. Use a new ENTRY_PREVIEW_WORK under /tmp/research-journal-entry- and a free port.');
const db=await createCurrentTestDatabase();
const {createIdea,addEntry,standardPattern,addFollowUp,completeObservation,saveReview}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
const {createHash}=await import('node:crypto');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const fixtures=[],contextId=randomUUID();
await db.pool.query("insert into instrument_context_versions(id,fingerprint,horizon,rule_version,as_of,published_at,manifest,payload) values($1,$2,'fixture','fixture','2026-11-01T07:00:00Z','2026-11-01T07:00:00Z','{}','{}')",[contextId,randomUUID()]);
for(const title of ['SL example','TP example','Partial example','Correction example']){
 const id=randomUUID();let idea=createIdea({id,originMonth:'2026-11',title,thought:'Synthetic entry-management observation. '+('A long original paragraph preserved through updates. '.repeat(18)),direction:'LONG',at:'2026-11-01T08:00:00Z',entryConditions:'Independent entry decision',invalidation:'Changed context',invalidationLevel:1.05,images:[],sourceLanguage:'en',isPublic:true},id);
 const ids=[];
 for(let n=0;n<(title==='SL example'?2:1);n++){
  const eid=randomUUID();ids.push(eid);idea=addEntry(idea,{at:n?'2026-11-01T10:00:00Z':'2026-11-01T09:00:37.123Z',sourceLanguage:'en',accountId:'personal',risk:{unit:'USD',value:25},pattern:standardPattern('Flag'),price:1.08,initialStop:1.07,initialTargets:[1.09],images:[]},'unavailable',eid);
  const e=idea.entries.at(-1);e.daily={state:'available',signal:'Long',explanation:'Synthetic retained context',asOf:'2026-11-01T07:00:00Z',publishedAt:'2026-11-01T07:00:00Z',sourceId:contextId,capturedAt:'2026-11-01T11:00:00Z',reason:null};
 }
 const image=randomUUID();idea.entries[0].images=[{id:image,name:'Synthetic screenshot.png',url:'/api/journal/files/'+image,publication:{approved:true,sha256:createHash('sha256').update(png).digest('hex')}}];
 await db.pool.query("insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,updated_at) values($1,$2,'eur-usd','EUR/USD',$3,'waiting',clock_timestamp())",[id,'journal-'+id,{kind:'journal-idea-v1',idea}]);
 const {rows:[month]}=await db.pool.query("insert into journal_months(instrument_slug,month) values('eur-usd','2026-11-01') on conflict(owner_key,instrument_slug,month) do update set instrument_slug=excluded.instrument_slug returning id");await db.pool.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2)',[month.id,id]);
 await db.pool.query("insert into position_revisions(dashboard_id,version,content,status,action) values($1,1,$2,'waiting','journal:create')",[id,{kind:'journal-idea-v1',idea}]);
 await db.pool.query("insert into position_attachments(id,dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,'fixture.png','image/png',$3,$4)",[image,id,createHash('sha256').update(png).digest('hex'),png]);
 await db.pool.query("insert into journal_image_links(dashboard_id,attachment_id,target_kind,target_id) values($1,$2,'entry',$3)",[id,image,ids[0]]);
 for(const e of idea.entries)await db.pool.query('insert into journal_entry_contexts(dashboard_id,entry_id,context_id,payload) values($1,$2,$3,$4)',[id,e.id,contextId,e.daily]);
 fixtures.push({id,title,entries:ids,image});
}
const eurId=randomUUID(),imageId=randomUUID();
let eur=createIdea({originMonth:'2026-11',title:'EUR/JPY — chronology fixture',thought:'Original observation. Await confirmation before deciding on an entry.',marketIntent:'Upward after confirmation.',marketProgress:'Not yet; waiting for structure.',direction:'LONG',at:'2026-11-01T08:00:00Z',entryConditions:'Confirm the reaction before considering an entry. '+('Keep the original plan readable. '.repeat(4)),invalidation:'Changed context; wait for the next observation.',invalidationLevel:1.05,images:[{id:imageId,name:'Original.png',url:'/api/journal/files/'+imageId,publication:{approved:true,sha256:createHash('sha256').update(png).digest('hex')}}],sourceLanguage:'en',isPublic:true},eurId);
eur.translation={sourceRevision:1,targetLanguage:'ru',fields:{title:'Тестовая идея EUR/JPY',thought:'Исходная мысль: дождаться подтверждения.',marketIntent:'Вверх после подтверждения.',marketProgress:'Пока нет; жду структуру.'}};
const snapshots=[{idea:structuredClone(eur),action:'journal:create'}];
for(const day of ['04','06']){eur=addFollowUp(eur,{at:'2026-11-'+day+'T08:00:00Z',note:'Update '+day+' November: continue observing.',change:{kind:'note'},entryId:null,sourceLanguage:'en',images:[]},randomUUID());snapshots.push({idea:structuredClone(eur),action:'journal:followup'});}
eur=completeObservation(eur,randomUUID(),'2026-11-08T08:00:00Z');snapshots.push({idea:structuredClone(eur),action:'journal:observation-complete'});
eur=saveReview(eur,{completionId:eur.observation.completionId,expected:'A continuation after confirmation.',happened:'Observation ended without an entry.',next:'Wait for a clearer setup.',sourceLanguage:'en'},'2026-11-08T08:01:00Z');snapshots.push({idea:structuredClone(eur),action:'journal:review-save'});
await db.pool.query("insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,version) values($1,$2,'eur-jpy','EUR/JPY',$3,'waiting',$4)",[eurId,'journal-'+eurId,{kind:'journal-idea-v1',idea:eur},snapshots.length]);
const {rows:[eurMonth]}=await db.pool.query("insert into journal_months(instrument_slug,month) values('eur-jpy','2026-11-01') returning id");await db.pool.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2)',[eurMonth.id,eurId]);
for(const [n,snapshot] of snapshots.entries())await db.pool.query("insert into position_revisions(dashboard_id,version,content,status,action) values($1,$2,$3,'waiting',$4)",[eurId,n+1,{kind:'journal-idea-v1',idea:snapshot.idea},snapshot.action]);
await db.pool.query("insert into position_attachments(id,dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,'fixture.png','image/png',$3,$4)",[imageId,eurId,createHash('sha256').update(png).digest('hex'),png]);await db.pool.query("insert into journal_image_links(dashboard_id,attachment_id,target_kind,target_id) values($1,$2,'idea',$1)",[eurId,imageId]);fixtures.push({id:eurId,title:eur.title,instrument:'eur-jpy',image:imageId});
await db.pool.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('public:request',clock_timestamp(),'fixture','static-publication',$1),('public:publication',clock_timestamp(),'fixture','static-publication',$2)",[JSON.stringify({revision:1,at:new Date().toISOString()}),JSON.stringify({status:'failed',reason:'build-failed',requestRevision:1,publishedRevision:0,startedAt:new Date().toISOString()})]);
await mkdir(app,{recursive:true});
for(const entry of ['instrumentation.ts','app','components','lib','scripts','data','content','public','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts','public-site/media-allowlist.json'])await cp(path.join(source??root,entry),path.join(app,entry),{recursive:true});
await mkdir(path.join(app,'docs'),{recursive:true});await cp(path.join(source??root,'docs/prompts'),path.join(app,'docs/prompts'),{recursive:true});
await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));
const font=(await readdir(path.join(root,'.next/static/media'))).find(n=>n.endsWith('.woff2')),fonts=path.join(work,'fonts.cjs');
await writeFile(fonts,'module.exports=new Proxy({}, {get:()=> '+JSON.stringify('@font-face {font-family: fixture;src: url('+path.join(root,'.next/static/media',font)+');}')+'});');
const salt=randomBytes(16),hash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
const env={...process.env,NODE_ENV:'development',DATABASE_URL:db.url,MARKET_FIXTURE_SCHEMA:db.schema,MARKET_FIXTURE_PORT:String(port),MARKET_FIXTURE_TRACE:path.join(work,'database-trace.jsonl'),NODE_OPTIONS:'--import='+path.join(root,'tests/_support/journal-entry-preview.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fonts,OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:hash,POSITIONS_WRITES_ENABLED:'1',RESEARCH_TEST_ISOLATED:'1',RESEARCH_PUBLIC_DEPLOY:'0',NEXT_TELEMETRY_DISABLED:'1',AUTO_DATA_REFRESH_ENABLED:'0',OPENAI_API_KEY:'',TWELVEDATA_API_KEY:'',FRED_API_KEY:''};
const profile=path.join(work,'preview.sb');await writeFile(profile,`(version 1)\n(allow default)\n(deny network-outbound)\n(allow network-outbound (remote ip "localhost:55432") (remote ip "localhost:${port}"))\n(deny file-read* file-write* (subpath "/Users/vladmuklanovich/Documents/Brain") (subpath "${root}/var/providers"))\n`);
await writeFile(path.join(work,'preview.json'),JSON.stringify({app,origin,password,schema:db.schema,env,fixtures}),{mode:0o600});
const log=await open(path.join(work,'server.log'),'a',0o600);
const child=spawn('/usr/bin/sandbox-exec',['-f',profile,process.execPath,path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:app,env,detached:true,stdio:['ignore',log.fd,log.fd]});await log.close();child.unref();await db.close();
console.log('Isolated entry preview starting on '+origin+'; only guarded55432; source copy and credentials retained locally.');
