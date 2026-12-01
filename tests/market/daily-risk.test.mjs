import test from 'node:test';
import assert from 'node:assert/strict';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {assessDailyRisk,dailyRiskLabel,visibleDailyRisk,dailyRiskReasons}=await loadModule('../../lib/market/daily-risk.ts');
const {buildSnapshot}=await loadModule('../../lib/fx-tracker/core.ts');
const at='2026-10-12T11:30:00Z',hours=h=>new Date(Date.parse(at)+h*3600000).toISOString();
const event=(id,extra={})=>({occurrenceId:id,revisionId:'r-'+id,title:'CPI',currency:'USD',impact:'High',providerTimestamp:hours(1),availableAt:hours(-1),observedAt:hours(-1),possibleSameReleaseIds:[],...extra});
const calendar=(events=[],extra={})=>({events,hasMore:false,coverage:{status:'partial',acquiredAt:hours(-1),availableAt:hours(-1),scheduleWeeks:[{snapshotId:'week',fromDate:'2026-10-11',toDate:'2026-10-18',acquiredAt:hours(-1),availableAt:hours(-1)}]},...extra});
const market=(instrumentId='eur-usd',extra={})=>({instrumentId,seriesId:'s-'+instrumentId,generatedAt:hours(-.1),identityValid:true,bars:[{datetime:'2026-10-12'}],latestBarDate:'2026-10-12',quality:{eligible:true,reasons:[],referenceAt:hours(-.1)},...extra});
const snapshot=(markets=[market()],derivedSeries=[])=>({markets,derivedSeries});
const assess=(events=[],id='eur-usd',s=snapshot(),c=calendar(events),exit)=>assessDailyRisk(id,s,c,at,exit);
test('October 14 CPI remains a veto in a retained current-week schedule, for FX and gold',()=>{
 const c=calendar([event('cpi',{providerTimestamp:'2026-10-14T12:30:00Z'})]);c.coverage.acquiredAt=c.coverage.availableAt='2026-10-12T16:30:00Z';
 for(const id of ['eur-usd','xau-usd']){const r=assessDailyRisk(id,snapshot([market(id)]),c,'2026-10-14T11:30:00Z');assert.equal(r.state,'skip');assert.equal(r.calendarStatus,'current');assert.equal(r.events[0].title,'CPI');assert(!dailyRiskReasons(r).includes('Refresh calendar'));}
});
test('full 72-hour selection precedes display limits; explicit earlier exit narrows veto',()=>{
 assert.equal(assess([event('tomorrow',{providerTimestamp:hours(30)})]).state,'skip');
 assert.equal(assess([event('at-end',{providerTimestamp:hours(72)})]).state,'skip');
 assert.equal(assess([event('outside',{providerTimestamp:hours(72.0001)})]).state,'review');
 const c=calendar([event('later',{providerTimestamp:hours(30)})]);assert.equal(assess([], 'eur-usd',snapshot(),c,hours(24)).state,'review');
 const r=assess(Array.from({length:25},(_,i)=>event(String(i),{providerTimestamp:hours(1+i)})));assert.equal(r.state,'skip');assert.equal(r.eventCount,25);assert.equal(r.events.length,20);
});
test('both FX currencies count; unrelated/medium/past releases do not veto',()=>{
 assert.equal(assess([event('eur',{currency:'EUR'})]).state,'skip');
 assert.equal(assess([event('cad',{currency:'CAD'}),event('medium',{impact:'Medium'}),event('past',{providerTimestamp:hours(-1)})]).state,'review');
 const dxy=snapshot([], [{instrumentId:'dxy',constituentSeriesIds:[],quality:{eligible:true,reasons:[],referenceAt:hours(-.1)}}]);
 assert.equal(assess([event('eur',{currency:'EUR'})],'dxy',dxy).state,'review');assert.equal(assess([event('usd')],'dxy',dxy).state,'skip');
});
test('only locally known latest revisions count, including changed impact/currency/time',()=>{
 assert.equal(assess([event('future',{availableAt:hours(.01)}),event('observed',{observedAt:hours(.01)})]).state,'review');
 const old=event('same');const changed=event('same',{revisionId:'new',observedAt:hours(-.5),availableAt:hours(-.5),impact:'Low'});
 assert.equal(assess([old,changed]).state,'review');assert.equal(assess([old,{...changed,availableAt:hours(.01)}]).state,'skip');
});
test('fresh current week cannot clear an unseen next week or unsupported currency',()=>{
 const c=calendar();c.coverage.acquiredAt=c.coverage.availableAt='2026-10-16T10:00:00Z';c.coverage.scheduleWeeks[0].acquiredAt=c.coverage.scheduleWeeks[0].availableAt='2026-10-16T10:00:00Z';
 const friday=snapshot([market('eur-usd',{bars:[{datetime:'2026-10-16'}],generatedAt:'2026-10-16T10:55:00Z'})]);
 assert.equal(assessDailyRisk('eur-usd',friday,c,'2026-10-16T11:00:00Z','2026-10-19T11:00:00Z').calendarStatus,'incomplete');
 c.coverage.scheduleWeeks.push({...c.coverage.scheduleWeeks[0],snapshotId:'next',fromDate:'2026-10-18',toDate:'2026-10-25'});
 assert.equal(assessDailyRisk('eur-usd',friday,c,'2026-10-16T11:00:00Z','2026-10-19T11:00:00Z').calendarStatus,'current');
 const r=assess([], 'usd-pln',snapshot([market('usd-pln')]));assert.equal(r.calendarStatus,'incomplete');
 const empty=calendar([],{coverage:{status:'partial',acquiredAt:hours(-1),availableAt:hours(-1)}});assert.equal(assess([], 'eur-usd',snapshot(),empty).state,'check-data');
 const paged=calendar([],{hasMore:true});assert.equal(assess([], 'eur-usd',snapshot(),paged).calendarStatus,'incomplete');
});
test('clock, missing calendar and future availability fail closed without a false risk-free result',()=>{
 for(const coverage of [{status:'missing',acquiredAt:null,availableAt:null},{status:'partial',acquiredAt:hours(1),availableAt:hours(1)}])assert.equal(assess([], 'eur-usd',snapshot(),calendar([],{coverage})).state,'check-data');
 assert.throws(()=>assess([], 'eur-usd',snapshot(),calendar(),hours(0)),/window/);assert.throws(()=>assessDailyRisk('bad',snapshot(),calendar(),at),/window/);
});
test('D1 freshness does not clear an old decision snapshot or a missing forming bar',()=>{
 const old=market('eur-usd',{generatedAt:hours(-1.01)});assert.equal(assess([], 'eur-usd',snapshot([old])).state,'check-data');
 const closed=market('eur-usd',{bars:[{datetime:'2026-10-13'}]});assert(assess([], 'eur-usd',snapshot([closed])).reasons.includes('no-forming-snapshot'));
 const insufficient=market('eur-usd',{quality:{eligible:false,reasons:['insufficient-closed-history']}});assert(dailyRiskReasons(assess([], 'eur-usd',snapshot([insufficient]))).includes('Insufficient D1 history'));
});
test('DXY propagates dependency ineligibility and current-day alignment failures',()=>{
 const derived={instrumentId:'dxy',constituentSeriesIds:['s-eur-usd'],quality:{eligible:false,reasons:['dependency-quality-ineligible'],referenceAt:hours(-.1)}};
 let r=assess([], 'dxy',snapshot([market()], [derived]));assert.equal(r.state,'check-data');assert(dailyRiskReasons(r).includes('Check DXY inputs'));
 derived.quality.eligible=true;derived.quality.reasons=[];r=assess([], 'dxy',snapshot([market('eur-usd',{latestBarDate:'2026-10-13'})], [derived]));assert(r.reasons.includes('no-forming-snapshot'));
});
test('sleeping tab/poll failure removes old positive status but preserves known future risk',()=>{
 const review=assess();assert.equal(visibleDailyRisk(review,hours(.1)).state,'check-data');assert.equal(visibleDailyRisk(review,at).state,'review');
 const skip=assess([event('cpi')]);assert.equal(visibleDailyRisk(skip,hours(.1)).state,'skip');assert.equal(visibleDailyRisk(skip,hours(2)).state,'check-data');
 assert.equal(visibleDailyRisk(undefined,at),undefined);assert.equal(dailyRiskLabel(undefined),'Check data');
});
test('Daily shows only today while retaining the saved 72-hour Context unchanged',()=>{
 const saved=assess([event('tomorrow',{providerTimestamp:hours(30)})]),original=structuredClone(saved);
 assert.equal(saved.state,'skip');
 assert.notEqual(visibleDailyRisk(saved,at).state,'skip');
 assert.equal(visibleDailyRisk(saved,at).events.length,0);
 assert(!visibleDailyRisk(saved,at).reasons.includes('red-news'));
 assert.notEqual(visibleDailyRisk(saved,hours(.1)).state,'skip');
 assert.equal(visibleDailyRisk(saved,hours(29)).state,'skip');
 assert.equal(visibleDailyRisk(saved,hours(29)).events[0].occurrenceId,'tomorrow');
 assert.deepEqual(saved,original);
 const today=visibleDailyRisk(assess([event('today'),event('later',{providerTimestamp:hours(30)})]),at);
 assert.equal(dailyRiskLabel(today),'Skip · red news');assert.deepEqual(today.events.map(e=>e.occurrenceId),['today']);
});
test('saved Daily changes at Warsaw midnight on both sides of the DST change',()=>{
 for(const [before,midnight] of [['2026-10-24T21:59:59Z','2026-10-24T22:00:00Z'],['2026-10-25T22:59:59Z','2026-10-25T23:00:00Z']]){
  const saved={...assess([event('midnight')]),assessedAt:before,events:[{...assess([event('midnight')]).events[0],scheduledAt:midnight}]};
  assert.notEqual(visibleDailyRisk(saved,before).state,'skip');
  assert.equal(visibleDailyRisk(saved,midnight).state,'skip');
  assert.notEqual(visibleDailyRisk(saved,new Date(Date.parse(midnight)+86400000+3600000).toISOString()).state,'skip');
 }
});
test('today follows Warsaw rather than UTC; weekend Skip remains separate',()=>{
 const now='2026-10-26T23:15:00Z';
 const saved={...assess([event('today')]),assessedAt:now,events:[{...assess([event('today')]).events[0],scheduledAt:'2026-10-26T23:30:00Z'}]};
 assert.equal(visibleDailyRisk(saved,now).state,'skip');
 const weekend=assessDailyRisk('eur-usd',snapshot(),calendar(),'2026-10-17T11:00:00Z');
 assert.equal(dailyRiskLabel(visibleDailyRisk(weekend,weekend.assessedAt)),'Skip · weekend');
});
test('invalid release time remains an explicit data problem; duplicate occurrences do not inflate counts',()=>{
 assert.equal(assess([event('bad',{providerTimestamp:'unknown'})]).state,'check-data');
 assert.equal(assess([event('a'),event('a')]).eventCount,1);
});
test('60 provider rows pass the unchanged history gate; shorter history is visibly ineligible',()=>{
 const bars=Array.from({length:60},(_,i)=>({datetime:new Date(Date.parse('2026-10-14T12:00:00Z')-i*86400000).toISOString().slice(0,10),open:1,high:1.02,low:.98,close:1.01}));
 const record=n=>({key:'market:EUR/USD',generatedAt:'2026-10-14T11:30:00Z',importedAt:'2026-10-14T11:30:00Z',provider:'fixture',transport:'manual-refresh',payload:{bars:bars.slice(0,n),acquiredAt:'2026-10-14T11:30:00Z',instrumentId:'eur-usd',seriesId:'eur-usd.twelvedata.d1.v1'}});
 // Use the catalogue's actual source identity rather than a guessed provider series.
 const {payload}=record(60);delete payload.seriesId;
 const snap=n=>buildSnapshot([{...record(n),payload:{...payload,bars:bars.slice(0,n)}}],[],new Date('2026-10-14T11:30:00Z'));
 assert.equal(snap(60).markets[0].quality.eligible,true);assert.equal(snap(20).markets[0].quality.history,'insufficient');
});

test('default holding window ends Friday 21:00 Warsaw; explicit weekend hold is refused',()=>{
 const wed='2026-10-14T11:30:00Z';
 const r=assessDailyRisk('eur-usd',snapshot(),calendar(),wed);
 assert.equal(r.until,'2026-10-16T19:00:00.000Z');assert.equal(r.flatAt,r.until);
 const planned=assessDailyRisk('eur-usd',snapshot(),calendar(),wed,'2026-10-17T11:30:00Z');
 assert.equal(planned.state,'skip');assert(planned.reasons.includes('weekend-hold'));
 assert.equal(assessDailyRisk('eur-usd',snapshot(),calendar(),'2026-10-16T19:00:00Z').state,'skip');
 assert.equal(dailyRiskLabel(assessDailyRisk('eur-usd',snapshot(),calendar(),'2026-10-17T11:00:00Z')),'Skip · weekend');
 // The deadline follows Warsaw's offset before/after the autumn transition.
 assert.equal(assessDailyRisk('eur-usd',snapshot(),calendar(),'2026-10-28T11:30:00Z').flatAt,'2026-10-30T20:00:00.000Z');
});

test('only whitelisted red news can skip; noncore High events stay context',()=>{
 const ignored=['Fed Chairman Warsh Speaks','Core PPI m/m','Retail Sales m/m','GDP m/m','ADP Non-Farm Employment Change','Unemployment Rate'];
 assert.equal(assess(ignored.map((title,i)=>event('other-'+i,{title}))).state,'review');
 for(const title of ['CPI m/m','Core PCE Price Index m/m','Non-Farm Employment Change','Federal Funds Rate'])assert.equal(assess([event(title,{title})]).state,'skip');
 const current=event('revised',{title:'CPI m/m'}),changed={...current,revisionId:'changed',observedAt:hours(-.5),title:'Fed Chairman Warsh Speaks'};assert.equal(assess([current,changed]).state,'review');
});
test('minor uses its native H4 snapshot for data checks and both currencies for red news',()=>{
 const poi={state:'current',price:1,priceAt:hours(-.1),coverage:{h4Bars:30,d1Bars:30}};
 const r=assessDailyRisk('eur-jpy',snapshot([]),calendar([event('rate',{currency:'JPY',title:'BOJ Policy Rate'})]),at,undefined,poi);assert.equal(r.state,'skip');assert(!r.reasons.includes('missing-data'));
 assert.equal(assessDailyRisk('eur-jpy',snapshot([]),calendar(),at,undefined,poi).state,'review');
 assert.equal(assessDailyRisk('eur-jpy',snapshot([]),calendar(),at,undefined,{...poi,state:'missing'}).state,'check-data');
});

test('current-week schedule remains usable after six hours; last week never clears today',()=>{
 const c=calendar();c.coverage.acquiredAt=c.coverage.availableAt='2026-10-11T10:00:00Z';c.coverage.scheduleWeeks[0].acquiredAt=c.coverage.scheduleWeeks[0].availableAt='2026-10-11T10:00:00Z';
 assert.equal(assess([], 'eur-usd',snapshot(),c).calendarStatus,'current');
 c.coverage.scheduleWeeks[0].fromDate='2026-10-04';c.coverage.scheduleWeeks[0].toDate='2026-10-11';
 assert.equal(assess([], 'eur-usd',snapshot(),c).calendarStatus,'stale');
 assert.equal(assess([], 'eur-usd',snapshot(),c).state,'check-data');
});
