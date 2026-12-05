import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
Error.stackTraceLimit=0;
const {publicJournalPage,publicJournalMonthHref}=await import(moduleUrl(new URL('../../lib/public-site/journal-overview.ts',import.meta.url))),{journalBoardGroup,journalStatus}=await import(moduleUrl(new URL('../../lib/journal/presentation.ts',import.meta.url))),{authorText}=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url))),{journalIdeaHref}=await import(moduleUrl(new URL('../../lib/journal/idea-navigation.ts',import.meta.url)));
const idea=(extra={})=>({id:randomUUID(),originMonth:'2026-10',months:['2026-10','2026-11'],title:'English observation',thought:'Do not include this excerpt',sourceLanguage:'en',revision:2,direction:'LONG',at:'2026-10-01T12:00:00Z',entryConditions:'',invalidation:'',invalidationLevel:null,images:[],entries:[],followUps:[],...extra});
const entry=()=>({id:randomUUID(),initialStop:1.07,initialTargets:[1.1],risk:{unit:'USD',value:998877},accountId:'PRIVATE_ACCOUNT'}),close=(e,percent,resultR,extra={})=>({id:randomUUID(),entryId:e.id,at:'2026-10-31T23:30:00Z',change:{kind:'close',percent,resultPct:resultR},...extra}); // public snapshots carry % only
const snapshot=(items,extra={})=>({asOf:'2026-11-09T09:47:37Z',journal:{views:{'eur-usd|2026-11':{ideas:items}},overviews:{},...extra}});
test('shared recorded-execution grouping: completed position stays Open, full close stays Observing, cancelled/resumed/removed entries',()=>{
 const e=entry(),watch=idea(),open=idea({entries:[e],followUps:[close(e,40,0.4)]}),endedOpen=idea({...open,observation:{state:'completed',at:'2026-11-02T12:00:00Z',completionId:randomUUID()}});
 for(const i of [open,endedOpen])assert.equal(journalBoardGroup(i),'open');assert.equal(journalStatus(endedOpen),'Observation ended · position open');
 const fully=idea({...watch,entries:[e],followUps:[close(e,100,null)]});assert.equal(journalBoardGroup(fully),'observing');assert.equal(journalBoardGroup({...fully,observation:{state:'completed'}}),'closed');
 const cancel=idea({followUps:[{id:randomUUID(),entryId:null,change:{kind:'cancel'},at:'2026-11-01T10:00:00Z'}]});assert.equal(journalBoardGroup(cancel),'closed');assert.equal(journalBoardGroup({...cancel,observation:{state:'watching'}}),'observing');
 const removed=idea({removedEntries:[{entry:e,followUps:[close(e,20,-1)]}]});assert.equal(journalBoardGroup(removed),'observing');
 assert.equal(journalBoardGroup(idea({entries:[e,entry()],followUps:[close(e,100,1)]})),'open');
 const tiny=idea({entries:[e],followUps:[close(e,99.9999998,1)]});assert.equal(journalBoardGroup(tiny),'observing','same 1e-6 rounding as execution');
});
test('public month projection deduplicates IDs, respects actual views/memberships and safe exact return, keeps no owner data',()=>{
 const a=idea({translation:{sourceRevision:2,targetLanguage:'ru',fields:{title:'Текущая мысль',thought:'Private extra translation field'}}}),b=idea({isPublic:false,title:'PRIVATE_DRAFT'}),savedAt='2026-11-08T15:29:11.123456Z',s=snapshot([a,b],{savedAt:{[a.id]:savedAt,[b.id]:'2026-11-09T00:00:00Z'}});s.journal.views['eur-usd|2026-10']={ideas:[a]};s.journal.views['unknown|2026-11']={ideas:[idea()]};s.journal.views['gbp-usd|2026-11']={ideas:[idea({months:['2026-12']})]};
 const p=publicJournalPage(s,'2026-11');assert.equal(p.total,1);assert.equal(p.ideas[0].savedAt,savedAt);assert.equal(p.groupTotals.observing,1);assert.equal(publicJournalPage(s,'2026-09').total,0);assert.equal(publicJournalPage(s,'2026-10').total,1);
 assert.equal(authorText(p.ideas[0],p.ideas[0].title,'title',false).text,'Текущая мысль');assert.equal(authorText(p.ideas[0],p.ideas[0].title,'title',true).text,a.title);
 for(const revision of [undefined,1]){const stale=structuredClone(a);stale.translation=revision===undefined?undefined:{...a.translation,sourceRevision:revision};const row=publicJournalPage(snapshot([stale]),'2026-11').ideas[0];assert.equal(authorText(row,row.title,'title',false).text,null);}
 const href=journalIdeaHref('eur-usd','2026-11',a.id,publicJournalMonthHref('2026-11',50)),u=new URL(href,'https://fixture.invalid');assert.equal(u.searchParams.get('idea'),a.id);assert.equal(u.hash,'#idea-'+a.id);assert.equal(u.searchParams.get('overview'),'/journal?month=2026-11&after=50');
 const json=JSON.stringify(p);for(const v of ['PRIVATE','998877','accountId','risk','removedEntries','Do not include this excerpt','Private extra translation field'])assert(!json.includes(v),v);
 assert.equal(publicJournalPage(snapshot([a]),'2026-11').ideas[0].savedAt,null,'old snapshots do not fabricate a save date');
});
test('50+ static pagination is stable with tied dates; group counts are full-month and malformed offsets reset',()=>{
 const list=Array.from({length:64},(_,i)=>idea({id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),...(i%2?{observation:{state:'completed'}}:{})})),s=snapshot(list),p1=publicJournalPage(s,'2026-11'),p2=publicJournalPage(s,'2026-11',p1.next);
 assert.equal(p1.ideas.length,50);assert.equal(p2.ideas.length,14);assert.equal(new Set([...p1.ideas,...p2.ideas].map(i=>i.id)).size,64);assert.deepEqual(p1.groupTotals,{observing:32,open:0,closed:32});assert.deepEqual(p2.groupTotals,p1.groupTotals);assert.equal(p2.next,null);
 for(const v of ['NaN','-50','1','500000000','foreign-owner-cursor'])assert.deepEqual(publicJournalPage(s,'2026-11',v).ideas,p1.ideas);
});
test('public % uses only saved public contributions, null/zero retained and Warsaw close month deduped',()=>{
 const e=entry(),c=close(e,100,0),a=idea({entries:[e],followUps:[c],observation:{state:'completed'}}),s=snapshot([a]);s.journal.views['eur-usd|2026-10']={ideas:[a]};const p=publicJournalPage(s,'2026-11');assert.deepEqual(p.monthResult,{known:1,missing:0,resultR:0});assert.equal(p.ideas[0].resultR,0);assert.equal(publicJournalPage(s,'2026-10').monthResult.resultR,null);
 a.followUps[0].change.resultPct=null;assert.deepEqual(publicJournalPage(s,'2026-11').monthResult,{known:0,missing:1,resultR:null});assert.equal(publicJournalPage(s,'2026-11').ideas[0].resultR,null);
 a.followUps=[close(e,40,0.4),close(e,60,-1)];assert.equal(publicJournalPage(s,'2026-11').monthResult.resultR,-0.6);assert.equal(publicJournalPage(s,'2026-11').ideas[0].resultR,-0.6);
 const source=readFileSync(new URL('../../public-site/components/Journal.tsx',import.meta.url),'utf8');assert(!/fetch\(|owner-overview|New idea|JournalOverview/.test(source));assert(source.includes('owner={false} writable={false}'));assert(source.includes('JournalIdeaBoard'));
});
