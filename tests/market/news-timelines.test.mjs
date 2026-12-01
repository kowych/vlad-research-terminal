import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {occurrenceDay,occurrenceDateLabel,chronological,inTimelinePeriod,roleCountries,countryDevelopments,occurrenceHref,selectedTimelineChannel}=await import(moduleUrl(new URL('../../lib/news/developments.ts',import.meta.url)));
const event=(id,reportedAt=null,date={precision:'unknown',day:null,basis:'Not established'})=>({id,revisionId:'r',knownAt:'2026-10-07T12:00:00Z',previousRevisionId:null,title:id,summary:'',reportedAt,date,channel:'context',state:'reported',countries:['UA'],caseSlugs:['russia-ukraine'],roles:[],claims:[],evidence:[],legacyThreadIds:[id],reviewed:true});
test('country defaults to populated context, prefers Trading when available, and keeps an explicit empty choice',()=>{
 const context=event('context','2026-10-07T10:00:00Z'),trading={...context,id:'trading',decision:{assets:[]}};
 assert.equal(selectedTimelineChannel([context],null),'context');
 assert.equal(selectedTimelineChannel([context,trading],null),'essential');
 assert.equal(selectedTimelineChannel([context],'essential'),'essential');
 assert.equal(selectedTimelineChannel([trading],'context'),'context');
 assert.equal(selectedTimelineChannel([],'all'),'all');
 assert.equal(selectedTimelineChannel([],null),'essential');
});
test('country source status ages at read time and never borrows another country\'s fresh source',()=>{
 const at='2026-10-26T12:00:00Z';
 const version={id:'publication',asOf:'2026-10-26T09:00:00Z',publishedAt:'2026-10-26T09:00:00Z',payload:{events:[],health:[
  {name:'ECB',countries:['FR','DE'],status:'CURRENT',checkedAt:'2026-10-26T09:00:00Z',cadenceSeconds:900},
  {name:'US only',countries:['US'],status:'CURRENT',checkedAt:at,cadenceSeconds:900},
  {name:'EU Council',countries:['FR'],status:'ATTENTION',checkedAt:'2026-10-26T11:50:00Z',error:'1 invalid or conflicting items'},
  {name:'Unchecked',countries:['FR'],status:'PENDING'}
 ],developments:{occurrences:[],cases:[]}}};
 const before=JSON.stringify(version),data=countryDevelopments(version,'FR','available',at);
 assert.equal(data.sources.length,3);assert.deepEqual(data.sources.map(s=>s.status),['outdated','attention','pending']);
 assert.equal(data.sources[1].excludedItems,1);assert.equal(data.asOf,version.asOf);assert.equal(JSON.stringify(version),before);
 assert.deepEqual(countryDevelopments(null,'FR','missing',at).sources,[]);
});
test('Timeline never silently relabels a publisher time as an occurrence time',()=>{
 const e=event('late','2026-10-04T23:30:00Z');assert.equal(occurrenceDay(e),'2026-10-05');assert.match(occurrenceDateLabel(e),/^Reported 05 Oct/);assert.equal(e.date.day,null);
 const precise=event('exact',null,{precision:'date',day:'2026-10-01',basis:'Explicit reviewed date'});assert.equal(occurrenceDateLabel(precise),'01 Oct 2026');assert.equal(occurrenceDateLabel(event('unknown')),'Date unknown');
});
test('Day/week filters use Warsaw civil dates without an invented noon gate',()=>{
 const at='2026-10-07T05:00:00Z';const today=event('today',null,{precision:'date',day:'2026-10-07',basis:'Reviewed'});
 assert.equal(inTimelinePeriod(today,at,'day'),true);assert.equal(inTimelinePeriod(event('undated'),at,'week'),false);assert.equal(inTimelinePeriod(event('undated'),at,'retained'),true);
 for(const [day,expected] of [['2026-10-01',true],['2026-09-30',false],['2026-10-08',false]])assert.equal(inTimelinePeriod(event(day,null,{precision:'date',day,basis:'Reviewed'}),at,'week'),expected,day);
});
test('Chronology retains prior distinct actions and unknown dates without current-headline suppression',()=>{
 const older=event('first','2026-10-03T12:00:00Z'),newer=event('second','2026-10-04T12:00:00Z'),unknown=event('unknown');
 const inputs=[older,unknown,newer];assert.deepEqual(chronological(inputs).map(e=>e.id),['second','first','unknown']);assert.deepEqual(inputs.map(e=>e.id),['first','unknown','second']);
});
test('Claimants/location do not manufacture an actor and country membership is deduplicated',()=>{
 const roles=[{role:'claimant',country:'IR'},{role:'claimant',country:'US'},{role:'location',label:'Hormuz'},{role:'claimant',country:'IR'}];
 assert.deepEqual(roleCountries(roles),['IR','US']);assert.equal(roles.some(r=>r.role==='actor'),false);
});
test('Country developments survive missing macro metrics and keep country evidence separate from case scope',()=>{
 const version={id:'publication',asOf:'2026-10-07T12:00:00Z',publishedAt:'2026-10-07T12:00:01Z',payload:{events:[],developments:{schemaVersion:1,cases:[{id:'c',slug:'russia-ukraine',countries:['RU','UA']}],occurrences:[event('ua')],truncated:false}}};
 assert.equal(countryDevelopments(version,'UA','available').occurrences.length,1);assert.equal(countryDevelopments(version,'RU','available').occurrences.length,0);assert.equal(countryDevelopments(version,'RU','available').cases.length,1);
 assert.equal(countryDevelopments(null,'CH','missing').publicationId,null);
});
test('Legacy pinned publications keep their route and do not acquire current claims or cases',()=>{
 const saved={id:'old',asOf:'2026-10-04T12:00:00Z',publishedAt:'2026-10-04T12:00:01Z',payload:{events:[{id:'thread',title:'Old wording',countryIso2:['UA'],timeBasis:'unknown',occurredAt:'2026-10-04T12:00:00Z',relevance:'RESEARCH_SIGNAL',eventType:'security'}]}};
 const data=countryDevelopments(saved,'UA','stale');assert.equal(data.legacy,true);assert.equal(data.cases.length,0);assert.equal(data.occurrences[0].title,'Old wording');assert.equal(data.occurrences[0].claims.length,0);assert.equal(data.occurrences[0].reportedAt,null);
 assert.equal(occurrenceHref(data.occurrences[0],saved.id,true),'/macro/news/old#event-thread');
});
