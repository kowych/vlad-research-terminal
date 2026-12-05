import '../_support/database-test.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
let db,read,route,token,credential,eur=[],gbp=[],hidden;
const env={...process.env},oldFetch=globalThis.fetch;
const digest=s=>createHash('sha256').update(s).digest('hex');
before(async()=>{
 db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;
 credential='scrypt$'+'a'.repeat(32)+'$'+'b'.repeat(128);token=randomBytes(32).toString('base64url');
 Object.assign(process.env,{RESEARCH_TEST_ISOLATED:'1',OWNER_PASSWORD_HASH:credential,OPENAI_API_KEY:'',RESEARCH_PUBLIC_DEPLOY:'0'});
 globalThis.fetch=()=>{throw Error('External HTTP forbidden');};
 await db.pool.query("insert into owner_sessions(token_hash,credential_hash,expires_at) values($1,$2,clock_timestamp()+interval '1 day')",[digest(token),digest(credential)]);
 ({readOwnerJournalPage:read}=await import(moduleUrl(new URL('../../lib/journal/owner-overview.server.ts',import.meta.url))));
 route=await import(moduleUrl(new URL('../../app/api/journal/route.ts',import.meta.url)));
 for(let n=0;n<55;n++)eur.push(await seed('eur-usd','2026-10',n));
 for(let n=0;n<3;n++)gbp.push(await seed('gbp-usd','2026-10',n));
 hidden=await seed('eur-usd','2026-10',99,false);await seed('eur-usd','2026-11',1);
});
after(async()=>{globalThis.fetch=oldFetch;delete globalThis.macroPool;for(const k of Object.keys(process.env))if(!Object.hasOwn(env,k))delete process.env[k];Object.assign(process.env,env);await db?.close();});
async function seed(instrument,month,n,isPublic=true){const id=randomUUID(),entry=randomUUID();
 const idea={id,originMonth:month,months:[month],at:month+'-01T08:00:00Z',title:(isPublic?'Observation ':'Hidden observation ')+n,thought:'Long original thought '+('text '.repeat(150))+(n===54?' exact needle':''),direction:'LONG',sourceLanguage:n%2?'ru':'en',isPublic,images:[],entries:[{id:entry,ideaId:id,at:month+'-02T08:00:00Z',recordedAt:month+'-02T08:00:00Z',pattern:{kind:'standard',code:'Flag'},price:1.08,initialStop:1.07,initialTargets:[1.09],accountId:'prop',risk:{unit:'USD',value:932.17},daily:{state:'unavailable'},images:[]}],followUps:[{id:randomUUID(),ideaId:id,entryId:null,at:'2026-11-01T08:00:00Z',note:'Later update does not create a month membership',change:{kind:'note'},images:[]}]};
 await db.pool.query("insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,updated_at) values($1,$2,$3,$4,$5,'waiting','2026-10-31T12:00:00.123456Z')",[id,'journal-'+id,instrument,instrument.toUpperCase().replace('-','/'),{kind:'journal-idea-v1',idea}]);
 const {rows:[m]}=await db.pool.query("insert into journal_months(instrument_slug,month) values($1,$2::date) on conflict(owner_key,instrument_slug,month) do update set instrument_slug=excluded.instrument_slug returning id",[instrument,month+'-01']);await db.pool.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2)',[m.id,id]);return id;
}
const request=(qs,cookie='mr_owner='+token)=>route.GET(new Request('http://localhost/api/journal?'+qs,{headers:{cookie}}));
async function fingerprint(){const {rows:[v]}=await db.pool.query(`select (select md5(string_agg(row_to_json(d)::text,'' order by id)) from position_dashboards d) dashboards,(select count(*) from position_revisions) revisions,(select count(*) from position_commands) commands,(select count(*) from journal_memberships) memberships,(select count(*) from fx_tracker_cache) cache,(select count(*) from owner_sessions) sessions`);return v;}
test('bounded keyset retains microseconds, exact memberships and owner field allowlist',async()=>{
 const before=await fingerprint(),a=await read({month:'2026-10'}),b=await read({month:'2026-10',after:a.next});
 assert.equal(a.total,59);assert.equal(a.ideas.length,50);assert.equal(b.ideas.length,9);assert.equal(b.next,null);assert.equal(new Set([...a.ideas,...b.ideas].map(i=>i.id)).size,59);
 assert(a.ideas.every(i=>i.savedAt==='2026-10-31T12:00:00.123456Z'&&i.entryCount===1&&i.updateCount===1&&i.excerpt.length<=320));
 const again=await read({month:'2026-10',after:a.next});assert.deepEqual(again.ideas,b.ideas);
 const bytes=JSON.stringify(a);assert(!bytes.includes('932.17'));for(const key of ['risk','accountId','history','images','content'])assert(!bytes.includes('"'+key+'"'));
 assert.equal((await read({month:'2026-11'})).total,1);assert.deepEqual(await fingerprint(),before);
});
test('filters run before pagination, literal search and scoped invalid cursors',async()=>{
 assert.equal((await read({month:'2026-10',filter:'gbp-usd'})).total,3);
 const one=await read({month:'2026-10',filter:'eur-usd',q:'exact needle'});assert.equal(one.total,1);assert.equal(one.ideas[0].id,eur[54]);
 assert.equal((await read({month:'2026-10',q:'GBP/USD'})).total,3);assert.equal((await read({month:'2026-10',q:'%'})).total,0);
 assert.equal((await read({month:'2026-12'})).total,0);
 const first=await read({month:'2026-10'});
 for(const input of [{month:'2026-11',after:first.next},{month:'2026-10',q:'x',after:first.next},{month:'2026-10',after:'bad'},{month:'2026-10',filter:'not-an-instrument'},{month:'2026-10',q:'x'.repeat(201)}])await assert.rejects(read(input),e=>e.status===400);
 // A conflicting JSON membership alone is insufficient.
 await db.pool.query("update position_dashboards set content=jsonb_set(content,'{idea,months}','[\"2026-10\",\"2026-12\"]') where id=$1",[eur[0]]);
 assert.equal((await read({month:'2026-12'})).total,0);
});
test('HTTP owner boundary, guest DTO unchanged, expired session and GET has no writes/jobs',async()=>{
 const before=await fingerprint();const owner=await request('view=owner-overview&month=2026-10&filter=gbp-usd');assert.equal(owner.status,200);assert.match(owner.headers.get('cache-control'),/no-store/);assert.equal((await owner.json()).ideas.length,3);
 for(const cookie of ['', 'mr_owner=forged']){const denied=await request('view=owner-overview&month=2026-10',cookie);assert.equal(denied.status,403);assert(!JSON.stringify(await denied.json()).includes(hidden));}
 const guest=await request('month=2026-10','');const dto=await guest.json();assert.equal(dto.owner,false);assert(!('ideas' in dto));assert(dto.instruments.every(i=>!('summaryVersion' in i)));
 const detail=await request('instrument=eur-usd&month=2026-10','');const d=await detail.json();assert(!d.ideas.some(i=>i.id===hidden));assert(!JSON.stringify(d).includes('932.17'));
 assert.deepEqual(await fingerprint(),before);
 await db.pool.query("update owner_sessions set expires_at=clock_timestamp()-interval '1 second' where token_hash=$1",[digest(token)]);
 assert.equal((await request('view=owner-overview&month=2026-10')).status,403);
});
test('overview carries only bounded current author fields; mixed originals switch language without writes or AI',async()=>{
 const {authorText}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
 const cases=[
  {sourceLanguage:'ru',revision:3,translation:{sourceRevision:3,targetLanguage:'en',fields:{title:'English title',thought:'English thought '.repeat(150),privateAmount:'HIDDEN_TRANSLATION_FIELD'}}},
  {sourceLanguage:'en',revision:4,translation:{sourceRevision:4,targetLanguage:'ru',fields:{title:'Русский заголовок',thought:'Русская мысль '.repeat(150)}}},
  {sourceLanguage:'ru',revision:5,translation:{sourceRevision:4,targetLanguage:'en',fields:{title:'Old English',thought:'Old thought'}}},
  {sourceLanguage:'en',revision:1},
  {sourceLanguage:'ru',revision:2,translation:{sourceRevision:2,targetLanguage:'en',fields:{title:'Title only'}}},
  {sourceLanguage:'ru',revision:1,translation:{sourceRevision:1,targetLanguage:'ru',fields:{title:'Wrong target',thought:'Wrong target'}}},
 ];
 const ids=[];
 for(const [n,meta] of cases.entries()){
  const id=await seed('eur-usd','2026-09',n);ids.push(id);
  const {rows:[r]}=await db.pool.query('select content from position_dashboards where id=$1',[id]);Object.assign(r.content.idea,meta,{title:meta.sourceLanguage==='ru'?'Русский оригинал '+n:'English original '+n,thought:meta.sourceLanguage==='ru'?'Исходная мысль '+n:'Original thought '+n});
  await db.pool.query('update position_dashboards set content=$2 where id=$1',[id,r.content]);
 }
 token=randomBytes(32).toString('base64url');await db.pool.query("insert into owner_sessions(token_hash,credential_hash,expires_at) values($1,$2,clock_timestamp()+interval '1 day')",[digest(token),digest(credential)]);
 const before=await fingerprint(),response=await request('view=owner-overview&month=2026-09'),page=await response.json();assert.equal(response.status,200);assert.equal(page.total,cases.length);
 const items=ids.map(id=>page.ideas.find(i=>i.id===id)),view=(i,en,key)=>authorText(i,key==='title'?i.title:i.excerpt,key,en);
 assert.equal(view(items[0],true,'title').text,'English title');assert.match(view(items[0],true,'thought').text,/English thought/);assert.equal(items[0].translation.fields.thought.length,320);assert.equal(view(items[0],false,'title').text,'Русский оригинал 0');
 assert.equal(view(items[1],false,'title').text,'Русский заголовок');assert.match(view(items[1],false,'thought').text,/Русская мысль/);assert.equal(view(items[1],true,'title').text,'English original 1');
 for(const key of ['title','thought'])assert.equal(view(items[2],true,key).status,'stale');assert.equal(view(items[3],false,'title').status,'missing');assert.equal(view(items[4],true,'title').text,'Title only');assert.equal(view(items[4],true,'thought').status,'missing');assert.equal(view(items[5],true,'title').status,'missing');
 for(const i of items){const source=i.sourceLanguage;for(const english of [true,false,true,false]){view(i,english,'title');view(i,english,'thought');assert.equal(i.sourceLanguage,source);}}
 const bytes=JSON.stringify(page);assert(!bytes.includes('HIDDEN_TRANSLATION_FIELD'));for(const key of ['accountId','risk','history','translationHistory','images','content'])assert(!bytes.includes('"'+key+'"'));assert.deepEqual(await fingerprint(),before);
});
test('Open/Observing/Closed match manual execution, filtered totals and stable 50-item pages',async()=>{
 const {execution,observation}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
 const expected=new Map(),fixtures=[];
 for(let n=0;n<64;n++){
  const instrument=n%4===0?'gbp-usd':'eur-usd',id=await seed(instrument,'2026-08',n);
  const {rows:[row]}=await db.pool.query('select content from position_dashboards where id=$1',[id]),i=row.content.idea,e=i.entries[0],at='2026-08-03T10:00:00Z';
  const end=()=>{i.observation={state:'completed',reason:'finished',at,completionId:randomUUID()};};
  const close=(percent)=>i.followUps.push({id:randomUUID(),ideaId:id,entryId:e.id,at,change:{kind:'close',percent,price:1.09,reason:'manual',resultR:null},note:'Recorded close',images:[]});
  switch(n%10){
   case 0:i.entries=[];break; // legacy no state, no entry
   case 1:i.entries=[];end();break;
   case 2:break; // an entry with no recorded close
   case 3:end();break; // completion cannot override an open remainder
   case 4:close(40);end();break;
   case 5:close(40);close(60);break; // full close does not complete observation
   case 6:close(100);end();break;
   case 7:i.removedEntries=[{entry:e,followUps:[]}];i.entries=[];end();break;
   case 8:i.entries=[];i.followUps.push({id:randomUUID(),at,change:{kind:'cancel'},entryId:null});break;
   case 9:i.entries=[];i.followUps.push({id:randomUUID(),at,change:{kind:'cancel'},entryId:null});i.observation={state:'watching',at:'2026-08-04T10:00:00Z'};break;
  }
  if(n===12){close(100);i.entries.push({...e,id:randomUUID()});} // another entry remains
  if(n===22){close(99.9999999);} // execution rounds remaining to zero
  if(n===32){close(99.999999);} // smallest positive recorded remainder
  if(n===42){close(99.9999995);} // exact JS rounding boundary
  await db.pool.query('update position_dashboards set content=$2 where id=$1',[id,row.content]);
  const group=i.entries.some(e=>execution(e,i.followUps).remaining>0)?'open':observation(i)?.state==='completed'?'closed':'observing';expected.set(id,group);fixtures.push({id,instrument,group});
 }
 const before=await fingerprint();let sqlCalls=0;
 const a=await read({month:'2026-08'},(...args)=>{if(String(args[0]).includes('position_dashboards'))sqlCalls++;return db.pool.query(...args);}) /* ideas and closes in one statement; account sizes are a separate small read */,b=await read({month:'2026-08',after:a.next});assert.equal(sqlCalls,1);assert.equal(a.total,64);assert.equal(a.ideas.length,50);assert.equal(b.ideas.length,14);assert.equal(b.next,null);
 assert.equal(new Set([...a.ideas,...b.ideas].map(i=>i.id)).size,64);assert.deepEqual(a.groupTotals,b.groupTotals);assert.equal(Object.values(a.groupTotals).reduce((n,v)=>n+v,0),64);
 for(const item of [...a.ideas,...b.ideas])assert.equal(item.group,expected.get(item.id),item.id);
 for(const group of ['open','observing','closed'])assert.equal(a.groupTotals[group],fixtures.filter(f=>f.group===group).length);
 const filtered=await read({month:'2026-08',filter:'gbp-usd',q:'Observation'});assert.equal(filtered.total,16);assert.equal(filtered.next,null);
 for(const group of ['open','observing','closed'])assert.equal(filtered.groupTotals[group],fixtures.filter(f=>f.group===group&&f.instrument==='gbp-usd').length);
 const empty=await read({month:'2026-08',q:'missing needle'});assert.deepEqual(empty.groupTotals,{open:0,observing:0,closed:0});
 const completed=await read({month:'2026-08',observation:'completed'});assert(completed.groupTotals.open>0);assert.equal(completed.groupTotals.observing,0);
 assert.deepEqual(await fingerprint(),before);
});
