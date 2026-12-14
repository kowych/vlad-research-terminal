// UX review 2026-12-06, U1–U6: historical owner stage, Notion labels, safe Clear, Daily completeness/age, About copy.
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {component,render} from '../research/daily-ui-render.mjs';import {sourceUrl,moduleUrl} from '../research/runtime.mjs';
const m=await import(moduleUrl(sourceUrl('lib/journal/model.ts'))),{withPercent}=await import(moduleUrl(sourceUrl('lib/journal/percent.ts'))),{translate}=await import(moduleUrl(sourceUrl('lib/i18n.ts')));
const {default:TimeMachine}=await import(component('components/journal/TimeMachine.tsx')),{notionTargetLabel}=await import(moduleUrl(sourceUrl('lib/journal/i18n.ts')));
const {default:Dialog}=await import(component('components/journal/MemoryLeaveDialog.tsx')),{ownerDailyNotice:notice}=await import(component('components/FxTracker.tsx'));
const tm=await import(moduleUrl(sourceUrl('lib/journal/time-machine.ts')));
const source=f=>readFile(sourceUrl(f),'utf8');

// Synthetic idea: entry 30 Nov, later stop move, two closes, then a second entry closed later.
const entry={sourceLanguage:'en',accountId:'personal',risk:{unit:'USD',value:100},pattern:m.standardPattern('BnR'),images:[]};
let idea=m.createIdea({originMonth:'2026-11',title:'Synthetic',thought:'Synthetic',entryConditions:'',invalidation:'',invalidationLevel:null,direction:'SHORT',at:'2026-11-30T15:53:00Z',sourceLanguage:'en',images:[]},'idea');
const fu=(i,id,at,entryId,change)=>m.addFollowUp(i,{entryId,at,sourceLanguage:'en',note:id,images:[],change},id);
idea=m.addEntry(idea,{...entry,at:'2026-11-30T16:29:00Z',price:1.64778,initialStop:1.6518,initialTargets:[1.62]},'unavailable','e1');
idea=fu(idea,'stop','2026-12-01T11:05:00Z','e1',{kind:'stop',value:1.644});
idea=fu(idea,'targets','2026-12-01T12:00:00Z','e1',{kind:'targets',values:[1.61]});
idea=fu(idea,'full','2026-12-02T08:54:00Z','e1',{kind:'close',percent:100,price:1.644,reason:'stop-loss',resultR:0.5});
idea=withPercent(idea,[{accountId:'personal',from:'2026-01-01',usd:10000}]);

test('U1 every stage record gets the idea as it stood at its step; later close, stop and targets appear only from their own step',()=>{
 const seen=new Map();render(TimeMachine,{idea,english:true,list:null,body:(item,view)=>{seen.set(item.id,view);return null;}});
 const at=id=>m.execution(seen.get(id).entries[0],seen.get(id).followUps);
 assert.deepEqual([...seen.keys()],['e1','stop','targets','full']);
 assert.deepEqual([at('e1').remaining,at('e1').resultPct,at('e1').stop,at('e1').targets],[100,null,1.6518,[1.62]]);
 assert.deepEqual([at('stop').remaining,at('stop').stop,at('stop').targets],[100,1.644,[1.62]]);
 assert.deepEqual([at('targets').remaining,at('targets').targets],[100,[1.61]]);
 assert.deepEqual([at('full').remaining,at('full').resultPct],[0,0.5]);
 const steps=tm.timeMachineSteps(idea),map=tm.tradeMap(idea,steps);
 assert.deepEqual(tm.knownMap(map,2)[0].targets,[1.62]);
 assert.deepEqual(tm.knownMap(map,3)[0].targets,[1.61]);
 // The live idea itself is unchanged: fully closed, and that is what commands use.
 assert.equal(m.execution(idea.entries[0],idea.followUps).remaining,0);assert.equal(idea.followUps.length,3);
});
test('U1 owner and guest share the historical stage; commands read the live idea and its version',async()=>{
 const [machine,journal]=await Promise.all([source('components/journal/TimeMachine.tsx'),source('components/journal/MonthlyJournal.tsx')]);
 assert(!machine.includes('owner?idea'));assert(machine.includes('body(it,ideaAtStep(idea,steps,k),true)'));
 assert.equal(journal.split('live={idea}').length-1,2);assert(journal.includes('disabled={!closable}'));assert(journal.includes('closable=execution(entry,live.followUps).remaining>0'));
 assert(journal.includes("setEditor({kind:'entry-close',id:idea.id,recordId:item.entry.id})"),'editors open by id on the live idea');
});
test('U4 the mode toggle keeps keyboard focus after switching',async()=>{
 const machine=await source('components/journal/TimeMachine.tsx');
 assert(machine.includes('ref={toggleButton}'));assert(machine.includes('toggled.current=true;setMode('));assert(machine.includes('toggleButton.current?.focus()'));
});
test('U2 the private Notion source and the saved destination are named separately in EN and RU',()=>{
 const cases=[[false,false,'Private Notion source · new private idea','Приватный источник Notion · новая приватная идея'],
  [true,false,'Private Notion source · update to a private idea','Приватный источник Notion · обновление приватной идеи'],
  [true,true,'Private Notion source · update to a public idea','Приватный источник Notion · обновление публичной идеи']];
 for(const [update,isPublic,en,ru] of cases){assert.equal(notionTargetLabel(update,isPublic),en);assert.equal(translate(en,'ru'),ru);}
});
test('U2 form header and saved source view use the target label; CTA and publication rules stay',async()=>{
 const [journal,page]=await Promise.all([source('components/journal/MonthlyJournal.tsx'),source('app/journal/notion/page.tsx')]);
 assert(!journal.includes("'Idea from Notion · Private'"));assert(journal.includes('notionTargetLabel(importUpdate,importPublicUpdate)'));
 for(const cta of ['Save private idea','Save private update','Save public update'])assert(journal.includes(cta),cta);
 assert.match(page,/import \{notionTargetLabel\} from ['"]@\/lib\/journal\/i18n['"]/);
 assert(!page.includes('Idea from Notion · Private'));assert(page.includes("notionTargetLabel(!!idea.followup_id,idea.is_public===true)"));
});
test('U3 Clear drafts asks first with the count; Cancel is the first button; result replaces the empty-queue text',async()=>{
 for(const [locale,count,title,body,cancel] of [['ru',3,'Пропустить 3 черновика?','Исходные заметки сохранятся.','Отмена'],['ru',5,'Пропустить 5 черновиков?','Исходные заметки сохранятся.','Отмена'],['en',1,'Skip 1 draft?','The original notes will be kept.','Cancel']]){
  globalThis.dailyUiLocale=locale;const html=render(Dialog,{kind:'skip-drafts',count,onDecision:()=>{}});
  assert(html.includes(title),title);assert(html.includes(body));assert(html.indexOf(cancel)>html.indexOf('formFooter')&&html.indexOf(cancel)<html.lastIndexOf(locale==='ru'?'Пропустить черновики':'Skip drafts'),cancel);
 }
 globalThis.dailyUiLocale='en';
 const [review,page,apply]=await Promise.all([source('components/journal/NotionReview.tsx'),source('app/journal/notion/page.tsx'),source('lib/journal/notion-apply.server.ts')]);
 assert(review.includes('onClick={()=>{if(!busy)setSelection({draftIds,sourceIds});}}'),'no request before confirmation');
 assert(review.includes("onDecision={ok=>{if(ok)clear();setSelection(null);}}"));
 assert(page.includes('skipped===null&&<p><I18nText>No selected notes have been received.'));assert(page.includes("'Skipped: '"));
 assert(review.includes("JSON.stringify({action:'clear',...selection})"));
 assert(apply.includes('return skipped+(sources.rowCount??0);'));
 assert.equal(translate('Skipped: ','ru')+translate('2 drafts','ru')+'. '+translate('The original notes are kept.','ru'),'Пропущено: 2 черновика. Исходные заметки сохранены.');
});

// U5: one compact line with the saved time and the completeness of the run on screen, from that run only.
const instruments=n=>Object.fromEntries(Array.from({length:n},(_,i)=>['i'+i,{}]));
const run=({accepted,total,availability=true,day='2026-12-05',status=accepted<total?'partial':'completed'})=>({id:'r',jobId:'j',status,day,snapshot:{asOf:{localFacts:'2026-12-05T16:30:00Z'},instruments:instruments(total)},result:{instruments:Array.from({length:accepted},(_,i)=>({instrumentId:'i'+i}))},...(availability?{availability:{accepted,total}}:{})});
const args=(review,{now='2026-12-05T18:00:00Z',latest=null,ru=false}={})=>({value:{view:{unknownAttempts:[],latest,selected:null},error:false,confirmationError:false},review,now,starting:false,job:null,update:{attempt:null},publication:null,error:'',ru});
test('U5 old 16/17 and new 20/21 runs show their own totals with the saved time, today and yesterday, completed and partial',()=>{
 const cases=[
  [run({accepted:16,total:17,availability:false}),{},'Saved AI · 5 Dec, 17:30 Warsaw · 16 of 17.'],
  [run({accepted:20,total:21}),{},'Saved AI · 5 Dec, 17:30 Warsaw · 20 of 21.'],
  [run({accepted:21,total:21}),{},'Saved AI · 5 Dec, 17:30 Warsaw · 21 of 21.'],
  [run({accepted:20,total:21}),{now:'2026-12-06T09:00:00Z'},'Showing saved AI from 5 Dec, 17:30 Warsaw · 20 of 21; no newer conclusion.'],
  [run({accepted:21,total:21}),{now:'2026-12-06T09:00:00Z'},'Showing saved AI from 5 Dec, 17:30 Warsaw · 21 of 21; no newer conclusion.'],
  [run({accepted:20,total:21}),{now:'2026-12-06T09:00:00Z',latest:{id:'new',status:'failed'}},'New AI conclusions unavailable; showing review from 5 Dec, 17:30 Warsaw · 20 of 21. No automatic retry.'],
 ];
 for(const [review,options,expected] of cases){const {message}=notice(args(review,options));assert.equal(message,expected);assert(!message.includes('/17'));}
 const prior=run({accepted:20,total:21}),unavailable=notice(args(prior,{latest:{id:'new',status:'unavailable'}}));
 assert(unavailable.message.includes('5 Dec, 17:30 Warsaw · 20 of 21'));assert(unavailable.retained);
 const acknowledged=args(prior,{latest:{id:'failed',status:'failed',unknownCalls:1}});
 acknowledged.value.view.unknownAttempts=[{runId:'failed',acknowledgementId:'ack'}];
 assert(notice(acknowledged).message.includes('5 Dec, 17:30 Warsaw · 20 of 21'));
 assert.equal(notice(args(run({accepted:20,total:21}),{ru:true})).message,'Сохранённый AI · 5 дек., 17:30 Warsaw · 20 из 21.');
});
test('U6 About keeps author notes and AI inputs out of the page copy; the role line is translated (EN and RU)',async()=>{
 const about=await source('app/about/page.tsx');assert(!about.includes('my notes'));assert(!about.includes('simple rules'));
 const en='I designed Research end to end: workflow, market rules and data checks. I review data sources and AI results, and direct the AI coding assistants that build and test it.';
 assert(about.includes(en));const ru=translate(en,'ru');assert.notEqual(ru,en);assert(ru.includes('AI-ассистентам'));assert(!ru.includes('моим заметкам'));
});
