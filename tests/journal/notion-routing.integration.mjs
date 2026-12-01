import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {sourceUrl,moduleUrl} from '../research/runtime.mjs';
const db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;
globalThis.fetch=async()=>{throw Error('External network forbidden');};
const load=f=>import(moduleUrl(sourceUrl(f))),{NOTION_JOURNAL_PAIRS:pairs,notionDeliveryFields:f}=await load('lib/journal/notion-delivery.ts'),
 {importNotionQueue,readNotionImport,captureNotionImport,savedNotionIdea,readNotionImports,readNotionIdeaLinks}=await load('lib/journal/notion-import.server.ts'),
 {notionDrafts}=await load('lib/journal/notion-import.ts'),{journalInstrument,searchJournalInstruments}=await load('lib/journal/instruments.ts'),
 {applyNotionDraft}=await load('lib/journal/notion-apply.server.ts'),{journalCommand,activeJournalIdeas,readJournal,readJournalFile}=await load('lib/journal/repository.server.ts'),
 {exportIdea}=await load('lib/public-site/export.server.ts'),{journalTargets}=await load('lib/translation/text.ts'),{journalBoardGroup}=await load('lib/journal/presentation.ts');
const page=randomUUID(),config={source:randomUUID(),token:'fixture',appOrigin:'http://127.0.0.1:3221'},at=new Date(Date.now()+120000).toISOString(),{journalMonth}=await load('lib/journal/model.ts'),month=journalMonth(at);
const rich=s=>({rich_text:s?[{plain_text:s}]:[]}),queue={formula:{string:'К отправке'}};
let send=1,ack=0,selected='ETH/USD',snapshot='1|EUR/USD,NAS100',markdown='### Nasdaq 100\nLONG. Entry 20000, SL 19950, TP 20100\n### EUR/USD\nLONG. Entry 1.1, SL 1.09, TP 1.12',calls=0,failAck=true,lastPatch;
const transport=async(url,req)=>{
 if(url.endsWith('/query'))return Response.json({results:[{id:page,properties:{'Очередь Journal':queue, [f.picker]:{multi_select:[{name:selected}]}, [f.submission]:{number:send},[f.accepted]:{number:ack},[f.envelope]:rich(snapshot),'Время мысли':{date:{start:at}}}}]});
 if(url.endsWith('/markdown')){calls++;return Response.json({markdown});}
 assert.equal(req.method,'PATCH');lastPatch=JSON.parse(req.body).properties;
 if(failAck)return new Response(null,{status:503});
 ack=lastPatch[f.accepted]?.number??ack;return Response.json({});
};
const create=(instrument,id=randomUUID(),extra={})=>({action:'create',instrumentId:instrument,month,requestKey:id,input:{id,title:'Synthetic '+instrument,thought:'Synthetic source text',at,direction:'LONG',sourceLanguage:'en',invalidationLevel:null,images:[],isPublic:false,...extra}});
const fixture=async instrument=>(await captureNotionImport(randomUUID(),'Synthetic legacy','### '+instrument+'\nLONG. Entry 1.1, SL 1.09, TP 1.12',at,[instrument])).drafts[0];
const failure=(work,status)=>assert.rejects(work,e=>e.status===status);
try{
 // Working5432 never applied MT5 migration072. Remove only its uniqueness index in this disposable schema so concurrency tests exercise application logic.
 await db.pool.query('drop index journal_one_active_instrument');
 assert.deepEqual(pairs,['EUR/USD','GBP/USD','XAU/USD','NAS100','BTC/USD','XAG/USD','USD/JPY','USD/CHF','USD/CAD','AUD/USD','NZD/USD']);
 for(const alias of ['NAS100','Nasdaq','Nasdaq 100','Насдак','US100']){
  assert.equal(journalInstrument(alias)?.id,'nas100');assert(searchJournalInstruments(alias).some(i=>i.id==='nas100'));
  assert.equal(notionDrafts('test','### '+alias+'\nLONG. Entry 20000')[0]?.instrument,'nas100');
 }
 for(const wrong of ['Nasdaq Composite','QQQ','NQ'])assert(!notionDrafts('test','### '+wrong+'\nLONG. Entry 20000').some(i=>i.instrument==='nas100'));
 assert.equal((await db.pool.query("select count(*)::int n from market_instruments where slug='nas100'")).rows[0].n,1);
 snapshot='2|NAS100';await importNotionQueue(config,transport);assert.equal(calls,0);
 snapshot='1|EUR/USD,NAS100';assert.equal((await importNotionQueue(config,transport)).failures,1);const one=await readNotionImport(page,1);assert.equal(one.drafts.length,2);assert(one.drafts.some(d=>d.instrument==='nas100'&&d.daily===null));
 markdown=markdown.replace('20000','20001');selected='GBP/USD';failAck=false;await importNotionQueue(config,transport);assert.equal(ack,1);assert.equal(calls,1);assert.deepEqual((await readNotionImport(page,1)).drafts,one.drafts);
 send=2;snapshot='2|NAS100';await importNotionQueue(config,transport);assert.equal(ack,2);const two=await readNotionImport(page,2);assert.notEqual(two.drafts[0].id,one.drafts.find(d=>d.instrument==='nas100').id);assert.match(two.source_markdown,/20001/);
 send=3;snapshot='3|NAS100,QQQ';assert.equal((await importNotionQueue(config,transport)).failures,1);assert.equal(ack,2);assert.equal((await readNotionImport(page,3)).drafts.length,1);assert.match(lastPatch[f.issue].rich_text[0].text.content,/QQQ/);
 const nas=one.drafts.find(d=>d.instrument==='nas100'),nasCmd=create('nas100');const a=await applyNotionDraft(nas,nasCmd,[]);assert.equal(a.idea.id,nas.id);assert.equal((await readJournal('nas100',month,true)).ideas[0].id,nas.id);
 assert.deepEqual(await applyNotionDraft(nas,nasCmd,[]),JSON.parse(JSON.stringify(a)));await failure(applyNotionDraft(nas,create('nas100',randomUUID(),{title:'Changed'}),[]),409);
 assert(!(await readNotionImports()).some(r=>r.draft.id===nas.id));assert((await readNotionIdeaLinks([nas.id]))[nas.id].includes(nas.id));

 const original=await journalCommand(create('eur-usd',randomUUID(),{isPublic:true}));await db.pool.query("update journal_months set is_public=true where instrument_slug='eur-usd'");
 const publicBefore=(await readJournal('eur-usd',month,false)).ideas[0];assert(publicBefore);
 const draft=one.drafts.find(d=>d.instrument==='eur-usd'),fileId=randomUUID(),bytes=Buffer.from('89504e470d0a1a0a','hex'),uploads=[{id:fileId,bytes}];
 const update={...create('eur-usd'),action:'update',target:original.idea.id,targetVersion:original.version,input:{thought:'Private Notion followup marker',sourceLanguage:'en',at,images:[{id:fileId,name:'private.png',publish:true}]}};
 await failure(applyNotionDraft(draft,{...update,input:{...update.input,at:'2000-01-01T00:00:00Z'}},uploads),400);assert((await readNotionImports()).some(r=>r.draft.id===draft.id));
 const u=await applyNotionDraft(draft,update,uploads);assert.equal(u.idea.thought,original.idea.thought);assert.equal(u.idea.direction,original.idea.direction);assert.equal(u.idea.followUps[0].private,true);assert.equal(u.idea.followUps[0].images[0].publication.approved,false);assert.equal(u.publicationRequested,false);
 assert.deepEqual(await applyNotionDraft(draft,update,uploads),JSON.parse(JSON.stringify(u)));await failure(applyNotionDraft(draft,{...update,action:'replace'},uploads),409);
 assert.deepEqual((await readJournal('eur-usd',month,false)).ideas[0],publicBefore);
 assert(!JSON.stringify(exportIdea(u.idea,[month])).includes('Private Notion followup marker'));assert(!journalTargets(u.idea).some(t=>t.recordId===draft.id));
 assert.equal(await readJournalFile(fileId,false),null);assert(await readJournalFile(fileId,true));
 assert.equal((await savedNotionIdea(draft.id)).followup_id,draft.id);assert((await readNotionIdeaLinks([original.idea.id]))[draft.id]);assert.deepEqual((await readNotionImport(page,1)).drafts,one.drafts);

 const old=await journalCommand(create('gbp-usd',randomUUID(),{at:new Date(Date.now()-60000).toISOString()})), replacement=await fixture('GBP/USD'),cmd={...create('gbp-usd'),action:'replace',target:old.idea.id,targetVersion:1};
 await failure(applyNotionDraft(replacement,{...cmd,input:{...cmd.input,images:[{id:fileId,name:'bad.png'}]}},[{id:fileId,bytes:Buffer.from('bad')}]),400);
 assert.equal((await activeJournalIdeas('gbp-usd'))[0].id,old.idea.id);assert.equal(await savedNotionIdea(replacement.id),null);
 const replaced=await applyNotionDraft(replacement,cmd,[]);assert.equal((await activeJournalIdeas('gbp-usd'))[0].id,replaced.idea.id);assert.equal(journalBoardGroup((await readJournal('gbp-usd',month,true)).ideas.find(i=>i.id===old.idea.id)),'closed');
 await failure(journalCommand({action:'observation-resume',ideaId:old.idea.id,version:2,requestKey:randomUUID(),input:{}}),409);
 const open=await journalCommand(create('usd-jpy'));
 const entered=await journalCommand({action:'entry',ideaId:open.idea.id,version:open.version,requestKey:randomUUID(),input:{id:randomUUID(),at,pattern:{kind:'standard',code:'Flag'},sourceLanguage:'en',price:100,initialStop:99,initialTargets:[102],images:[],accountId:'personal',risk:null,expectedRR:null}});
 const openDraft=await fixture('USD/JPY');await failure(applyNotionDraft(openDraft,{...create('usd-jpy'),action:'replace',target:open.idea.id,targetVersion:entered.version},[]),409);
 assert.equal((await activeJournalIdeas('usd-jpy'))[0].group,'open');
 const race=await fixture('USD/CAD');const outcomes=await Promise.allSettled([journalCommand(create('usd-cad')),applyNotionDraft(race,create('usd-cad'),[])]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);assert.equal((await activeJournalIdeas('usd-cad')).length,1);
 assert.equal((await db.pool.query('select count(*)::int n from position_attachments where id=$1',[fileId])).rows[0].n,1);
 console.log('PASS immutable multi-pair deliveries/partial ACK/repeats, NAS100 aliases/read, private updates/files/translation/export, atomic replace rollback, Open/resume and concurrent create guards.');
}finally{delete globalThis.macroPool;await db.close();}
