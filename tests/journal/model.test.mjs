import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const m=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
const {publicIdea}=await import(moduleUrl(new URL('../../lib/journal/public.ts',import.meta.url)));
const {journalDelta}=await import(moduleUrl(new URL('../../lib/journal/client.ts',import.meta.url)));
function idea(){return m.createIdea({originMonth:'2026-10',sourceLanguage:'ru',title:'Идея 1.08000',direction:'LONG',at:'2026-10-01T08:00:00Z',thought:'  Русский original\nFlag BnR TPF 1.08000  ',entryConditions:'Retest',invalidation:'Below',invalidationLevel:null,images:[]},'idea');}
function entered(risk={unit:'USD',value:923.17}){return m.addEntry(idea(),{at:'2026-10-02T08:00:00Z',sourceLanguage:'ru',accountId:'prop',risk,pattern:m.customPattern('Flag'),price:1.08,initialStop:1.075,initialTargets:[1.09],images:[]},'unavailable','entry');}
function close(i,extra={}){return m.addFollowUp(i,{at:'2026-10-03T08:00:00Z',sourceLanguage:'ru',entryId:'entry',note:'Recorded close',images:[],change:{kind:'close',percent:40,price:1.09,reason:'manual',...extra}},'close');}
test('R is never inferred from USD, price, close share, a stop or cancellation',()=>{let i=close(entered());assert.equal(m.execution(i.entries[0],i.followUps).resultR,null);i=m.addFollowUp(i,{at:'2026-10-04T08:00:00Z',sourceLanguage:'ru',entryId:'entry',note:'Stop',images:[],change:{kind:'stop',value:1.08}},'stop');assert.equal(i.entries[0].risk.value,923.17);assert.equal(i.entries[0].initialStop,1.075);assert.equal(m.execution(i.entries[0],i.followUps).resultR,null);const c=m.addFollowUp(idea(),{at:'2026-10-02T08:00:00Z',sourceLanguage:'ru',entryId:null,note:'Cancel',images:[],change:{kind:'cancel'}},'cancel');assert.equal(c.entries.length,0);});
test('only explicit per-close R with known initial risk is reported; zero is valid',()=>{const i=close(entered(),{resultR:0});assert.equal(m.execution(i.entries[0],i.followUps).resultR,0);const manual=close(entered(null),{resultR:1});assert.equal(m.execution(manual.entries[0],manual.followUps).resultR,1);assert.throws(()=>close(entered(null),{resultR:Infinity}),/finite/);const j=m.addFollowUp(i,{at:'2026-10-04T08:00:00Z',sourceLanguage:'ru',entryId:'entry',note:'Unknown contribution',images:[],change:{kind:'close',percent:60,price:1.075,reason:'stop-loss'}},'last');assert.equal(m.execution(j.entries[0],j.followUps).resultR,null);});
test('public allowlist strips financial fields recursively, including revisions and translations',()=>{const i=entered();i.internalFinance='SECRET';i.entries[0].internalFinance='SECRET';i.entries[0].history=[{revision:1,fields:{pattern:'Prior',accountId:'SECRET'},internalFinance:'SECRET'}];i.translation={sourceRevision:1,targetLanguage:'en',fields:{thought:'Safe',riskUsd:'SECRET'}};i.translationHistory=[i.translation];i.history=[{...i,revision:1,internalFinance:'SECRET'}];i.images=[{id:'image',name:'account-SECRET.png',url:'data:SECRET'}];const out=publicIdea(i),serialized=JSON.stringify(out);for(const key of ['SECRET','accountId','riskUsd','internalFinance','923.17','data:'])assert(!serialized.includes(key),key);assert.equal(out.entries[0].riskR,1);assert.equal(out.images[0].url,'/api/journal/files/image');});
test('public output carries the result as % of the account only: no R, USD risk or account',async()=>{const {withPercent}=await import(moduleUrl(new URL('../../lib/journal/percent.ts',import.meta.url)));const i=close(entered(),{resultR:0.8}),p=publicIdea(withPercent(i,[{accountId:'prop',from:'2026-01-01',usd:100000}]));assert.equal(p.entries[0].accountId,undefined);assert.equal(p.entries[0].risk,undefined);assert.equal(p.followUps.at(-1).change.resultR,undefined);assert.equal(p.followUps.at(-1).change.resultPct,0.738536);assert.equal(m.execution(p.entries[0],p.followUps).resultPct,0.738536);assert.equal(publicIdea(i).followUps.at(-1).change.resultPct,null,'no size on record: unknown, never guessed');});
test('manual translation revisions are independent of aggregate commands and stale after source edit',()=>{let i=idea();i=m.editTranslation(i,i.id,{title:'Idea 1.08000'},1);assert.equal(m.authorText(i,i.title,'title',true).status,'translated');assert.equal(m.authorText(i,i.thought,'thought',true).status,'missing');i=m.editTranslation(i,i.id,{title:'Reviewed idea 1.08000'},1);assert.equal(i.translationHistory.length,1);const original=i.thought;i=m.editIdea(i,{...i,thought:original+'\nChange'});assert.equal(i.history[0].thought,original);assert.equal(m.authorText(i,i.title,'title',true).status,'stale');assert.throws(()=>m.editTranslation(i,i.id,{title:'Wrong'},1),/Original changed/);});
test('adding another entry does not stale unchanged idea text',()=>{const i=m.editTranslation(idea(),'idea',{title:'Idea'},1),next=m.addEntry(i,{...entered().entries[0]},'unavailable','entry');assert.equal(next.revision,1);assert.equal(m.authorText(next,next.title,'title',true).status,'translated');});
test('delta sends a minimal command, not trusted history or clock-dependent metadata',()=>{const initial=idea(),next=entered(),a=journalDelta(initial,next);next.entries[0].recordedAt='2030-01-01T00:00:00Z';next.entries[0].daily={state:'available',signal:'FORGED',explanation:null,asOf:null,sourceId:null,reason:null};assert.deepEqual(journalDelta(initial,next),a);assert(!JSON.stringify(a.input).includes('recordedAt'));assert(!JSON.stringify(a.input).includes('FORGED'));});
test('all valid months use one model; continuations preserve entry identity',()=>{const i=entered(),next=m.continueIn(i,'2028-02');assert.equal(next.entries,i.entries);assert.equal(m.continueIn(next,'2028-02'),next);assert.equal(m.shiftMonth('2026-12',1),'2027-01');assert.throws(()=>m.continueIn(i,'2026-13'),/valid/);});
test('ISO input rejects normalized invalid calendar dates',()=>{assert.throws(()=>m.instant('2026-02-30T12:00:00Z'),/calendar date/);});

test('JSONB key ordering cannot invent source/pattern/follow-up revisions',()=>{
 let i=entered();i.images=[{url:'/api/journal/files/img',name:'chart.png',id:'img'}];i.entries[0].pattern={code:'Flag',kind:'standard'};
 const original=i;assert.equal(m.editIdea(i,{...i,images:[{id:'img',name:'chart.png',url:'/api/journal/files/img'}]}),original);
 assert.equal(m.editPattern(i,'entry',{kind:'standard',code:'Flag'},'ru'),i);
 i=close(i);const f=i.followUps[0];f.images=[{url:'/api/journal/files/img2',name:'follow.png',id:'img2'}];
 assert.equal(m.editFollowUp(i,f.id,f.note,'ru',[{id:'img2',name:'follow.png',url:'/api/journal/files/img2'}]),i);
});

test('a draft reopened after an uncertain committed save cannot silently drop a duplicate entry/event',()=>{
 const saved=entered(),duplicate=m.addEntry(saved,{...saved.entries[0]},'unavailable','entry');assert.throws(()=>journalDelta(saved,duplicate),/already saved.*draft is retained/);
 const withClose=close(saved),event=withClose.followUps[0];const repeated=m.addFollowUp(withClose,{...event},event.id);assert.throws(()=>journalDelta(withClose,repeated),/already saved.*draft is retained/);
});

test('an authored analysis needs no entry, pattern or execution levels',()=>{
 const source=idea(),analysis=m.createIdea({...source,entryConditions:'',invalidation:'',invalidationLevel:null},'analysis-only');
 assert.equal(analysis.thought,source.thought);assert.deepEqual(analysis.entries,[]);assert.equal(analysis.entryConditions,'');assert.equal(analysis.invalidationLevel,null);
});

test('monthly summary is authored independently; manual translation becomes stale after an original edit',()=>{
 const original=m.editJournalSummary(null,{kind:'original',text:'Рендж после падения',sourceLanguage:'ru'});
 assert.equal(original.revision,1);assert.equal(m.authorText(original,original.text,'text',true).status,'missing');
 const translated=m.editJournalSummary(original,{kind:'translation',text:'Range after a prolonged decline',sourceRevision:1});
 assert.equal(m.authorText(translated,translated.text,'text',true).text,'Range after a prolonged decline');
 assert.deepEqual(m.editJournalSummary(translated,{kind:'original',text:original.text,sourceLanguage:'ru'}),translated);
 const changed=m.editJournalSummary(translated,{kind:'original',text:'Новый контекст диапазона',sourceLanguage:'ru'});
 assert.equal(changed.revision,2);assert.equal(m.authorText(changed,changed.text,'text',true).status,'stale');
 assert.throws(()=>m.editJournalSummary(changed,{kind:'translation',text:'Wrong source',sourceRevision:1}),/Original changed/);
 const revised=m.editJournalSummary(changed,{kind:'translation',text:'Updated range context',sourceRevision:2});assert.equal(revised.translationHistory[0].fields.text,'Range after a prolonged decline');
 assert.throws(()=>m.editJournalSummary(null,{kind:'original',text:'x'.repeat(1001),sourceLanguage:'en'}),/1,000/);
 assert.throws(()=>m.editJournalSummary(null,{kind:'translation',text:'No original',sourceRevision:1}),/original summary/);
});
test('monthly summary projection allowlists nested author fields, with no account or unknown JSON',async()=>{
 const {publicJournalSummary}=await import(moduleUrl(new URL('../../lib/journal/public.ts',import.meta.url)));
 const stored={text:'Authored summary',sourceLanguage:'en',revision:1,accountId:'DO_NOT_PUBLISH',translation:{sourceRevision:1,targetLanguage:'ru',fields:{text:'Резюме',riskUsd:'DO_NOT_PUBLISH'}},translationHistory:[{sourceRevision:1,targetLanguage:'ru',fields:{text:'Прежний перевод',privateCanary:'DO_NOT_PUBLISH'}}]};
 const visible=publicJournalSummary(stored);assert(!JSON.stringify(visible).includes('DO_NOT_PUBLISH'));assert.equal(visible.translation.fields.text,'Резюме');assert.equal(publicJournalSummary(null),null);
});
