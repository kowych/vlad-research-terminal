// Real HTTP + PostgreSQL acceptance. No operational fallback; retained UUID schema.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,scryptSync,createHash} from 'node:crypto';
import {cp,mkdtemp,open,readFile,symlink,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
const root=process.cwd(),work=await mkdtemp(path.join(tmpdir(),'research-journal-http-')),app=path.join(work,'app'),schema='market_http_'+randomUUID().replaceAll('-','');
const base=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});
const scoped=new URL(process.env.TEST_DATABASE_URL);scoped.searchParams.set('options','-c search_path='+schema+',public');scoped.search=scoped.search.replaceAll('+','%20');
const db=new pg.Pool({connectionString:scoped.href});
const port=Number(process.env.JOURNAL_TEST_PORT??3134);assert(Number.isInteger(port)&&port>1024&&![3000,5432,55432].includes(port));
const origin='http://127.0.0.1:'+port,checks=[];
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
let server,cookie='';
async function request(route,{body,auth=true,foreign=false,...options}={}){
 const headers={...(auth&&cookie?{cookie}:{}),origin:foreign?'https://foreign.example':origin,...options.headers};
 if(body!==undefined&&!(body instanceof FormData)&&!(body instanceof Blob))headers['content-type']='application/json';
 return fetch(origin+route,{...options,headers,body:body===undefined?undefined:body instanceof FormData||body instanceof Blob?body:JSON.stringify(body)});
}
async function json(route,options,status=200){const response=await request(route,options),data=await response.json();assert.equal(response.status,status,JSON.stringify({route,status:response.status,data}));return data;}
const key=()=>randomUUID();
async function command(value,files=[],status=200){if(!files.length)return json('/api/journal/ideas',{method:'POST',body:value},status);const form=new FormData();form.set('command',JSON.stringify(value));for(const f of files)form.set('image:'+f.id,new Blob([f.bytes??png]),f.name??'chart.png');return json('/api/journal/ideas',{method:'POST',body:form},status);}
const image=()=>({id:key(),name:'prop-USD-932.17.png',url:''});
const ideaInput=(extra={})=>({id:key(),sourceLanguage:'ru',title:'Проверка EURUSD 1.08000',thought:'  Исходная мысль / Flag / BnR / TPF 1.08000\nРиск не выводится в публичные поля.  ',entryConditions:'Жду retest 1.08000.',invalidation:'Отмена ниже 1.07500.',invalidationLevel:1.075,direction:'LONG',at:'2026-10-19T08:00:00Z',images:[],isPublic:true,...extra});
const entryInput=(extra={})=>({id:key(),sourceLanguage:'ru',accountId:'prop',risk:{unit:'USD',value:932.17},pattern:{kind:'standard',code:'Flag'},price:1.08,initialStop:1.075,initialTargets:[1.09,1.1],at:'2026-10-23T10:00:00Z',images:[],...extra});
async function stop(){if(server&&server.exitCode===null){try{process.kill(-server.pid,'SIGTERM');}catch{server.kill('SIGTERM');}await Promise.race([once(server,'exit'),wait(5000)]);if(server.exitCode===null)process.kill(-server.pid,'SIGKILL');}await wait(250);}
async function start(env){const log=await open(path.join(work,'server.log'),'a',0o600);server=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:app,env,detached:true,stdio:['ignore',log.fd,log.fd]});await log.close();for(let i=0;i<150;i++){assert.equal(server.exitCode,null,'Owned preview exited: '+work);try{const r=await request('/api/journal?instrument=eur-usd&month=2026-10',{auth:false});if(r.status===200)return;}catch{}await wait(400);}throw Error('Owned preview startup timed out: '+work);}
function noPrivate(data){function walk(v){if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){assert(!['accountId','accountType','risk','riskUsd','initialRiskUsd','internalFinance','privateCanary'].includes(k),'Private key '+k);walk(x);}}walk(data);assert(!JSON.stringify(data).includes('932.17'));assert(!JSON.stringify(data).includes('147.83'));assert(!JSON.stringify(data).includes('DO_NOT_PUBLISH'));}
let completed=false;
try{
 await base.query('create schema '+schema);
 const tables=(await base.query("select tablename from pg_tables where schemaname='public' order by tablename")).rows;
 for(const {tablename} of tables){assert.match(tablename,/^[a-z_][a-z0-9_]*$/);await db.query(`create table ${tablename} (like public.${tablename} including all)`);}
 for(const table of ['market_instruments','market_instrument_aliases','market_price_series'])await db.query(`insert into ${table} select * from public.${table}`);
 // Fixture legacy Positions predates migration067 and is never imported into the journal.
 const legacy=key(),legacyFile=key();await db.query("insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status) values($1,'journal-legacy-fixture','eur-usd','EUR/USD',$2,'waiting')",[legacy,{title:'Legacy sentinel',thesis:'Keep existing data',direction:'LONG',risk:'TBC'}]);
 await db.query("insert into position_attachments(id,dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,'legacy.png','image/png','legacy',$3)",[legacyFile,legacy,png]);
 const legacySnapshot=async()=>JSON.stringify((await db.query('select row_to_json(d) d,(select json_agg(a) from position_attachments a where a.dashboard_id=d.id) a from position_dashboards d where d.id=$1',[legacy])).rows);
 const beforeLegacy=await legacySnapshot();
 await db.query(await readFile('database/migrations/067_journal.sql','utf8'));
 await db.query(await readFile('database/migrations/068_journal_month_summary.sql','utf8'));
 assert.equal(await legacySnapshot(),beforeLegacy);
 assert.equal((await db.query("select count(*)::int n from information_schema.tables where table_schema=$1 and table_name in ('journal_months','journal_memberships','journal_image_links','journal_entry_contexts')",[schema])).rows[0].n,4);
 const oldContext=key(),newerContext=key();
 for(const [id,published,asOf,reason] of [[oldContext,'2026-10-22T09:00:00Z','2026-10-22T08:59:00Z','Historical retained reason'],[newerContext,'2026-10-24T09:00:00Z','2026-10-23T08:00:00Z','Future knowledge must not leak']])await db.query("insert into instrument_context_versions(id,fingerprint,horizon,rule_version,as_of,published_at,manifest,payload) values($1::uuid,$1::uuid::text,'D1','fixture',$2,$3,'{}',$4)",[id,asOf,published,{dailyBias:{'eur-usd':{direction:'long',state:'ready',reason}}}]);
 for(const entry of ['instrumentation.ts','app','components','lib','public-site/media-allowlist.json','scripts','data','content','public','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts'])await cp(path.join(root,entry),path.join(app,entry),{recursive:true});
 await symlink(path.join(root,'node_modules'),path.join(app,'node_modules'));
 await cp(path.join(root,'docs/prompts'),path.join(app,'docs/prompts'),{recursive:true});
 const aiPath=path.join(app,'data/fundamental-ai-config.json'),ai=JSON.parse(await readFile(aiPath,'utf8'));await writeFile(aiPath,JSON.stringify({...ai,enabled:false,dailyUsd:0,runUsd:0}));
 const fontMock=path.join(work,'fonts.cjs');await writeFile(fontMock,"module.exports=new Proxy({}, {get:()=> '@font-face { font-family: fixture; src: url(https://fixture.invalid/font.woff2); }'});\n");
 const salt=randomBytes(16),password='Journal isolated fixture only';
 const ownerHash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
 const env={...process.env,NODE_ENV:'development',DATABASE_URL:scoped.href,MARKET_FIXTURE_SCHEMA:schema,MARKET_FIXTURE_PORT:String(port),MARKET_FIXTURE_TRACE:path.join(work,'server-database.jsonl'),NODE_OPTIONS:'--import='+path.join(root,'tests/_support/preview-database.mjs'),NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontMock,AUTO_DATA_REFRESH_ENABLED:'0',FX_TRACKER_REFRESH_ENABLED:'0',POSITIONS_WRITES_ENABLED:'1',OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:ownerHash,TWELVEDATA_API_KEY:'',OPENAI_API_KEY:'',TWELVEDATA_STATE_DIR:path.join(work,'blocked-provider-state')};
 if(process.env.JOURNAL_FAULT_FILE)env.NODE_OPTIONS='--import='+path.join(root,'tests/_support/preview-faults.mjs');
 await start(env);
 await json('/api/journal/ideas',{method:'POST',auth:false,body:{}},403);
 const login=await request('/api/owner/login',{method:'POST',auth:false,body:{password}});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
 await json('/api/journal',{method:'POST',foreign:true,body:{}},403);
 const m=await json('/api/journal',{method:'POST',body:{instrumentId:'eur-usd',month:'2026-10',requestKey:key()}},201);
 assert.equal((await json('/api/journal',{method:'POST',body:{instrumentId:'eur-usd',month:'2026-10',requestKey:key()}},201)).id,m.id);
 checks.push('migration067 additive; protected test identity; monthly creation is unique; owner-only + same-origin writes');
 const img1=image(),img2=image(),create={action:'create',instrumentId:'eur-usd',month:'2026-10',requestKey:key(),input:ideaInput({images:[img1,img2]})};
 let result=await command(create,[img1,img2]);let idea=result.idea,version=result.version;
 assert.equal(idea.thought,create.input.thought);assert.equal(idea.images.length,2);
 const replay=await command(create,[img1,img2]);assert.equal(replay.idea.id,idea.id);assert.equal(replay.version,version);
 const update=async(action,input,status=200)=>{const out=await command({action,ideaId:idea.id,version,requestKey:key(),input},[],status);if(status===200){idea=out.idea;version=out.version;}return out;};
 const first=entryInput();await update('entry',first);const entry1=idea.entries[0];assert.equal(entry1.daily.sourceId,oldContext);assert.equal(entry1.daily.explanation,'Historical retained reason');
 const secondImage=image();const second=entryInput({accountId:'personal',risk:{unit:'USD',value:147.83},pattern:{kind:'custom',name:'Flag'},at:'2026-10-23T11:00:00Z',images:[secondImage]});
 result=await command({action:'entry',ideaId:idea.id,version,requestKey:key(),input:second},[secondImage]);idea=result.idea;version=result.version;
 assert.equal(idea.entries[1].pattern.kind,'custom');assert.equal(idea.entries[1].risk.value,147.83);
 const fullEntrySnapshot=structuredClone(idea.entries);
 const note=key();await update('followup',{id:note,at:'2026-10-23T11:30:00Z',entryId:second.id,sourceLanguage:'ru',note:'Частично закрыл 40% первоначального входа.',change:{kind:'close',percent:40,price:1.09,reason:'target',resultR:0.8},images:[]});
 await update('followup',{id:key(),at:'2026-10-23T12:00:00Z',entryId:second.id,sourceLanguage:'ru',note:'Перенёс стоп; первоначальная база R сохранена.',change:{kind:'stop',value:1.081},images:[]});
 assert.deepEqual(idea.entries,fullEntrySnapshot);
 await update('followup',{id:key(),at:'2026-10-23T12:15:00Z',entryId:second.id,sourceLanguage:'ru',note:'Закрытие оставшейся части без известного R.',change:{kind:'close',percent:60,price:1.081,reason:'manual'},images:[]});
 assert.equal(idea.entries[0].risk.value,932.17);
 await update('followup-edit',{id:note,sourceLanguage:'ru',note:'Уточнил комментарий, не исполнение.',images:[]});assert.equal(idea.followUps.find(f=>f.id===note).change.percent,40);assert.equal(idea.followUps.find(f=>f.id===note).history.length,1);
 checks.push('create/reload exact text + two images; two private USD accounts; explicit custom Flag; partial/full close and stop leave initial entry + R base intact');
 const sameSource=idea.revision;await update('edit',{...idea});assert.equal(idea.revision,sameSource,'No-op with retained images must not invent an author revision');
 await update('translation',{id:idea.id,sourceRevision:1,fields:{title:'EURUSD thought 1.08000',thought:'Original thought.',entryConditions:'Retest 1.08000.',invalidation:'Cancel below 1.07500.'}});
 const oldText=idea.thought;
 await update('edit',{...idea,thought:oldText+'\nУточнение оригинала.'});assert.equal(idea.revision,2);assert.equal(idea.history[0].thought,oldText);assert.equal(idea.translation.sourceRevision,1);
 await update('translation',{id:idea.id,sourceRevision:1,fields:{thought:'Wrong stale target'}},400); // model refusal, no write
 await update('translation',{id:idea.id,sourceRevision:2,fields:{title:'Updated thought',thought:'Reviewed English version.'}});assert.equal(idea.translationHistory.length,1);
 await update('continue',{month:'2026-11'});await update('continue',{month:'2026-11'});
 const oct=await json('/api/journal?instrument=eur-usd&month=2026-10'),nov=await json('/api/journal?instrument=eur-usd&month=2026-11');assert.equal(oct.ideas[0].id,nov.ideas[0].id);assert.deepEqual(oct.ideas[0].entries,nov.ideas[0].entries);
 assert.equal((await db.query('select count(*)::int n from journal_memberships where dashboard_id=$1',[idea.id])).rows[0].n,2);
 checks.push('edit/reopen immutable original history; manual EN revisions and stale source refusal; continuation references one idea across months');
 // Atomic rollback: an invalid image must leave no idea, membership, bytes or partial text.
 // One active idea per instrument is enforced, so these cases use instruments without an active idea.
 const bad=image(),badId=key();const nBefore=(await db.query('select count(*)::int n from position_dashboards')).rows[0].n;
 await command({action:'create',instrumentId:'usd-chf',month:'2026-10',requestKey:key(),input:ideaInput({id:badId,images:[bad]})},[{...bad,bytes:Buffer.from('not an image')}],400);
 assert.equal((await db.query('select count(*)::int n from position_dashboards')).rows[0].n,nBefore);
 await command({action:'create',instrumentId:'usd-chf',month:'2026-10',requestKey:key(),input:ideaInput()},[image()],400);
 assert.equal((await db.query('select count(*)::int n from position_dashboards')).rows[0].n,nBefore);
 await update('entry',entryInput({risk:{unit:'percent',value:1}}),400);
 await update('edit',{...idea,isPublic:'false'},400);
 const conflict=await command({action:'pattern',ideaId:idea.id,version:1,requestKey:key(),input:{id:first.id,pattern:{kind:'custom',name:'changed'},sourceLanguage:'ru'}},[],409);assert.match(conflict.message,/draft/i);
 await assert.rejects(db.query("update journal_entry_contexts set payload='{}' where dashboard_id=$1",[idea.id]),/immutable/);
 // Private idea + file, missing Daily and cancellation without trade.
 const privateImage=image();const privateOut=await command({action:'create',instrumentId:'usd-jpy',month:'2026-10',requestKey:key(),input:ideaInput({isPublic:false,title:'DO_NOT_PUBLISH',images:[privateImage]})},[privateImage]);
 const missingOut=await command({action:'entry',ideaId:privateOut.idea.id,version:privateOut.version,requestKey:key(),input:entryInput({at:'2026-10-20T12:00:00Z'})});assert.equal(missingOut.idea.entries[0].daily.state,'unavailable');
 const cancelled=await command({action:'create',instrumentId:'gbp-usd',month:'2026-11',requestKey:key(),input:ideaInput({at:'2026-11-01T09:00:00Z'})});
 const cancel=await command({action:'followup',ideaId:cancelled.idea.id,version:cancelled.version,requestKey:key(),input:{id:key(),at:'2026-11-01T10:00:00Z',entryId:null,sourceLanguage:'ru',note:'Отмена до входа',change:{kind:'cancel'},images:[]}});assert.equal(cancel.idea.entries.length,0);
 assert.equal((await json('/api/journal?instrument=gbp-usd&month=2026-11')).ideas[0].id,cancelled.idea.id);
 await update('edit',{...idea,images:[{...privateImage,name:'other image'}]},400);
 checks.push('atomic image failure rolls back; wrong units/conflicts rejected; Daily known-time/missing + immutable; GBP/other month and no-trade cancellation; cross-idea attachment refused');
 await update('pattern',{id:first.id,pattern:{kind:'custom',name:'Prior custom'},sourceLanguage:'ru'});
 // DB tampering canaries prove the public projection is allowlisted even in nested history.
 const canary=structuredClone(idea);canary.privateCanary='DO_NOT_PUBLISH';canary.entries[0].internalFinance='DO_NOT_PUBLISH';canary.entries[0].history[0].fields.accountId='DO_NOT_PUBLISH';
 await db.query('update position_dashboards set content=$2 where id=$1',[idea.id,{kind:'journal-idea-v1',idea:canary}]);
 const publicData=await json('/api/journal?instrument=eur-usd&month=2026-10',{auth:false});noPrivate(publicData);assert.equal(publicData.ideas.length,1);assert.equal(publicData.ideas[0].entries[0].riskR,1);
 for(const suffix of ['', '?download=1']){const r=await request('/api/journal/files/'+privateOut.idea.images[0].id+suffix,{auth:false});assert.equal(r.status,404);}
 assert.equal((await request('/api/journal/files/'+privateOut.idea.images[0].id)).status,200);
 assert.equal((await request('/api/journal/files/'+legacyFile,{auth:false})).status,404);
 for(const file of [...idea.images,...idea.entries[1].images]){const r=await request('/api/journal/files/'+file.id,{auth:false});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert(!r.headers.get('content-disposition').includes('prop'));assert.equal(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'),createHash('sha256').update(png).digest('hex'));assert.equal((await request('/api/position-files/'+file.id,{auth:false})).status,404);}
 const legacyWrite=await json('/api/positions/journal-'+idea.id,{method:'PATCH',body:{version,requestKey:key(),action:'follow-up',title:'Bypass',note:'Must not write'}},404);assert.match(legacyWrite.message,/not found/i);
 const legacyUpload=await request('/api/positions/journal-'+idea.id+'/attachments?filename=bypass.png',{method:'POST',headers:{'x-position-version':String(version)},body:new Blob([png])});assert.equal(legacyUpload.status,404);
 const orphanId=key();await db.query("insert into position_attachments(id,dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,'orphan.png','image/png','orphan',$3)",[orphanId,idea.id,png]);assert.equal((await request('/api/journal/files/'+orphanId,{auth:false})).status,404);
 const privateOptimized=await request('/_next/image?url='+encodeURIComponent('/api/journal/files/'+privateOut.idea.images[0].id)+'&w=640&q=75',{auth:false});assert(privateOptimized.status>=400,'Image optimizer cannot reveal a private screenshot');
 const ownerHTMLResponse=await request('/journal?instrument=eur-usd&month=2026-10');const ownerHTML=await ownerHTMLResponse.text();for(const secret of ['932.17','147.83','DO_NOT_PUBLISH','prop-USD-'])assert(!ownerHTML.includes(secret),'Private data must not enter even owner HTML/RSC');assert(ownerHTML.includes('Loading saved journal'));
 const privateHTML=await (await request('/journal?instrument=usd-jpy&month=2026-10')).text();for(const secret of ['DO_NOT_PUBLISH','prop-USD-'])assert(!privateHTML.includes(secret),'Private idea must not enter owner HTML/RSC');
 const forgedRead=await json('/api/journal?instrument=eur-usd&month=2026-10&owner=1',{auth:false,headers:{cookie:'mr_owner='+('a'.repeat(43))}});noPrivate(forgedRead);assert.equal(forgedRead.owner,false);
 const guestHTML=await (await request('/journal?instrument=eur-usd&month=2026-10',{auth:false})).text();for(const canary of ['932.17','147.83','DO_NOT_PUBLISH','prop-USD-'])assert(!guestHTML.includes(canary),'Private value in guest HTML');
 const exports=await json('/api/journal?instrument=eur-usd&month=2026-10&export=1',{auth:false});noPrivate(exports);
 assert.equal((await request('/positions/journal-'+idea.id)).status,404);
 const legacyHTML=await (await request('/positions',{auth:false})).text();assert(!legacyHTML.includes('Проверка EURUSD'));assert(!legacyHTML.includes('Legacy sentinel'));assert(legacyHTML.includes('/journal/archive'));
 const archive=await(await request('/journal/archive')).text();assert(archive.includes('Legacy sentinel'));assert(!archive.includes('/positions/new'));
 assert.equal(await legacySnapshot(),beforeLegacy);
 // Legacy guest HTML/RSC must also reject unknown structured financial fields in revisions.
 const legacyFinance={title:'Legacy financial canary',description:'Public authored text',direction:'LONG',risk:'LEGACY_FINANCE_CANARY',accountId:'LEGACY_FINANCE_CANARY',sessionPlan:{day:'2026-10-24',version:1,content:{lossLimitR:1,maxTrades:2,lastEntryTime:'18:00'},updatedAt:null,internalFinance:'LEGACY_FINANCE_CANARY'}};
 await db.query('update position_dashboards set content=$2 where id=$1',[legacy,legacyFinance]);
 await db.query("insert into position_revisions(dashboard_id,version,content,status,action) values($1,1,$2,'waiting','fixture')",[legacy,legacyFinance]);
 const legacyGuest=await(await request('/positions/journal-legacy-fixture',{auth:false})).text();assert(!legacyGuest.includes('LEGACY_FINANCE_CANARY'));assert(!legacyGuest.includes('Public authored text'));assert(legacyGuest.includes('type="password"'));
 const legacyOwner=await(await request('/positions/journal-legacy-fixture')).text();assert(legacyOwner.includes('LEGACY_FINANCE_CANARY'));
 assert.equal((await request('/api/position-files/'+legacyFile,{auth:false})).status,404);assert.equal((await request('/api/position-files/'+legacyFile)).status,200);
 await db.query('delete from position_revisions where dashboard_id=$1',[legacy]);await db.query('update position_dashboards set content=$2 where id=$1',[legacy,{title:'Legacy sentinel',thesis:'Keep existing data',direction:'LONG',risk:'TBC'}]);
 assert.equal(await legacySnapshot(),beforeLegacy);
 const afterLegacyContextCount=(await db.query('select count(*)::int n from instrument_context_versions')).rows[0].n;
 checks.push('legacy guest routes redirect to owner login without content; files404; owner-only retained archive/history/image stay readable; no legacy create link or current-context reconstruction');
 checks.push('guest API/HTML/export projection strips account+USD; private ideas/files404; legacy file path cannot bypass journal policy; existing legacy Positions unchanged');
 await assert.rejects(db.query("update position_revisions set action='tampered' where dashboard_id=$1",[idea.id]),/immutable/);
 const concurrent={action:'pattern',ideaId:idea.id,version,requestKey:key(),input:{id:first.id,pattern:{kind:'custom',name:'Explicit custom'},sourceLanguage:'ru'}};
 const duplicates=await Promise.all([command(concurrent),command(concurrent)]);assert.equal(duplicates[0].version,duplicates[1].version);
 const wrongVersion=await command({...concurrent,requestKey:key()},[],409);assert.match(wrongVersion.message,/draft/i);
 checks.push('nested financial canaries stripped; immutable journal revisions; parallel replay has one effect; stale concurrent command409');
 idea=duplicates[0].idea;version=duplicates[0].version;await update('followup',{id:key(),sourceLanguage:'en',at:'2026-10-23T14:30:00Z',entryId:first.id,note:'Fixture: manually recorded close of 40% of the original entry; contribution 0.8R.',images:[],change:{kind:'close',percent:40,price:1.09,reason:'manual',resultR:0.8}});
 const afterR=await json('/api/journal?instrument=eur-usd&month=2026-10',{auth:false});noPrivate(afterR);assert.equal(afterR.ideas[0].followUps.at(-1).change.resultR,undefined,'R stays private');assert.equal(afterR.ideas[0].followUps.at(-1).change.resultPct,null,'before migration079 the journal still reads; no size: no %');
 await db.query(await readFile('database/migrations/079_journal_account_sizes.sql','utf8')); await db.query("insert into journal_account_sizes(account_id,effective_from,size_usd) values('prop','2026-01-01',100000)");const sized=await json('/api/journal?instrument=eur-usd&month=2026-10',{auth:false});noPrivate(sized);assert.equal(sized.ideas[0].followUps.at(-1).change.resultPct,0.745736,'0.8R × 932.17 USD ÷ 100 000 USD');assert(!JSON.stringify(sized).includes('100000'),'the account size never leaves the server');
 // Catalog/strip is derived from authorized Journal records, never Daily data.
 await json('/api/journal',{method:'POST',body:{instrumentId:'eth-usd',month:'2026-10',requestKey:key()}},201);
 const emptyOwner=await json('/api/journal?instrument=eth-usd&month=2026-10'),emptyGuest=await json('/api/journal?instrument=eth-usd&month=2026-10',{auth:false});
 assert(emptyOwner.journal);assert.equal(emptyOwner.ideas.length,0);assert.equal(emptyGuest.ideas.length,0);assert(!(await json('/api/journal?month=2026-10',{auth:false})).instruments.some(i=>i.instrumentId==='eth-usd'));
 const goldImage=image(),gold=await command({action:'create',instrumentId:'xau-usd',month:'2026-10',requestKey:key(),input:ideaInput({isPublic:false,images:[goldImage]})},[goldImage]);
 assert.equal(gold.idea.isPublic,false);assert(!(await json('/api/journal?instrument=eur-usd&month=2026-10',{auth:false})).instruments.includes('xau-usd'));
 assert((await json('/api/journal?instrument=xau-usd&month=2026-10')).instruments.includes('xau-usd'));
 assert.equal((await request('/api/journal/files/'+goldImage.id,{auth:false})).status,404);
 const btcImage=image();let btc=await command({action:'create',instrumentId:'btc-usd',month:'2026-10',requestKey:key(),input:ideaInput({title:'Synthetic BTC notebook',images:[btcImage]})},[btcImage]);
 const future=await json('/api/journal?instrument=btc-usd&month=2026-11',{auth:false});assert.equal(future.ideas.length,0);assert.deepEqual(future.continuingIds,[]);assert.equal((await db.query('select count(*)::int n from journal_memberships where dashboard_id=$1',[btc.idea.id])).rows[0].n,1,'Reading must not continue an analysis');
 const nextEntry=entryInput({price:60000,initialStop:59000,initialTargets:[62000],at:'2026-11-01T10:00:00Z'});
 await command({action:'entry',ideaId:btc.idea.id,version:btc.version,requestKey:key(),input:nextEntry},[],400);
 const beforeContinue=structuredClone(btc.idea);
 btc=await command({action:'continue',ideaId:btc.idea.id,version:btc.version,requestKey:key(),input:{month:'2026-11'}});assert.deepEqual(btc.idea.images,beforeContinue.images);assert.deepEqual(btc.idea.entries,beforeContinue.entries);assert.equal((await json('/api/journal?instrument=btc-usd&month=2026-11',{auth:false})).ideas[0].id,btc.idea.id);
 assert((await json('/api/journal?month=2026-11',{auth:false})).instruments.some(i=>i.instrumentId==='btc-usd'));
 btc=await command({action:'entry',ideaId:btc.idea.id,version:btc.version,requestKey:key(),input:nextEntry});assert.equal(btc.idea.entries[0].daily.state,'unavailable');
 btc=await command({action:'continue',ideaId:btc.idea.id,version:btc.version,requestKey:key(),input:{month:'2026-12'}});
 btc=await command({action:'followup',ideaId:btc.idea.id,version:btc.version,requestKey:key(),input:{id:key(),sourceLanguage:'en',at:'2026-12-01T10:00:00Z',entryId:btc.idea.entries[0].id,note:'Synthetic manual close',images:[],change:{kind:'close',percent:100,price:61000,reason:'manual',resultR:null}}});assert.equal((await json('/api/journal?instrument=btc-usd&month=2026-12')).ideas[0].id,btc.idea.id);assert.equal((await json('/api/journal?instrument=btc-usd&month=2027-01')).ideas.length,0);
 await db.query("update journal_months set is_public=false where instrument_slug='btc-usd' and month='2026-11-01'");assert.equal((await json('/api/journal?instrument=btc-usd&month=2026-11',{auth:false})).ideas.length,0);await db.query("update journal_months set is_public=true where instrument_slug='btc-usd' and month='2026-11-01'");
 assert((await json('/api/journal?instrument=btc-usd&month=2026-10',{auth:false})).instruments.includes('btc-usd'));
 await command({action:'edit',ideaId:btc.idea.id,version:btc.version,requestKey:key(),input:{...btc.idea,isPublic:false}});
 const withdrawn=await json('/api/journal?instrument=btc-usd&month=2026-10',{auth:false});assert.equal(withdrawn.ideas.length,0);assert(!withdrawn.instruments.includes('btc-usd'));assert.equal((await request('/api/journal/files/'+btcImage.id,{auth:false})).status,404);noPrivate(withdrawn);
 for(const instrumentId of ['xag-usd','eth-usd','wti-crude'])assert.equal((await json('/api/journal',{method:'POST',body:{instrumentId,month:'2026-10',requestKey:key()}},201)).instrumentId,instrumentId);
 const analysisOnly=await command({action:'create',instrumentId:'usd-chf',month:'2026-10',requestKey:key(),input:ideaInput({title:'Рендж после продолжительного падения',thought:'Тестовый анализ без сделки: наблюдаю границы диапазона. Вход пока не планирую.',entryConditions:'',invalidation:'',invalidationLevel:null})});
 assert.equal(analysisOnly.idea.entries.length,0);assert.equal(analysisOnly.idea.entryConditions,'');assert.equal((await json('/api/journal?instrument=usd-chf&month=2026-10',{auth:false})).ideas[0].id,analysisOnly.idea.id);
 for(const instrumentId of ['eth-usd','wti-crude'])await command({action:'create',instrumentId,month:'2026-10',requestKey:key(),input:ideaInput({sourceLanguage:'en',title:instrumentId==='eth-usd'?'Compression below resistance':'WTI: watching the range',thought:'Synthetic test analysis only. Waiting for a clear reaction at the edge of the range.',entryConditions:'',invalidation:'',invalidationLevel:null})});
 const overview=await json('/api/journal?month=2026-10',{auth:false});noPrivate(overview);assert(overview.instruments.some(i=>i.instrumentId==='usd-chf'));assert(!overview.instruments.some(i=>['xau-usd','btc-usd'].includes(i.instrumentId)));assert((await json('/api/journal?month=2026-10')).instruments.some(i=>i.instrumentId==='xau-usd'));
 assert.deepEqual((await json('/api/journal?month=2025-01',{auth:false})).instruments,[]);
 checks.push('month-scoped public/private overview; analysis without entry/conditions/levels persists; explicit continuation reuses one analysis/images; no automatic future carry or event membership; catalog independent of Daily');
 // A summary belongs to the instrument/month row, never an arbitrary idea.
 await json('/api/journal',{method:'PATCH',auth:false,body:{}},403);await json('/api/journal',{method:'PATCH',foreign:true,body:{}},403);
 const summaryRow=async(instrumentId,month='2026-10',auth=true)=>(await json('/api/journal?month='+month,{auth})).instruments.find(i=>i.instrumentId===instrumentId);
 const patchSummary=(row,input,status=200,month='2026-10')=>json('/api/journal',{method:'PATCH',body:{instrumentId:row.instrumentId,month,version:row.summaryVersion,input}},status);
 let summaryBase=await summaryRow('eur-usd');assert.equal(summaryBase.summary,null);assert(summaryBase.summaryEditable);
 let savedSummary=await patchSummary(summaryBase,{kind:'original',text:'Рендж после продолжительного падения',sourceLanguage:'ru'});
 assert.equal((await summaryRow('eur-usd')).summaryVersion,savedSummary.summaryVersion,'JSONB roundtrip must retain the optimistic version');
 await patchSummary(summaryBase,{kind:'original',text:'Stale concurrent change',sourceLanguage:'en'},409);
 savedSummary=await patchSummary(savedSummary,{kind:'translation',text:'Range after a prolonged decline',sourceRevision:1});
 savedSummary=await patchSummary(savedSummary,{kind:'original',text:'Диапазон после снижения: жду выход',sourceLanguage:'ru'});assert.equal(savedSummary.summary.translation.sourceRevision,1);assert.equal(savedSummary.summary.revision,2);
 await patchSummary(savedSummary,{kind:'translation',text:'Unreviewed stale text',sourceRevision:1},400);
 savedSummary=await patchSummary(savedSummary,{kind:'translation',text:'Range after a decline; waiting for a breakout',sourceRevision:2});assert.equal(savedSummary.summary.translationHistory.length,1);
 const guestSummary=await summaryRow('eur-usd','2026-10',false);assert.equal(guestSummary.summary.text,savedSummary.summary.text);assert.equal(guestSummary.summaryVersion,undefined);assert.equal(guestSummary.summaryEditable,undefined);noPrivate(guestSummary);
 assert.equal((await summaryRow('eur-usd','2026-11')).summary,null,'Continuation cannot invent or copy a monthly summary');
 for(const [instrumentId,text] of [['usd-chf','Рендж после продолжительного падения'],['eth-usd','Сжатие под сопротивлением'],['wti-crude','WTI: наблюдаю границы диапазона']]){
  let row=await patchSummary(await summaryRow(instrumentId),{kind:'original',text,sourceLanguage:'ru'});
  const english={'usd-chf':'Range after a prolonged decline','eth-usd':'Compression below resistance','wti-crude':'WTI: watching the edges of the range'}[instrumentId];await patchSummary(row,{kind:'translation',text:english,sourceRevision:1});
 }
 await patchSummary(await summaryRow('xau-usd'),{kind:'original',text:'DO_NOT_PUBLISH private analysis summary',sourceLanguage:'en'});noPrivate(await json('/api/journal?month=2026-10',{auth:false}));
 await db.query("update journal_months set summary=summary || jsonb_build_object('accountId','DO_NOT_PUBLISH','internalFinance',932.17) where instrument_slug='eur-usd' and month='2026-10-01'");noPrivate(await json('/api/journal?month=2026-10',{auth:false}));
 assert.equal((await summaryRow('eur-usd')).summaryVersion,savedSummary.summaryVersion,'Unknown stored keys cannot enter the public/owner contract');
 const silver=await command({action:'create',instrumentId:'xag-usd',month:'2026-10',requestKey:key(),input:ideaInput({title:'Silver range study',entryConditions:'',invalidation:'',invalidationLevel:null})});assert.equal(silver.idea.entries.length,0);
 let cleared=await patchSummary(await summaryRow('xag-usd'),{kind:'original',text:'Will be cleared',sourceLanguage:'en'});await patchSummary(cleared,{kind:'original',text:'',sourceLanguage:'en'});assert.equal((await summaryRow('xag-usd','2026-10',false)).summary,null);
 await patchSummary(await summaryRow('xag-usd'),{kind:'original',text:'x'.repeat(1001),sourceLanguage:'en'},400);
 checks.push('migration068 test schema only; authored month summaries persist independently, exact RU/EN/stale/history, canonical conflict409, public allowlist and private-analysis gating; clearing and bounded input');
 const beforeRestart=await json('/api/journal?instrument=eur-usd&month=2026-10');await stop();await start(env);
 // translationPending reflects the background translation queue, which may settle across the restart; everything saved must match exactly.
 const settled=value=>{const copy={...value};delete copy.translationPending;return copy;};
 const afterRestart=await json('/api/journal?instrument=eur-usd&month=2026-10');assert.deepEqual(settled(afterRestart),settled(beforeRestart));assert.equal((await summaryRow('eur-usd')).summaryVersion,savedSummary.summaryVersion);
 for(const img of idea.images){const response=await request('/api/journal/files/'+img.id,{auth:false});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),png);}
 assert.equal((await db.query('select count(*)::int n from fx_tracker_refresh_jobs')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from instrument_context_versions')).rows[0].n,afterLegacyContextCount,'Journal reads/saves never materialize current Daily; legacy detail GET is measured separately');
 const identities=(await readFile(path.join(work,'server-database.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);assert(identities.length>0);assert(identities.every(i=>i.database==='research_test'&&i.role==='research_test_runner'&&i.schema===schema&&i.instance===process.env.TEST_INSTANCE_ID));
 checks.push('application restart retains all records, revisions and exact image bytes; all server SQL targets only verified test instance/schema');
 const summary={runnerPid:process.pid,serverPid:server.pid,scope:'journal production code, isolated PostgreSQL + HTTP only',origin,work,schema,checks,ideaId:idea.id,version,legacyUnchanged:true,migration:'067 + approved test-only068',workingDatabaseAccess:false,acquisition:false};await writeFile(path.join(work,'result.json'),JSON.stringify(summary,null,2));if(process.env.JOURNAL_RESULT_DIR)await writeFile(path.join(process.env.JOURNAL_RESULT_DIR,'http-result.json'),JSON.stringify(summary,null,2)); // optional copy for a verification run; result.json in the work folder is always writtenconsole.log(JSON.stringify(summary,null,2));completed=true;
 if(process.argv.includes('--serve')){console.log('Owned test preview retained for browser acceptance at '+origin+'/journal?instrument=eur-usd&month=2026-10');await new Promise(resolve=>{process.once('SIGTERM',resolve);process.once('SIGINT',resolve);});}
}finally{await stop();await db.end();await base.end();if(!completed)console.error('Failure evidence retained at '+work);}
