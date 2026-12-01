import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {overviewState,monthlyOverviewReturn,newJournalIdeaHref}=await import(moduleUrl(new URL('../../lib/journal/overview-navigation.ts',import.meta.url)));
const {ideaFormInput}=await import(moduleUrl(new URL('../../lib/journal/idea-form-input.ts',import.meta.url)));
const {createIdea,editIdea}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
const {journalInstrumentOption,searchJournalInstruments}=await import(moduleUrl(new URL('../../lib/journal/instruments.ts',import.meta.url)));
const {ownerReturnTo}=await import(moduleUrl(new URL('../../lib/positions/return-to.ts',import.meta.url)));
const form=()=>new Map([['sourceLanguage','en'],['title','Edited title'],['direction','LONG'],['at','2026-11-02T10:00'],['thought','Original thought'],['conditions','Confirmation'],['invalidation','Changed structure'],['isPublic','public']]);
test('visible month/instrument context normalizes obsolete hidden filters and resets only their cursor',()=>{
 for(const query of ['month=2026-11&q=needle&after=old','month=2026-11&observation=completed&after=old','month=2026-11&q=&after=old']){const p=new URLSearchParams(query),v=overviewState(p,'2026-11');assert.equal(v.after,'');assert.equal(v.href,'/journal?month=2026-11');}
 const p=new URLSearchParams('filter=eur-usd&after=precise');assert.equal(overviewState(p,'2026-11').href,'/journal?month=2026-11');
 assert.equal(monthlyOverviewReturn('/journal?month=2026-11','2026-11'),'/journal?month=2026-11');
 const href=new URL(newJournalIdeaHref('2026-11','','/journal?month=2026-11&after=precise'),'http://fixture');assert.equal(href.pathname,'/journal/new');assert.equal(href.searchParams.has('instrument'),false);assert.equal(href.searchParams.get('overview'),'/journal?month=2026-11&after=precise');assert.equal(ownerReturnTo(href.pathname+href.search),href.pathname+href.search);
 for(const href of ['//evil.example','/journal/new/../../admin','/journal/new\\evil'])assert.equal(ownerReturnTo(href),'/');
});
test('hidden Cancellation level follows explicitly agreed base; new ideas get null',()=>{
 const data=new FormData();for(const[k,v]of form())data.set(k,v);data.set('level','99');const input=ideaFormInput(data,[]);assert.equal(input.invalidationLevel,null);
 const old=createIdea({...input,invalidationLevel:1.05,originMonth:'2026-11'},crypto.randomUUID());data.set('title','New correction');const edit=editIdea(old,ideaFormInput(data,[],old));assert.equal(edit.invalidationLevel,1.05);assert.equal(edit.history[0].invalidationLevel,1.05);
 const reconciled={...old,invalidationLevel:1.04};assert.equal(ideaFormInput(data,[],reconciled).invalidationLevel,1.04);assert.equal(input.direction,'LONG');
});
test('instrument picker keeps canonical aliases and avoids duplicate FX display labels',()=>{
 assert.equal(journalInstrumentOption({label:'EUR/USD',name:'EUR/USD'}),'EUR/USD');assert.equal(journalInstrumentOption({label:'EUR/USD',name:'eur usd'}),'EUR/USD');assert.equal(journalInstrumentOption({label:'USOIL',name:'WTI crude oil'}),'USOIL · WTI crude oil');assert(searchJournalInstruments('Биткоин').some(i=>i.id==='btc-usd'));
});
test('shared command transport retains request key across failure and 409, clears only on success',async()=>{
 const {saveJournalCommand,JournalConflict}=await import(moduleUrl(new URL('../../lib/journal/client.ts',import.meta.url)));const previous=globalThis.fetch,keys=[],requests=new Map();let count=0;
 globalThis.fetch=async(url,options)=>{assert.equal(url,'/api/journal/ideas');keys.push(JSON.parse(options.body.get('command')).requestKey);count++;if(count===1)throw Error('Network failed');return Response.json(count===2?{message:'Conflict'}:{idea:{id:'saved'},version:2},{status:count===2?409:200});};
 try{const raw={action:'edit',ideaId:'saved',version:1,input:{title:'A'}};await assert.rejects(saveJournalCommand(raw,[],requests));await assert.rejects(saveJournalCommand(raw,[],requests),JournalConflict);assert.equal(requests.size,1);await saveJournalCommand(raw,[],requests);assert.equal(new Set(keys).size,1);assert.equal(requests.size,0);}finally{globalThis.fetch=previous;}
});
