import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID,createHash,randomBytes,scryptSync} from 'node:crypto';
import {readFile,writeFile,mkdir,cp,symlink,open} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {sourceRoot,sourceUrl,moduleUrl} from '../research/runtime.mjs';

const db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;
const realFetch=globalThis.fetch;
globalThis.fetch=async()=>{throw Error('External network forbidden');};
const load=f=>import(moduleUrl(sourceUrl(f)));
const {NOTION_JOURNAL_PAIRS,NOTION_QUEUE_FLAG:flag}=await load('lib/journal/notion-pairs.ts');
const {importNotionQueue,resendNotionSource,readNotionImports,readNotionImport,readNotionSource,captureNotionImport,captureNotionSource,chooseNotionInstrument,readUnmatchedNotionSources,readNotionIdeaLinks,notionItemResult}=await load('lib/journal/notion-import.server.ts');
const {journalInstrument,searchJournalInstruments,JOURNAL_INSTRUMENTS}=await load('lib/journal/instruments.ts');
const {notionDrafts}=await load('lib/journal/notion-import.ts');
const {applyNotionDraft,clearNotionDrafts}=await load('lib/journal/notion-apply.server.ts');
const {journalCommand,activeJournalIdeas,readJournal,readJournalFile,lockJournalInstrument}=await load('lib/journal/repository.server.ts');
const {journalBoardGroup}=await load('lib/journal/presentation.ts');
const {journalMonth}=await load('lib/journal/model.ts');
const {exportIdea,createPublicSnapshot}=await load('lib/public-site/export.server.ts');
const at=new Date(Date.now()+120000).toISOString(),month=journalMonth(at),previous=new Date(Date.now()-120000).toISOString();
const create=(instrument,extra={})=>{
 const id=randomUUID();return {action:'create',instrumentId:instrument,month,requestKey:id,input:{id,title:'Synthetic '+instrument,thought:'Synthetic thesis',at:previous,direction:'LONG',sourceLanguage:'en',invalidationLevel:null,images:[],isPublic:false,...extra}};
};
const asJson=v=>JSON.parse(JSON.stringify(v));
const failure=(work,status)=>assert.rejects(work,e=>e.status===status);
const pathFor=(page,draft)=>'/journal/notion?'+new URLSearchParams({page,...(draft?{draft}:{})});
const pad=(title,instrument,noteAt=at)=>captureNotionSource(randomUUID(),title,`### ${instrument}\nLONG. Wait for a clean retest. Entry 100, SL 99, TP 102.`,noteAt);
let child;
try {
 // The working schema lacks the isolated-only MT5 index. Exercise the application guard.
 await db.pool.query('drop index if exists journal_one_active_instrument');
 // Recreate the pre-075 state in this fresh fixture schema to exercise the actual backfill.
 await db.pool.query('drop table journal_notion_item_results,journal_notion_sources');
 const past='2026-11-28T11:00:00.000Z',thought='2026-11-28T12:00:00.000Z',runId=randomUUID(),fact='synthetic-price';
 const price={H4:{close:1.096,closedAt:past,availableAt:past,factId:fact}};
 const state={id:runId,finishedAt:past,status:'completed',snapshot:{asOf:{localFacts:past},sources:{[fact]:{id:fact}},instruments:Object.fromEntries(['eur-usd','eur-gbp','usd-chf'].map(id=>[id,{price,levels:[]}]))},result:{instruments:[]}};
 await db.pool.query("insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet,created_at) values($1,$2,'daily-ai-v1',$3,$1)",[past,createHash('sha256').update(runId).digest('hex'),{version:'daily-ai-v1',kind:'terminal',state}]);
 const legacyPage=randomUUID(),legacy=(await captureNotionImport(legacyPage,'Old WIP','### EUR/GBP\nLONG. Wait for a close. Entry 0.84, SL 0.83, TP 0.86.',thought,['EUR/GBP'])).drafts[0];
 const oldPage=randomUUID(),old=(await captureNotionImport(oldPage,'Old saved','### USD/CHF\nLONG. Wait. Entry 0.9, SL 0.89, TP 0.92.',thought,['USD/CHF'])).drafts[0];
 const legacySaved={...create('usd-chf'),requestKey:old.id};legacySaved.input.id=old.id;
 const legacyIdea=await journalCommand(legacySaved);
 await db.pool.query(await readFile(sourceUrl('database/migrations/075_notion_journal_sources.sql'),'utf8'));
 await db.pool.query(await readFile(sourceUrl('database/migrations/076_notion_source_skip.sql'),'utf8'));
 await db.pool.query(await readFile(sourceUrl('database/migrations/077_notion_resend_submissions.sql'),'utf8'));
 await db.pool.query(await readFile(sourceUrl('database/migrations/078_notion_card_size.sql'),'utf8'));
 assert.equal((await notionItemResult(old.id)).id,legacyIdea.idea.id);
 assert((await readNotionImports()).some(r=>r.draft.id===legacy.id));
 assert(!(await readNotionImports()).some(r=>r.draft.id===old.id));

 assert.deepEqual(NOTION_JOURNAL_PAIRS.map(p=>p.id),JOURNAL_INSTRUMENTS.map(i=>i.id));assert.equal(NOTION_JOURNAL_PAIRS.length,24);
 assert(['aud-jpy','eur-aud','eur-gbp','eth-usd','wti-crude'].every(id=>NOTION_JOURNAL_PAIRS.some(p=>p.id===id)));
 for(const label of ['NAS100','Nasdaq','Nasdaq 100','Насдак','US100']){
  assert.equal(journalInstrument(label)?.id,'nas100');
  assert(searchJournalInstruments(label).some(i=>i.id==='nas100'));
  assert.equal(notionDrafts('test','### '+label+'\nLONG. Entry 20000')[0]?.instrument,'nas100');
 }
 for(const label of ['Nasdaq Composite','QQQ','NQ'])assert(!notionDrafts('test','### '+label+'\nLONG. Entry 20000').some(i=>i.instrument==='nas100'));
 assert(!(await readFile(sourceUrl('data/daily-scope.json'),'utf8')).includes('nas100'));

 const page=randomUUID(),mixed=randomUUID(),unknown=randomUUID();
 const full='Opening paragraph.\n### EUR/USD\nLONG. Wait for a fresh retest. Entry 1.096, SL 1.094, TP 1.100.\n### Nasdaq 100\nLONG. Wait for a close. Entry 20000, SL 19950, TP 20100.\n### DXY\nKeep this outside the Journal list.';
 let md=full,reads=0,failAck=true,pending=true,deliveries=0;const answers=[];
 const config={source:randomUUID(),token:'fixture',appOrigin:'http://127.0.0.1:3223'};
 const transport=async(url,init)=>{
  if(url.endsWith('/query'))return Response.json({results:pending&&JSON.parse(init.body).filter.property===flag?[{id:page,properties:{[flag]:{checkbox:true},Name:{type:'title',title:[{plain_text:'Synthetic multi-pair note'}]},'Время мысли':{date:{start:thought}}}}]:[]});
  if(init.method==='PATCH'){deliveries++;const body=JSON.parse(init.body);assert.equal(body.properties[flag].checkbox,false);answers.push(body.properties['Ответ Research'].rich_text[0].text.content);if(failAck)return new Response(null,{status:503});pending=false;return Response.json({});}
  if(url.endsWith('/markdown')){reads++;return Response.json({markdown:md});}
  return Response.json({properties:{[flag]:{type:'checkbox'},'Ответ Research':{type:'rich_text'}}});
 };
 assert.equal((await importNotionQueue(config,transport)).failures,1);
 const captured=await readNotionImport(page),source=await readNotionSource(page);
 assert.equal(source.markdown,full);assert.deepEqual(captured.drafts.map(d=>d.instrument).sort(),['eur-usd','nas100']);
 failAck=false;await importNotionQueue(config,transport);assert.equal(reads,2);assert.equal(deliveries,2);
 assert.deepEqual(answers,['Получено','Без изменений с прошлой отправки']);
 assert.deepEqual(await readNotionSource(page),source);
 const eur=captured.drafts.find(d=>d.instrument==='eur-usd'),nas=captured.drafts.find(d=>d.instrument==='nas100');
 assert.equal(eur.daily.runId,runId);assert.equal(nas.daily,null);
 await captureNotionSource(mixed,'Ambiguous','### Nasdaq Composite\nNot clearly NAS100.\n### NQ\nNo equivalent should be invented.',null);
 await captureNotionSource(unknown,'No pair','General thoughts and no symbol.',null);
 assert.deepEqual((await readUnmatchedNotionSources()).map(s=>s.page_id).sort(),[mixed,unknown].sort());
 const manual=(await chooseNotionInstrument(mixed,'nas100'));assert.equal(manual.thought,'');assert.equal(manual.at,null);
 assert.deepEqual(await chooseNotionInstrument(mixed,'nas100'),manual);
 assert.equal(await chooseNotionInstrument(mixed,'dxy'),null);
 assert.deepEqual(await applyNotionDraft(manual,{action:'skip',instrumentId:'nas100'},[]),{skipped:true});
 assert(!(await readNotionImports()).some(r=>r.draft.id===manual.id));
 await failure(applyNotionDraft(manual,create('nas100'),[]),409);

 const skipped=(await captureNotionImport(oldPage,'Old saved','### XAG/USD\nSHORT. Previous silver note.',thought,['XAG/USD'])).drafts.find(d=>d.instrument==='xag-usd');
 await applyNotionDraft(skipped,{action:'skip',instrumentId:'xag-usd'},[]);
 const imports=async id=>(await db.pool.query('select * from journal_notion_imports where page_id=$1 order by instrument',[id])).rows;
 const receipts=async()=>(await db.pool.query('select * from journal_notion_item_results where draft_id=any($1::uuid[]) order by draft_id',[[old.id,skipped.id]])).rows;
 const priorPending=await imports(legacyPage),priorApplied=await imports(oldPage),priorReceipts=await receipts();
 assert.equal(legacy.daily.runId,runId);assert.equal(old.daily.runId,runId);
 const incoming=new Map([
  [legacyPage,'Full original paragraph.\n### EUR/GBP\nSHORT. Entry 0.8, SL 0.82, TP 0.76.\n### NAS100\nLONG. Wait for a close.'],
  [oldPage,'Full thesis from the archived note.\n### USD/CHF\nSHORT. Rewritten after prior import.\n### XAG/USD\nLONG. Already skipped.\n### XAU/USD\nLONG. New section.'],
 ]);
 const patches=[],contents=[];
 const legacyTransport=async(url,init)=>{
  if(url.endsWith('/query'))return Response.json({results:JSON.parse(init.body).filter.property===flag?[...incoming.keys()].map(id=>({id,properties:{[flag]:{checkbox:true},'Время мысли':{date:{start:thought}}}})):[]});
  const id=new URL(url).pathname.split('/')[3];
  if(url.endsWith('/markdown')){contents.push(id);return Response.json({markdown:incoming.get(id)});}
  if(init.method==='PATCH'){
   assert(await readNotionSource(id),'cannot acknowledge before source is committed');
   assert.equal(JSON.parse(init.body).properties[flag].checkbox,false);patches.push(id);return Response.json({});
  }
  return Response.json({properties:{[flag]:{type:'checkbox'}}});
 };
 // Fail a new item after the source insert so the fixture checks rollback as well as the lack of ACK.
 await db.pool.query("alter table journal_notion_imports add constraint fixture_reject_new_xau check (instrument <> 'xau-usd')");
 assert.deepEqual(await importNotionQueue(config,legacyTransport),{attempted:2,failures:1});
 assert.deepEqual(patches,[legacyPage]);
 assert.equal(await readNotionSource(oldPage),null);
 assert.deepEqual(await imports(oldPage),priorApplied);
 assert.deepEqual(await receipts(),priorReceipts);
 await db.pool.query('alter table journal_notion_imports drop constraint fixture_reject_new_xau');
 assert.deepEqual(await importNotionQueue(config,legacyTransport),{attempted:2,failures:0});
 assert.deepEqual(patches,[legacyPage,legacyPage,oldPage]);
 assert.deepEqual(contents,[legacyPage,oldPage,legacyPage,oldPage]);
 const sources=await Promise.all([...incoming.keys()].map(id=>readNotionSource(id)));
 assert.deepEqual(sources.map(s=>s.markdown),[...incoming.values()]);
 const pendingItems=await imports(legacyPage),appliedItems=await imports(oldPage);
 assert.deepEqual(pendingItems.filter(i=>i.instrument==='eur-gbp'),priorPending);
 assert.deepEqual(appliedItems.filter(i=>i.instrument!=='xau-usd'),priorApplied);
 assert.deepEqual(pendingItems.map(i=>i.instrument),['eur-gbp','nas100']);
 assert.deepEqual(appliedItems.map(i=>i.instrument),['usd-chf','xag-usd','xau-usd']);
 assert.deepEqual(await receipts(),priorReceipts);
 const queue=(await readNotionImports()).map(row=>row.draft.id);
 assert(queue.includes(legacy.id));assert(!queue.includes(old.id));assert(!queue.includes(skipped.id));
 incoming.set(legacyPage,'Edited after capture');incoming.set(oldPage,'Also edited after capture');
 assert.deepEqual(await importNotionQueue(config,legacyTransport),{attempted:2,failures:0});
 // Text without pair sections: both pages are re-read, a new version is kept, no draft is added.
 assert.deepEqual(contents,[legacyPage,oldPage,legacyPage,oldPage,legacyPage,oldPage]);
 assert.deepEqual((await Promise.all([...incoming.keys()].map(id=>readNotionSource(id)))).map(s=>[s.markdown,s.submission]),[...incoming.values()].map(m=>[m,2]));
 assert.deepEqual(await imports(legacyPage),pendingItems);assert.deepEqual(await imports(oldPage),appliedItems);
 assert.deepEqual(await receipts(),priorReceipts);

 // Owner decision 2026-12-02: the agent appends to one daily card, so a resend drafts only new or rewritten sections.
 const daily=randomUUID(),first='### EUR/USD\nSHORT. Entry 1.10, SL 1.11, TP 1.08.\n### NAS100\nLONG. Morning plan.\n### EUR/AUD\nLONG. Morning view.';
 await captureNotionSource(daily,'Daily card',first,thought);
 const morning=(await readNotionImport(daily)).drafts;
 assert.deepEqual(morning.map(d=>d.instrument).sort(),['eur-aud','eur-usd','nas100']);
 assert.equal(await resendNotionSource(daily,'Daily card',first),'unchanged');
 const second=first+'\n### NAS100 · Update 15:40\nLONG. Buy limit on continuation.\n### GBP/USD\nSHORT. New pair.';
 assert.equal(await resendNotionSource(daily,'Daily card',second),2);
 const afterSecond=(await readNotionImport(daily)).drafts,added=afterSecond.filter(d=>!morning.some(m=>m.id===d.id));
 assert.deepEqual(afterSecond.filter(d=>morning.some(m=>m.id===d.id)),morning);
 assert.deepEqual(added.map(d=>d.instrument).sort(),['gbp-usd','nas100']);
 const nasLater=added.find(d=>d.instrument==='nas100');
 assert.equal(nasLater.thought,'LONG. Buy limit on continuation.');
 assert(nasLater.issues.some(i=>i.startsWith('Time is when Research'))&&!nasLater.issues.some(i=>i.startsWith('This section changed')));
 assert.notEqual(nasLater.at,null);
 const dailySource=await readNotionSource(daily);assert.equal(dailySource.markdown,second);assert.equal(dailySource.submission,2);
 assert.deepEqual((await db.pool.query('select submission,markdown from journal_notion_source_versions where page_id=$1 order by submission',[daily])).rows.map(v=>[v.submission,v.markdown]),[[1,first],[2,second]]);
 const third=second.replace('Entry 1.10, SL 1.11, TP 1.08.','Entry 1.09, SL 1.10, TP 1.07.');
 assert.equal(await resendNotionSource(daily,'Daily card',third),1);
 const eurLater=(await readNotionImport(daily)).drafts.find(d=>d.instrument==='eur-usd'&&!morning.some(m=>m.id===d.id));
 assert(eurLater.issues.some(i=>i.startsWith('This section changed')));assert.equal(eurLater.entry.value,1.09);
 assert.equal(await resendNotionSource(daily,'Daily card','| Pair | Bias | Plan |\n|---|---|---|\n| GBP/USD | SHORT | Only the row changed |\n'+third),0);
 assert.equal((await readNotionImport(daily)).drafts.length,6);
 assert.equal(await resendNotionSource(randomUUID(),'Unknown','### EUR/USD\nLONG.'),null);
 // A real daily card outgrew 64 KB (2 Dec 2026): a long Cyrillic resend is kept, an oversized or empty one names its reason.
 const long=third+'\n### AUD/JPY\nLONG. '+'Синтетический длинный текст. '.repeat(2600);
 assert(Buffer.byteLength(long)>65536&&Buffer.byteLength(long)<262144);
 assert.equal(await resendNotionSource(daily,'Daily card',long),1);
 assert.equal((await readNotionSource(daily)).submission,5);
 await assert.rejects(resendNotionSource(daily,'Daily card','x'.repeat(262145)),/Notion text is 257 KB, over the 256 KB limit/);
 await assert.rejects(resendNotionSource(daily,'Daily card',' \n'),/Notion text is empty/);

 const nasCmd=create('nas100'),saved=await applyNotionDraft(nas,nasCmd,[]);
 assert.deepEqual(await applyNotionDraft(nas,nasCmd,[]),asJson(saved));
 assert.equal((await readJournal('nas100',month,true)).ideas[0].id,nas.id);
 assert.equal(saved.idea.isPublic,false);
 const nextPage=randomUUID();await captureNotionSource(nextPage,'Later NAS100 note','### NAS100\nWaiting.',thought);
 assert.notEqual((await readNotionImport(nextPage)).drafts[0].id,nas.id);

 const pub=await journalCommand(create('eur-usd',{isPublic:true}));
 const fileId=randomUUID(),bytes=Buffer.from('89504e470d0a1a0a','hex'),uploads=[{id:fileId,bytes}];
 const command={action:'update',target:pub.idea.id,targetVersion:pub.version,publicUpdate:true,instrumentId:'eur-usd',input:{thought:'Explicit public update',at,sourceLanguage:'en',images:[{id:fileId,name:'chart.png'}]}};
 await failure(applyNotionDraft(eur,{...command,publicUpdate:false},uploads),409);
 await failure(applyNotionDraft(eur,{...command,targetVersion:99},uploads),409);
 await failure(applyNotionDraft(eur,{...command,input:{...command.input,at:thought}},uploads),400);
 assert((await readNotionImports()).some(r=>r.draft.id===eur.id));
 const pendingPublication=(await db.pool.query("select payload from fx_tracker_cache where key='public:request'")).rows;
 const updated=await applyNotionDraft(eur,command,uploads),event=updated.idea.followUps[0];
 assert.deepEqual(await applyNotionDraft(eur,command,uploads),asJson(updated));
 await failure(applyNotionDraft(eur,{...command,input:{...command.input,thought:'changed'}},uploads),409);
 assert.equal(updated.idea.thought,pub.idea.thought);assert.equal(updated.idea.direction,pub.idea.direction);
 assert.equal(event.note,'Explicit public update');assert.equal(event.images[0].publication.approved,false);
 assert.equal((await readJournal('eur-usd',month,false)).ideas[0].followUps[0].note,event.note);
 assert.equal(exportIdea(updated.idea,[month]).followUps[0].images.length,0);
 assert.equal((await readNotionImport(page)).drafts.find(d=>d.id===eur.id).daily.runId,runId);
 assert((await readNotionIdeaLinks([pub.idea.id]))[event.id].includes(eur.id));assert.equal((await notionItemResult(eur.id)).followup_id,eur.id);
 assert(await readJournalFile(fileId,true));
 const exportResult=await createPublicSnapshot(db.pool,new Date(),async()=>{throw Error('Unapproved media must not export');});
 assert(!JSON.stringify(exportResult).includes('journal/notion'));

 const oldIdea=await journalCommand(create('gbp-usd')),replacePage=randomUUID();
 await captureNotionSource(replacePage,'Replace observing','### GBP/USD\nLONG. Waiting for close.',thought);
 const replaceDraft=(await readNotionImport(replacePage)).drafts[0],replacement={...create('gbp-usd'),action:'replace',target:oldIdea.idea.id,targetVersion:1};
 await failure(applyNotionDraft(replaceDraft,{...replacement,input:{...replacement.input,images:[{id:fileId,name:'invalid.png'}]}},[{id:fileId,bytes:Buffer.from('bad')}]),400);
 assert.equal((await activeJournalIdeas('gbp-usd'))[0].id,oldIdea.idea.id);assert.equal(await notionItemResult(replaceDraft.id),null);
 const replaced=await applyNotionDraft(replaceDraft,replacement,[]);
 assert.equal((await activeJournalIdeas('gbp-usd'))[0].id,replaced.idea.id);
 assert.equal(journalBoardGroup((await readJournal('gbp-usd',month,true)).ideas.find(i=>i.id===oldIdea.idea.id)),'closed');
 await failure(journalCommand({action:'observation-resume',ideaId:oldIdea.idea.id,version:2,requestKey:randomUUID(),input:{}}),409);

 const pvt=await journalCommand(create('usd-jpy'));
 const entered=await journalCommand({action:'entry',ideaId:pvt.idea.id,version:1,requestKey:randomUUID(),input:{id:randomUUID(),at,pattern:{kind:'standard',code:'Flag'},sourceLanguage:'en',price:100,initialStop:99,initialTargets:[102],images:[],accountId:'personal',risk:null,expectedRR:null}});
 const openPage=randomUUID();await captureNotionSource(openPage,'Open idea follow-up','### USD/JPY\nLONG. Wait for a close.',thought);
 const openDraft=(await readNotionImport(openPage)).drafts[0];
 await failure(applyNotionDraft(openDraft,{...create('usd-jpy'),action:'replace',target:pvt.idea.id,targetVersion:entered.version},[]),409);
 const privateUpdated=await applyNotionDraft(openDraft,{...command,target:pvt.idea.id,targetVersion:entered.version,publicUpdate:false,instrumentId:'usd-jpy',input:{...command.input,images:[]}},[]);
 assert.equal(privateUpdated.idea.isPublic,false);assert.equal((await readJournal('usd-jpy',month,false)).ideas.length,0);
 assert.equal((await activeJournalIdeas('usd-jpy'))[0].group,'open');

 const racePage=randomUUID();await captureNotionSource(racePage,'Race','### USD/CAD\nLONG. Wait for a close.',thought);
 const race=(await readNotionImport(racePage)).drafts[0];
 const outcomes=await Promise.allSettled([journalCommand(create('usd-cad')),applyNotionDraft(race,create('usd-cad'),[])]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
 assert.equal((await activeJournalIdeas('usd-cad')).length,1);
 assert.equal((await db.pool.query('select count(*)::int n from position_attachments where id=$1',[fileId])).rows[0].n,1);
 // Owner decision 2026-11-30: the explicit public update requests static publication once, like an ordinary save; the repeat does not.
 assert.equal((await db.pool.query("select payload from fx_tracker_cache where key='public:request'")).rows[0].payload.revision,(pendingPublication[0]?.payload.revision??0)+1);
 // applyNotionDraft is called directly here; translation is queued by the route after commit (notion-update-path.integration.mjs R1).
 assert.equal((await db.pool.query("select count(*)::int n from fx_tracker_cache where transport='author-translation'")).rows[0].n,0);
 console.log('PASS source/ACK/dedupe/NAS100/legacy/skip/private and explicit public update/receipt/image approval/rollback/Open/concurrency');

 const noPair=randomUUID(),parallelPage=randomUUID(),chosenBeforeClear=randomUUID();
 await captureNotionSource(noPair,'Unmatched note','Keep the entire original note.',thought);
 await captureNotionSource(chosenBeforeClear,'Chosen while clearing','A note receiving a manual choice.',thought);
 await captureNotionSource(parallelPage,'Parallel save','### BTC/USD\nLONG. Synthetic entry.',thought);
 const parallel=(await readNotionImport(parallelPage)).drafts[0];
 const frozenPending=await imports(legacyPage),frozenSource=await readNotionSource(noPair);
 const frozenIdea=(await readJournal('eur-usd',month,true)).ideas.find(idea=>idea.id===pub.idea.id);
 const frozenResults=await receipts();
 const draftIds=[legacy.id,parallel.id,old.id,skipped.id],sourceIds=[noPair,chosenBeforeClear];
 await db.pool.query('alter table journal_notion_sources add constraint fixture_reject_skip check (skipped_at is null)');
 await assert.rejects(clearNotionDrafts(draftIds,sourceIds),{code:'23514'});
 assert.equal(await notionItemResult(legacy.id),null);
 assert.equal(await notionItemResult(parallel.id),null);
 assert.deepEqual(await readNotionSource(noPair),frozenSource);
 await db.pool.query('alter table journal_notion_sources drop constraint fixture_reject_skip');

 const gate=await db.pool.connect();
 let saving,clearing,fresh;
 try{
  await gate.query('begin');
  await lockJournalInstrument(gate,'btc-usd');
  async function waitingForBlocked(n){
   for(let count=0;count<50;count++){
    const {rows:[r]}=await db.pool.query(`select count(*)::int n from pg_stat_activity
     where $1=any(pg_blocking_pids(pid)) and wait_event='advisory'`,[gate.processID]);
    if(r.n>=n)return;
    await new Promise(resolve=>setTimeout(resolve,20));
   }
   throw Error('Expected queued Journal lock');
  }
  saving=applyNotionDraft(parallel,create('btc-usd'),[]);
  await waitingForBlocked(1);
  clearing=clearNotionDrafts(draftIds,sourceIds);
  await waitingForBlocked(2);
  fresh=randomUUID();
  await captureNotionSource(fresh,'Fresh arrival during clear','### AUD/USD\nLONG. New context.',thought);
  assert(await chooseNotionInstrument(chosenBeforeClear,'nzd-usd'));
  await gate.query('commit');
 }finally{
  await gate.query('rollback');
  gate.release();
 }
 const [parallelSaved,clearedCount]=await Promise.all([saving,clearing]);
 // U3: the count reported to the owner is what was actually skipped: the parallel save and the instrument chosen meanwhile are not.
 assert.equal(clearedCount,2);
 assert.equal((await notionItemResult(parallel.id)).id,parallelSaved.idea.id);
 assert.equal((await notionItemResult(legacy.id)).id,null);
 assert.deepEqual(await applyNotionDraft(legacy,{action:'skip',instrumentId:legacy.instrument},[]),{skipped:true});
 assert.equal(await chooseNotionInstrument(noPair,'nzd-usd'),null);
 const clearedSource=await readNotionSource(noPair);
 assert(clearedSource.skipped_at);
 assert.deepEqual({...clearedSource,skipped_at:null},frozenSource);
 assert.equal((await readNotionSource(chosenBeforeClear)).skipped_at,null);
 assert.deepEqual(await imports(legacyPage),frozenPending);
 assert.deepEqual(await receipts(),frozenResults);
 assert.deepEqual((await readJournal('eur-usd',month,true)).ideas.find(idea=>idea.id===pub.idea.id),frozenIdea);
 await captureNotionSource(noPair,'Resent unmatched note','Edited text must not replace the original.',thought);
 await captureNotionSource(legacyPage,'Resent paired note','### EUR/GBP\nSHORT. Changed.',thought);
 const allBeforeRepeat=(await db.pool.query('select * from journal_notion_item_results order by draft_id')).rows;
 await clearNotionDrafts(draftIds,sourceIds);
 assert.deepEqual((await db.pool.query('select * from journal_notion_item_results order by draft_id')).rows,allBeforeRepeat);
 assert.deepEqual(await readNotionSource(noPair),clearedSource);
 assert(!(await readUnmatchedNotionSources()).some(row=>row.page_id===noPair));
 const newQueue=await readNotionImports();
 assert(!newQueue.some(row=>draftIds.includes(row.draft.id)));
 assert(newQueue.some(row=>row.page_id===fresh));assert(newQueue.some(row=>row.page_id===chosenBeforeClear));
 console.log('PASS bulk skip rollback, concurrent save and manual choice, fixed scope, repeat, preserved source and receipts');

 const clearPreview=process.argv.includes('--clear-preview');
 if(process.argv.includes('--preview')||clearPreview){
  const openPreview=randomUUID(),publicPreview=randomUUID(),newPreview=randomUUID();
  await captureNotionSource(openPreview,'Synthetic Open follow-up','### USD/JPY\nLONG. Need one more closed candle.',at);
  await captureNotionSource(publicPreview,'Synthetic public follow-up','### EUR/USD\nLONG. Wait for a fresh retest.',at);
  await captureNotionSource(newPreview,'Synthetic new draft','### AUD/USD\nLONG. Wait for a fresh retest. Entry 0.65, SL 0.64, TP 0.67.',at);
  const work=clearPreview?'/private/tmp/notion-clear-20261129':'/private/tmp/notion-simple-20261129';
  const app=work+'/app',port=clearPreview?3237:3223,origin='http://127.0.0.1:'+port;
  if(clearPreview)await db.pool.query(`
   create sequence fixture_clear_attempt;
   create function fixture_clear_check() returns trigger language plpgsql as $$
   begin
    perform pg_sleep(2);
    if nextval('fixture_clear_attempt')=1 then raise exception 'Synthetic clear failure'; end if;
    return null;
   end $$;
   create trigger fixture_clear_check after update of skipped_at on journal_notion_sources
   for each statement execute function fixture_clear_check()
  `);
  await mkdir(app,{recursive:true,mode:0o700});
  await cp(sourceRoot+'/.next',app+'/.next',{recursive:true,filter:p=>!p.includes('/.next/cache')});
  for(const name of ['public','node_modules'])await symlink(sourceRoot+'/'+name,app+'/'+name);
  for(const name of ['package.json','next.config.ts','tsconfig.json'])await cp(sourceRoot+'/'+name,app+'/'+name);
  const password='Only-synthetic-Preview-29',salt=randomBytes(16),key=scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024});
  const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,NODE_ENV:'production',RESEARCH_TEST_ISOLATED:'1',DATABASE_URL:db.url,
   OWNER_ORIGIN:origin,OWNER_PASSWORD_HASH:'scrypt$'+salt.toString('hex')+'$'+key.toString('hex'),NOTION_JOURNAL_IMPORT_ENABLED:'1',
   POSITIONS_WRITES_ENABLED:'1',AUTO_DATA_REFRESH_ENABLED:'0',NEXT_TELEMETRY_DISABLED:'1'};
  const profile=work+'/preview.sb';await writeFile(profile,`(version 1)\n(allow default)\n(deny network-outbound)\n(allow network-outbound (remote ip "localhost:55432") (remote ip "localhost:${port}"))\n`);
  const log=await open(work+'/preview.log','w',0o600);
  child=spawn('/usr/bin/sandbox-exec',['-f',profile,process.execPath,app+'/node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{cwd:app,env,stdio:['ignore',log.fd,log.fd]});await log.close();
  const savedRoute=pathFor(page,eur.id)+'&source=1';
  const route=async p=>pathFor(p,(await readNotionImport(p)).drafts[0].id);
  const paths={unmatched:pathFor(unknown),savedRoute,open:await route(openPreview),public:await route(publicPreview),new:await route(newPreview)};
  let ready=false;for(let i=0;i<50;i++){try{ready=(await realFetch(origin+'/journal/notion',{redirect:'manual'})).status===307;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert(ready);
  const guest=await realFetch(origin+'/api/journal/notion',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'clear',draftIds,sourceIds})});
  assert.equal(guest.status,403);
  console.log('PASS guest bulk clear rejected');
  await writeFile(work+'/preview.json',JSON.stringify({origin,pid:child.pid,paths,month},null,2),{mode:0o600});
  console.log(JSON.stringify({origin,pid:child.pid,paths,month}));
  await new Promise(resolve=>{child.once('exit',resolve);process.once('SIGTERM',()=>child.kill('SIGTERM'));process.once('SIGINT',()=>child.kill('SIGTERM'));});
 }
}finally{child?.kill('SIGTERM');delete globalThis.macroPool;await db.close();}
