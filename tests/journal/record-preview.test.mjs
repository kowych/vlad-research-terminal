import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const m=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url))),p=await import(moduleUrl(new URL('../../lib/journal/presentation.ts',import.meta.url))),{translate}=await import(moduleUrl(new URL('../../lib/i18n.ts',import.meta.url)));
const en=v=>v,ru=v=>translate(v,'ru');
const input={at:'2026-11-01T09:00:00Z',sourceLanguage:'en',accountId:'personal',risk:{unit:'USD',value:100},pattern:m.standardPattern('BnR'),price:1.64778,initialStop:1.6518,initialTargets:[1.62],images:[]};
let idea=m.addEntry(m.createIdea({originMonth:'2026-11',title:'Synthetic idea',thought:'Synthetic thought',entryConditions:'',invalidation:'',invalidationLevel:null,direction:'SHORT',at:'2026-11-01T08:00:00Z',sourceLanguage:'en',images:[]},'idea'),input,'unavailable','first');
const close=(i,percent,resultR,id,note)=>m.addFollowUp(i,{entryId:'first',at:'2026-11-02T10:00:00Z',sourceLanguage:'en',note,images:[],change:{kind:'close',percent,price:1.6384,reason:'manual',resultR}},id);
// Results read as % of the account: 100 USD risk on a 10 000 USD account, so 1R is 1%.
const {withPercent}=await import(moduleUrl(new URL('../../lib/journal/percent.ts',import.meta.url))),sized=i=>withPercent(i,[{accountId:'personal',from:'2026-01-01',usd:10000}]);
const line=(i,id,t=en)=>{const v=sized(i);return p.journalRecordPreview(p.journalTimeline(v).find(x=>x.id===id),v,false,t);};
test('collapsed entry line carries pattern, price, SL/TP, close share and result as % of the account',()=>{
 assert.equal(line(idea,'first'),'ENTRY 1 / BnR · SHORT 1.64778 · SL 1.6518 · TP 1.62 · No close recorded');
 idea=close(idea,50,0.775,'half','Strong support from the zone.\nSecond line stays inside.');
 assert.equal(line(idea,'first'),'ENTRY 1 / BnR · SHORT 1.64778 · SL 1.6518 · TP 1.62 · Partially closed · 50% · +0.78%');
 assert.equal(line(idea,'half'),'50% closed at 1.6384 · manual · +0.78% · Strong support from the zone.');
 idea=close(idea,50,0.775,'rest','Closed the rest.');
 assert.equal(line(idea,'first'),'ENTRY 1 / BnR · SHORT 1.64778 · SL 1.6518 · TP 1.62 · Fully closed · +1.55%');
 assert.equal(line(idea,'rest'),'50% closed at 1.6384 · manual · +0.78% · Closed the rest.');
 assert.match(line(idea,'first',ru),/^ВХОД 1 \/ BnR · SHORT 1\.64778 · SL 1\.6518 · TP 1\.62 · Полностью закрыт · \+1\.55%$/);
});
test('a plain note shows its first line only',()=>{
 const i=m.addFollowUp(idea,{entryId:null,at:'2026-11-03T10:00:00Z',sourceLanguage:'en',note:'  Price is waiting.\nMore detail.',images:[],change:{kind:'note'}},'note');
 assert.equal(line(i,'note'),'Price is waiting.');
});
test('entry-linked records hang under their entry; idea notes and other entries stay at the top level',()=>{
 let i=m.addFollowUp(m.addEntry(idea,{...input,at:'2026-11-02T11:00:00Z'},'unavailable','second'),{entryId:'second',at:'2026-11-02T12:00:00Z',sourceLanguage:'en',note:'Second entry closed.',images:[],change:{kind:'close',percent:100,price:1.6384,reason:'manual',resultR:null}},'second-close');
 i=m.addFollowUp(i,{entryId:null,at:'2026-11-03T10:00:00Z',sourceLanguage:'en',note:'Idea-level note.',images:[],change:{kind:'note'}},'idea-note');
 assert.deepEqual(p.journalTimelineGroups(i).flatMap(g=>g.items.map(x=>x.id)),['first','second','idea-note']);
 assert.deepEqual(p.journalEntryRecords(i,'first').map(x=>x.id),['half','rest']);
 assert.deepEqual(p.journalEntryRecords(i,'second').map(x=>x.id),['second-close']);
 assert.equal(line(i,'second-close'),'100% closed at 1.6384 · manual · Second entry closed.');
});
