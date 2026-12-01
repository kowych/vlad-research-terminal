// Full save path for the Notion → draft → update review (2026-11-30). Guarded 55432 only; not in the check:db list.
// Run: PILOT_TEST_RUNTIME=<runtime> node scripts/test-db.mjs run node tests/journal/notion-update-path.integration.mjs
// No Notion, AI, provider, publication worker or network: fetch is blocked; applyNotionDraft is called directly, so the route's
// post-commit actions are exercised once through the route (R1): the translation worker starts but cannot call AI
// (checkEnvironment forces OPENAI_API_KEY='', and the call refuses keys without 'sk-'); RESEARCH_PUBLIC_DEPLOY is not 1.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {sourceUrl,moduleUrl} from '../research/runtime.mjs';

const db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;
globalThis.fetch=async()=>{throw Error('External network forbidden');};
const load=f=>import(moduleUrl(sourceUrl(f)));
const {captureNotionSource,readNotionImport,readNotionSource}=await load('lib/journal/notion-import.server.ts');
const {applyNotionDraft}=await load('lib/journal/notion-apply.server.ts');
const {journalCommand}=await load('lib/journal/repository.server.ts');
const {journalMonth}=await load('lib/journal/model.ts');
const rejects=(work,status,message)=>assert.rejects(work,e=>e.status===status&&(!message||message.test(e.message)));
const results=[];const check=async(name,work)=>{await work();results.push(name);};
const ideaAt=new Date(Date.now()-120000).toISOString(),updateAt=new Date(Date.now()+120000).toISOString();
const idea=async(instrument,{direction='LONG',sourceLanguage='en',isPublic=false,at=ideaAt}={})=>{
 const id=randomUUID();
 return journalCommand({action:'create',instrumentId:instrument,month:journalMonth(at),requestKey:id,input:{id,title:'Idea '+instrument,thought:'Original English thesis for '+instrument,at,direction,sourceLanguage,invalidationLevel:1.08,images:[],isPublic}});
};
const draftFor=async(markdown,instrument)=>{const page=randomUUID();await captureNotionSource(page,'Notion note',markdown,updateAt);return {page,draft:(await readNotionImport(page)).drafts.find(d=>d.instrument===instrument)};};
const update=(current,thought,extra={})=>({action:'update',target:current.idea.id,targetVersion:current.version,publicUpdate:current.idea.isPublic===true,instrumentId:current.idea.instrumentId??'eur-usd',input:{thought,at:updateAt,sourceLanguage:'ru',images:[]},...extra});
const stable=i=>({title:i.title,thought:i.thought,direction:i.direction,at:i.at,sourceLanguage:i.sourceLanguage,invalidationLevel:i.invalidationLevel,entries:i.entries,isPublic:i.isPublic,months:i.months});
const followUps=async id=>(await db.pool.query("select jsonb_array_length(content->'idea'->'followUps') n,version from position_dashboards where id=$1",[id])).rows[0];
try {
 // Working 5432 has no MT5 unique-active index; exercise the application guard as the running build does.
 await db.pool.query('drop index if exists journal_one_active_instrument');
 const eurUsd=await idea('eur-usd'),eurGbp=await idea('eur-gbp',{direction:'SHORT'});
 const md='## Общее\nРынок в risk-off, доллар сильный.\n## EUR/USD\nLONG. Жду ретест 1.0950, стоп 1.0900.\n## EUR/GBP\nSHORT. Вход 0.8400.';
 const {page,draft}=await draftFor(md,'eur-usd');

 await check('P1 draft bound to eur-usd only; general section kept in full source',async()=>{
  assert.equal(draft.instrument,'eur-usd');assert(!/0\.84|risk-off/.test(draft.thought));
  assert((await readNotionSource(page)).markdown.includes('Рынок в risk-off'));
 });
 await check('P2 target from another pair is refused and nothing is written',async()=>{
  const before=await followUps(eurUsd.idea.id);
  await rejects(applyNotionDraft(draft,{...update(eurUsd,'x'),target:eurGbp.idea.id,targetVersion:eurGbp.version},[]),409);
  assert.deepEqual(await followUps(eurUsd.idea.id),before);assert.deepEqual((await followUps(eurGbp.idea.id)).n,0);
 });
 await check('P3 instrument different from the draft is refused',async()=>{
  await rejects(applyNotionDraft(draft,{...update(eurUsd,'x'),instrumentId:'eur-gbp'},[]),400);
 });
 await check('P5 stale version and wrong visibility are refused',async()=>{
  await rejects(applyNotionDraft(draft,{...update(eurUsd,'x'),targetVersion:eurUsd.version+5},[]),409);
  await rejects(applyNotionDraft(draft,{...update(eurUsd,'x'),publicUpdate:true},[]),409);
 });
 const note='Апдейт: ретест не случился, жду закрытия H4 выше 1.0950.';
 const command=update(eurUsd,note);
 const saved=await applyNotionDraft(draft,command,[]);
 await check('P4/L1 one RU note on an EN idea; idea parameters unchanged',async()=>{
  assert.deepEqual(stable(saved.idea),stable(eurUsd.idea));
  const [event]=saved.idea.followUps;assert.equal(saved.idea.followUps.length,1);
  assert.deepEqual([event.change.kind,event.note,event.sourceLanguage,event.entryId],['note',note,'ru',null]);
  assert.equal(saved.idea.sourceLanguage,'en');
 });
 await check('P6 repeat returns the same result without a duplicate; changed content is refused',async()=>{
  const before=await followUps(eurUsd.idea.id);
  assert.deepEqual(await applyNotionDraft(draft,command,[]),JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(await followUps(eurUsd.idea.id),before);assert.equal(before.n,1);
  await rejects(applyNotionDraft(draft,update(eurUsd,note+' changed'),[]),409);
 });
 await check('L3 manual language choice is stored as chosen for mixed text',async()=>{
  const gbpUsd=await idea('gbp-usd',{sourceLanguage:'ru'});
  const {draft:mixed}=await draftFor('## GBP/USD\nLONG. Waiting for the retest, потом решу.','gbp-usd');
  const done=await applyNotionDraft(mixed,{...update(gbpUsd,'Waiting for the retest, потом решу.',{instrumentId:'gbp-usd'}),input:{thought:'Waiting for the retest, потом решу.',at:updateAt,sourceLanguage:'en',images:[]}},[]);
  assert.equal(done.idea.followUps[0].sourceLanguage,'en');assert.equal(done.idea.sourceLanguage,'ru');
 });
 await check('T6 the server also rejects a note above 10,000 characters (editor limit is consistent)',async()=>{
  const audUsd=await idea('aud-usd');const {draft:long}=await draftFor('## AUD/USD\nLONG.','aud-usd');
  await rejects(applyNotionDraft(long,{...update(audUsd,'x'.repeat(10001),{instrumentId:'aud-usd'})},[]),400);
 });
 await check('M1 limit: an update in a month the idea was not continued into is refused with a Continue message',async()=>{
  const usdCad=await idea('usd-cad',{at:'2026-10-15T10:00:00.000Z'});
  const {draft:late}=await draftFor('## USD/CAD\nLONG.','usd-cad');
  await rejects(applyNotionDraft(late,update(usdCad,'Late note',{instrumentId:'usd-cad'}),[]),400,/Continue this analysis/);
 });
 await check('L4 a public Notion update requests static publication like an ordinary follow-up; each new update once',async()=>{
  const usdChf=await idea('usd-chf',{isPublic:true}),nzdUsd=await idea('nzd-usd',{isPublic:true});
  await db.pool.query("update journal_months set is_public=true where instrument_slug=any($1)",[['usd-chf','nzd-usd']]);
  const fresh=async i=>({idea:i.idea,version:(await followUps(i.idea.id)).version});
  const ordinary=await journalCommand({action:'followup',ideaId:usdChf.idea.id,version:(await fresh(usdChf)).version,requestKey:randomUUID(),input:{id:randomUUID(),entryId:null,change:{kind:'note'},note:'Public note',at:updateAt,sourceLanguage:'en',images:[]}});
  const {draft:pub}=await draftFor('## NZD/USD\nLONG.','nzd-usd');
  const viaNotion=await applyNotionDraft(pub,update(await fresh(nzdUsd),'Public note',{instrumentId:'nzd-usd',publicUpdate:true}),[]);
  // Owner decision 2026-11-30: a public Notion update is published like an ordinary one.
  assert.deepEqual([ordinary.publicationRequested,viaNotion.publicationRequested],[true,true]);
  const before=(await db.pool.query("select payload from fx_tracker_cache where key='public:request'")).rows[0].payload.revision;
  const {draft:again}=await draftFor('## NZD/USD\nLONG. Ещё одна мысль.','nzd-usd');
  await applyNotionDraft(again,update(await fresh(nzdUsd),'Second public note',{instrumentId:'nzd-usd',publicUpdate:true}),[]);
  assert.equal((await db.pool.query("select payload from fx_tracker_cache where key='public:request'")).rows[0].payload.revision,before+1);
 });
 await check('L4b private update of a private idea requests no publication',async()=>{
  const {draft:priv}=await draftFor('## EUR/USD\nLONG. Приватно.','eur-usd');
  const current=await followUps(eurUsd.idea.id);
  const done=await applyNotionDraft(priv,update({idea:eurUsd.idea,version:current.version},'Private note'),[]);
  assert.equal(done.publicationRequested,false);
 });
 await check('L4c replacing a public observing idea carries the completion publication to the route',async()=>{
  const usdJpy=await idea('usd-jpy',{isPublic:true});
  await db.pool.query("update journal_months set is_public=true where instrument_slug='usd-jpy'");
  const {draft:next}=await draftFor('## USD/JPY\nSHORT. Новый план.','usd-jpy');
  const replaced=await applyNotionDraft(next,{action:'replace',target:usdJpy.idea.id,targetVersion:usdJpy.version,instrumentId:'usd-jpy',input:{title:'Replacement',thought:'Новый план.',at:updateAt,direction:'SHORT',sourceLanguage:'ru',invalidationLevel:null,images:[]}},[]);
  assert.equal(replaced.idea.isPublic,false);assert.equal(replaced.publicationRequested,true);
 });
 await check('R1 route queues translation for the saved update record, like an ordinary save',async()=>{
  process.env.NOTION_JOURNAL_IMPORT_ENABLED='1';process.env.POSITIONS_WRITES_ENABLED='1';process.env.OWNER_ORIGIN='http://127.0.0.1:9999';
  assert.equal(process.env.OPENAI_API_KEY,'');assert.notEqual(process.env.RESEARCH_PUBLIC_DEPLOY,'1');
  process.env.OWNER_PASSWORD_HASH='scrypt$'+'a'.repeat(32)+'$'+'b'.repeat(128);
  const token=randomBytes(32).toString('base64url'),digest=v=>createHash('sha256').update(v).digest('hex');
  await db.pool.query("insert into owner_sessions(token_hash,credential_hash,expires_at) values($1,$2,clock_timestamp()+interval '1 hour')",[digest(token),digest(process.env.OWNER_PASSWORD_HASH)]);
  const {POST}=await load('app/api/journal/notion/route.ts');
  const btcUsd=await idea('btc-usd');const {page:routePage,draft:routeDraft}=await draftFor('## BTC/USD\nLONG. Waiting for the retest.','btc-usd');
  const body=new FormData();body.set('command',JSON.stringify(update(btcUsd,'Waiting for the retest.',{instrumentId:'btc-usd'})));
  const response=await POST(new Request('http://127.0.0.1:9999/api/journal/notion?'+new URLSearchParams({page:routePage,draft:routeDraft.id}),{method:'POST',headers:{origin:'http://127.0.0.1:9999',cookie:'mr_owner='+token},body}));
  assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.idea.followUps[0].id,routeDraft.id);
  const {rows}=await db.pool.query("select payload->'target'->>'recordId' record,payload->'target'->>'id' idea from fx_tracker_cache where transport='author-translation'");
  assert.deepEqual(rows,[{record:routeDraft.id,idea:btcUsd.idea.id}]);
 });
 console.log('Notion update path: '+results.length+' checks PASS\n- '+results.join('\n- '));
} finally {
 await db.close(); // also ends the shared pool assigned to globalThis.macroPool
}
