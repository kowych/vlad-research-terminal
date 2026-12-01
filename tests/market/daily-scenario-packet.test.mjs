import test from 'node:test';
import assert from 'node:assert/strict';
import {occurrence,scenarioInputs,publication as buildPublication} from './fixtures/daily-scenario.mjs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const api=await import(moduleUrl(new URL('../../lib/research/daily-scenario-packet.ts',import.meta.url)));
const context=await import(moduleUrl(new URL('../../lib/research/daily-scenario-context.ts',import.meta.url)));
const detectors=await import(moduleUrl(new URL('../../lib/research/daily-scenario-detectors.ts',import.meta.url)));
const publication=items=>buildPublication(items,'2026-10-26T16:00:00.000Z');
const cutoff='2026-10-26T16:00:00.000Z',H4=14400000,iso=t=>new Date(t).toISOString();
const scenarioFixture=()=>scenarioInputs(context);

test('120 separate D1/H4 closed numeric candles; missing optional context does not block technical',()=>{
 const p=api.buildScenarioPacket(scenarioFixture());assert.equal(p.status,'technical-ready');
 for(const tf of ['D1','H4']){const v=p.timeframes[tf];assert.equal(v.ohlc.length,120);assert.equal(v.lastClosedAt,v.expectedClosedAt);assert(v.ohlc.every(b=>Date.parse(b.end)<=Date.parse(cutoff)&&Date.parse(b.availableAt)<=Date.parse(cutoff)));}
 assert.equal(p.calendar.riskKnown,false);assert.equal(p.monetary,null);assert.equal(p.news.items.length,0);assert(p.limitations.some(s=>s.includes('Monetary')));
 assert(p.size.bytes<p.size.technicalBytes);assert(p.modelInput.timeframes.H4.ohlc.every(id=>typeof p.modelInput.bars.find(b=>b[0]===id)[3]==='number'));
});
test('one incomplete TF only limits that TF; neither usable blocks; unchanged clock knows weekend/session',()=>{
 const f=scenarioFixture();f.revisions=f.revisions.slice(0,-1);const p=api.buildScenarioPacket(f);assert.equal(p.timeframes.D1.status,'usable');assert.equal(p.timeframes.H4.status,'historical-or-insufficient');assert.equal(p.status,'technical-partial');
 assert.equal(api.buildScenarioPacket({...f,revisions:[]}).status,'input-blocked');
 assert.equal(api.expectedScenarioClose('D1','2026-10-25T12:00:00Z'),'2026-10-23T20:00:00.000Z');
 assert.equal(api.expectedScenarioClose('H4','2026-10-25T12:00:00Z'),'2026-10-24T00:00:00.000Z');
});
test('cutoff excludes future/late revisions and forming candles; current quote cannot repair missing history',()=>{
 const f=scenarioFixture(),copy=structuredClone(f.revisions.at(-1));copy.id='future';copy.close+=.1;copy.availableAt='2026-10-27T00:00:00Z';copy.collectedAt=copy.availableAt;
 const p=api.buildScenarioPacket({...f,revisions:[...f.revisions,copy]});assert(!JSON.stringify(p).includes('future'));assert(!p.timeframes.H4.ohlc.some(b=>b.id==='future'));
 const forming={...f.revisions.at(-1),availableAt:iso(Date.parse(cutoff)-3600000),collectedAt:iso(Date.parse(cutoff)-3600000)};
 const partial=api.buildScenarioPacket({...f,revisions:[...f.revisions.slice(0,-1),forming]});assert.equal(partial.timeframes.H4.status,'historical-or-insufficient');
 assert.throws(()=>api.buildScenarioPacket({...f,world:{...f.world,cutoff:'other'}}),/cutoff differs/);
});
test('stale price stays dated, not current position; pair packets do not share private context or bars',()=>{
 const f=scenarioFixture(),p=api.buildScenarioPacket({...f,price:{...f.price,date:'2026-10-20T00:00:00Z'}});assert.equal(p.price.status,'stale');assert.match(p.price.positionUse,/historical/);
 const j=api.buildScenarioPacket({...f,pair:'usd-jpy',revisions:f.revisions.map(b=>({...b,id:b.id.replace('eur','jpy'),inputId:b.inputId.replace('eur','jpy'),open:b.open+50,high:b.high+50,low:b.low+50,close:b.close+50})),price:null});
 assert(!JSON.stringify(j.timeframes).includes('eur-h4'));assert(j.macro.every(m=>m.currency!=='EUR'));
});
const zone=(id,low,high,state='untouched')=>({formation:{id,low,high,confirmedAt:cutoff},lifecycle:{state}});
test('bounded nearest above/below, inclusive consumed/unknown excluded; no far padding',()=>{
 const z=[zone('nearAbove',102,103),zone('otherAbove',104,105),zone('below',96,97),zone('touched',100,101,'touched'),zone('unknown',98,99,'unknown'),zone('far',300,301)];
 assert.deepEqual(api.selectScenarioZones(z,[{low:90,high:110}],100).map(z=>z.formation.id),['nearAbove','below']);
 assert.equal(api.selectScenarioZones(z,[{low:90,high:110}],100).length,2,'Do not add further far levels to fill per-kind quotas');
});
test('formation origins and structural anchors resolve, raw/model prices are identical, no entry/claims contract',()=>{
 const p=api.buildScenarioPacket(scenarioFixture());
 for(const tf of ['D1','H4']){const v=p.timeframes[tf],bars=new Map([...v.ohlc,...v.anchors].map(b=>[b.id,b]));for(const z of v.zones){assert.equal(z.lifecycle.state,'untouched');for(const id of [...z.formation.formationBarIds,...z.formation.atrBarIds])assert(bars.has(id),'Source anchor missing '+id);assert(Date.parse(z.formation.knownAt)<=Date.parse(cutoff));}
  p.modelInput.timeframes[tf].ohlc.forEach((id,i)=>{const row=p.modelInput.bars.find(b=>b[0]===id);assert.equal(p.sourceIndex[id],v.ohlc.slice(tf==='D1'?-12:-18)[i].id);assert.equal(row[6],v.ohlc.slice(tf==='D1'?-12:-18)[i].close);});
 }
 for(const k of ['claims','allowedPriceBias','entry','targets','stopLoss'])assert.equal(k in p.modelInput,false);
 assert.equal(p.version,'daily-scenario-v1-packet-bb-1');
});
test('a gap cannot certify untouched; corrected evidence changes source revision, not semantic identity',()=>{
 const f=scenarioFixture();f.revisions=f.revisions.filter((_,i)=>i!==f.revisions.length-8);const p=api.buildScenarioPacket(f);assert(p.timeframes.H4.issues.some(s=>s.startsWith('history-gap')));assert.equal(p.timeframes.H4.status,'historical-or-insufficient');
 for(const v of Object.values(p.timeframes))for(const z of v.zones){assert.equal(z.lifecycle.state,'untouched');assert.equal(z.lifecycle.gaps.length,0);assert.equal(z.lifecycle.unobservedCrossing,null);}
 assert.equal(detectors.CALIBRATION_VARIANTS[1].impulseAtr,.75);
});
test('an old selected zone carries all formation/ATR anchors beyond 120 OHLC; a missing lifecycle bar removes it',()=>{
 const f=scenarioFixture(),i=f.revisions.findIndex((b,i,all)=>i>25&&Date.parse(b.start)-Date.parse(all[i-1].start)===H4&&Date.parse(all[i+1].start)-Date.parse(b.start)===H4);
 f.revisions=f.revisions.map((b,n)=>({...b,open:n>i?105:100,high:n>i?106:101,low:n>i?104:99,close:n>i?105:100}));
 Object.assign(f.revisions[i],{open:100,high:104.5,low:99.5,close:104});Object.assign(f.revisions[i+1],{open:105,high:106,low:103,close:105});f.price.price=105;
 const p=api.buildScenarioPacket(f),v=p.timeframes.H4,z=v.zones.find(z=>z.formation.kind==='fvg-up');assert(z);assert(v.anchors.length>=17);assert(Date.parse(z.formation.formedAt)<Date.parse(v.ohlc[0].start));
 const sources=new Set([...v.ohlc,...v.anchors].map(b=>b.id));assert([...z.formation.formationBarIds,...z.formation.atrBarIds].every(id=>sources.has(id)));
 const hole=api.buildScenarioPacket({...f,revisions:f.revisions.filter((_,n)=>n!==i+20)});assert(!hole.timeframes.H4.zones.some(other=>other.formation.id===z.formation.id),'Incomplete old lifecycle cannot claim untouched');
 const oldSnapshot=api.buildScenarioPacket({...f,revisions:f.revisions.slice(0,-1)});assert(Object.values(oldSnapshot.timeframes).flatMap(v=>v.zones).every(z=>z.scope==='historical'),'Even usable D1 cannot present an old H4-observed lifecycle as current');
});
test('shared world once; pair relevance, exact occurrence dedup; different same-topic events survive',()=>{
 const usd=occurrence('usd'),jpy=occurrence('jpy','JPY'),v=publication([usd,jpy,usd]);const world=context.buildScenarioWorld(cutoff,v,{},null);
 assert.equal(world.items.length,2);assert.deepEqual(context.scenarioPairNews(world,'eur-usd').items.map(i=>i.id),['usd']);assert.equal(context.scenarioPairNews(world,'usd-jpy').items.length,2);
 assert(world.items.every(i=>i.sources.length&&i.relevance[0].reason));
});
test('news max8 with both legs; unknown world links excluded; old archive is not ongoing',()=>{
 const items=Array.from({length:12},(_,i)=>occurrence('usd'+i)),jpy=occurrence('jpy','JPY'),old=occurrence('old','USD','2026-10-01T10:00:00Z'),future=occurrence('future','USD','2026-10-27T10:00:00Z'),unknown=occurrence('unknown');unknown.event.editorial.channel='politics';
 const world=context.buildScenarioWorld(cutoff,publication([...items,jpy,old,future,unknown]),{},null),selected=context.scenarioPairNews(world,'usd-jpy');assert.equal(selected.items.length,8);assert(selected.items.some(i=>i.id==='jpy'));assert(selected.omittedByLimit>0);assert(!world.items.some(i=>['old','future','unknown'].includes(i.id)));assert(world.omitted.olderWithoutContinuation);assert(world.omitted.unknownLink);
});
test('old context only with explicit known upcoming calendar occurrence; absent calendar is unknown risk',()=>{
 const old=occurrence('old','USD','2026-10-01T10:00:00Z');old.e.calendarOccurrenceId='release';
 const calendar={events:[{occurrenceId:'release',title:'Policy announcement',currency:'USD',providerTimestamp:'2026-10-28T10:00:00Z',availableAt:cutoff,observedAt:cutoff}],coverage:{},hasMore:false};
 const world=context.buildScenarioWorld(cutoff,publication([old]),{},calendar);assert.equal(world.items.length,1);assert.match(world.items[0].continuation.reason,/Explicit link/);
 assert.equal(context.scenarioCalendar(null,'eur-usd',cutoff).riskKnown,false);
});
test('existing public DTO drops an injected pilot at top level and nested in pair/card payloads',async()=>{
 const {publicDailySnapshot}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-publication.ts',import.meta.url)));
 const canary='PRIVATE_SCENARIO_CANARY',out=publicDailySnapshot({scenario:canary,pairResearch:{'eur-usd':{scenario:canary,analysis:{id:'eur-usd',scenario:canary}}},assessment:{cards:[{pair:'EUR/USD',scenario:canary}]}});
 assert(!JSON.stringify(out).includes(canary));assert(!('scenario' in out));
});
