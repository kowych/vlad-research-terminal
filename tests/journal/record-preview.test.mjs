import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const m=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url))),p=await import(moduleUrl(new URL('../../lib/journal/presentation.ts',import.meta.url))),{translate}=await import(moduleUrl(new URL('../../lib/i18n.ts',import.meta.url)));
const en=v=>v,ru=v=>translate(v,'ru');
const input={at:'2026-11-01T09:00:00Z',sourceLanguage:'en',accountId:'personal',risk:{unit:'USD',value:100},pattern:m.standardPattern('BnR'),price:1.64778,initialStop:1.6518,initialTargets:[1.62],images:[]};
let idea=m.addEntry(m.createIdea({originMonth:'2026-11',title:'Synthetic idea',thought:'Synthetic thought',entryConditions:'',invalidation:'',invalidationLevel:null,direction:'SHORT',at:'2026-11-01T08:00:00Z',sourceLanguage:'en',images:[]},'idea'),input,'unavailable','first');
const close=(i,percent,resultR,id,note)=>m.addFollowUp(i,{entryId:'first',at:'2026-11-02T10:00:00Z',sourceLanguage:'en',note,images:[],change:{kind:'close',percent,price:1.6384,reason:'manual',resultR}},id);
const line=(i,id,t=en)=>p.journalRecordPreview(p.journalTimeline(i).find(x=>x.id===id),i,false,t);
test('collapsed entry line carries pattern, price, SL/TP, close share and manual R',()=>{
 assert.equal(line(idea,'first'),'ENTRY 1 / BnR · SHORT 1.64778 · SL 1.6518 · TP 1.62 · No close recorded');
 idea=close(idea,50,0.775,'half','Strong support from the zone.\nSecond line stays inside.');
 assert.equal(line(idea,'first'),'ENTRY 1 / BnR · SHORT 1.64778 · SL 1.6518 · TP 1.62 · Partially closed · 50% · 0.775R');
 assert.equal(line(idea,'half'),'50% closed at 1.6384 · manual · Strong support from the zone.');
 idea=close(idea,50,0.775,'rest','Closed the rest.');
 assert.equal(line(idea,'first'),'ENTRY 1 / BnR · SHORT 1.64778 · SL 1.6518 · TP 1.62 · Fully closed · 1.550R');
 assert.equal(line(idea,'rest'),'50% closed at 1.6384 · manual · Closed the rest.');
 assert.match(line(idea,'first',ru),/^ВХОД 1 \/ BnR · SHORT 1\.64778 · SL 1\.6518 · TP 1\.62 · Полностью закрыт · 1\.550R$/);
});
test('a plain note shows its first line only',()=>{
 const i=m.addFollowUp(idea,{entryId:null,at:'2026-11-03T10:00:00Z',sourceLanguage:'en',note:'  Price is waiting.\nMore detail.',images:[],change:{kind:'note'}},'note');
 assert.equal(line(i,'note'),'Price is waiting.');
});
