import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {loadModule} from './module-loader.mjs';
const {MARKET_CATALOG:c,resolveInstrument,trackerSeries,resolveProviderSeries}=await loadModule('../../lib/market/catalog.ts');
const {assessFreshness,expectedClosedDate}=await loadModule('../../lib/market/freshness.ts');
const {sourceRecords,buildSnapshot}=await loadModule('../../lib/fx-tracker/core.ts');
const {analyseTracker,snapshotInput}=await loadModule('../../lib/fx-tracker/analysis.ts');
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/input.json',import.meta.url),'utf8'));
const now=new Date('2026-09-21T13:15:34Z');
const times={sourcePublishedAt:null,acquiredAt:null,lastSuccessfulCheckAt:null,availableAt:null};
const quality=(overrides={})=>assessFreshness({present:true,referenceAt:now.toISOString(),times,asOf:now,expectedClosedDate:'2026-09-18',latestClosedDate:'2026-09-18',closedBars:29,...overrides});

test('Canonical instruments include6screening minors while legacy Tracker selection stays fixed',()=>{
 assert.equal(c.instruments.length,24);assert.equal(c.series.length,48);assert.equal(c.trackerSeriesIds.length,17);
 for(const collection of [c.instruments,c.series,c.providers,c.sessions])assert.equal(new Set(collection.map(x=>x.id)).size,collection.length);
 const aliases=new Set();for(const i of c.instruments){for(const alias of [i.id,...i.aliases]){assert(!aliases.has(alias.toUpperCase()));aliases.add(alias.toUpperCase());}assert.equal(resolveInstrument(i.id).id,i.id);if(c.series.some(s=>s.instrumentId===i.id&&s.selectionPolicy==='tracker-legacy-v1'))assert.equal(trackerSeries(i.label).instrumentId,i.id);else assert.throws(()=>trackerSeries(i.label));}
 assert.equal(resolveInstrument(' XAU / USD ').id,'xau-usd');assert.equal(resolveInstrument('wti-crude').id,'wti-crude');assert.equal(resolveInstrument('CL=F'),null);assert.equal(resolveProviderSeries('yahoo','CL=F').instrumentId,'wti-crude');assert.equal(resolveProviderSeries('twelve-data','CL=F'),null);
 assert.equal(resolveInstrument('unknown'),null);assert.throws(()=>trackerSeries('unknown'));
 for(const s of c.series){assert(resolveInstrument(s.instrumentId));assert(c.providers.some(p=>p.id===s.providerId));assert(c.sessions.some(p=>p.id===s.sessionId));for(const id of s.dependencies)assert(c.series.some(s=>s.id===id));}
});
test('WTI/silver futures proxies, cash indices and crypto sessions remain explicit',()=>{
 assert.equal(trackerSeries('USOIL').instrumentId,'wti-crude');assert.equal(trackerSeries('USOIL').providerSymbol,'CL=F');assert.equal(trackerSeries('XAG/USD').kind,'futures-proxy');
 assert.equal(trackerSeries('SP500').kind,'cash-index');assert.equal(trackerSeries('SP500').sessionId,'yahoo-warsaw-projected-date');assert.equal(trackerSeries('BTC/USD').sessionId,'crypto-warsaw-requested-date');
 assert(resolveInstrument('EUR/USD').exposures.some(e=>e.kind==='policy-area'&&e.target==='EA'));
 assert.equal(trackerSeries('DXY').dependencies.length,5);assert.equal(trackerSeries('DXY').formulaVersion,'tracker-dxy-sek-omitted-v1');
});
test('fresh acquisition cannot conceal a missing closed bar or insufficient history',()=>{
 const gap=quality({latestClosedDate:'2026-09-17',times:{...times,acquiredAt:now.toISOString()}});
 assert.equal(gap.acquisition,'fresh');assert.equal(gap.state,'stale');assert.equal(gap.eligible,false);assert(gap.reasons.includes('missing-expected-closed-bar'));
 const thin=quality({closedBars:2});assert.equal(thin.state,'fresh');assert.equal(thin.history,'insufficient');assert.equal(thin.eligible,false);
});
test('publication, acquisition, unknown timestamps and availability remain separate',()=>{
 const q=quality();assert.equal(q.referenceStatus,'fresh');assert.equal(q.acquisition,'unknown');assert.equal(q.times.acquiredAt,null);assert.equal(q.holidayAware,false);
 assert.equal(quality({referenceAt:'invalid'}).state,'unknown');assert.equal(quality({referenceAt:'2027-01-01T00:00:00Z'}).state,'unknown');
 assert.equal(quality({times:{...times,availableAt:'2026-09-21T14:00:00Z'}}).eligible,false);
 assert.equal(quality({referenceAt:'2026-09-20T00:00:00Z',times:{...times,acquiredAt:now.toISOString()}}).state,'stale');
 assert.equal(quality({present:false}).state,'missing');assert.equal(quality({sourceStatus:'stale-cache'}).state,'stale');
 assert.equal(quality({referenceAt:new Date(now.getTime()-18*3600_000).toISOString()}).state,'fresh');
});
test('provisional closed-date policy preserves DST/weekend and crypto differences',()=>{
 for(const date of ['2026-03-29T12:00:00Z','2026-10-25T12:00:00Z']){assert.equal(new Date(expectedClosedDate(new Date(date),false)+'T12:00:00Z').getUTCDay(),5);assert.equal(new Date(expectedClosedDate(new Date(date),true)+'T12:00:00Z').getUTCDay(),6);}
});
test('legacy caches gain IDs without changing bars; derived DXY inherits failed dependency quality',()=>{
 const records=sourceRecords('LEVELS_DATA',{generated_epoch:now.getTime()/1000,pairs:fixtures.pairs},'vault-json',now);
 const snap=buildSnapshot(records,[],now);assert.equal(snap.markets.length,17);
 for(const m of snap.markets){assert.equal(m.seriesId,trackerSeries(m.instrument).id);assert.equal(m.instrumentId,resolveInstrument(m.instrument).id);assert.equal(m.quality.times.acquiredAt,null);}
 const cards=analyseTracker(snapshotInput(snap),snap.observedAt).cards;
 for(const card of cards)assert.equal(card.instrumentId,resolveInstrument(card.pair).id);
 const broken=buildSnapshot(records.filter(r=>r.key!=='market:USD/JPY'),[],now);
 assert.equal(broken.derivedSeries[0].available,false);assert.equal(broken.derivedSeries[0].quality.state,'missing');assert.equal(broken.derivedSeries[0].quality.eligible,false);
});

test('tagged cache cannot relabel bars from another series',()=>{
 const records=sourceRecords('LEVELS_DATA',{generated_epoch:now.getTime()/1000,pairs:fixtures.pairs},'vault-json',now);
 records.find(r=>r.key==='market:USOIL').payload.seriesId='unrelated-series';
 const market=buildSnapshot(records,[],now).markets.find(m=>m.instrument==='USOIL');
 assert.equal(market.identityValid,false);assert.equal(market.bars.length,0);assert.equal(market.quality.eligible,false);assert(market.quality.reasons.includes('identity-mismatch'));
});

test('the same freshness shape accepts explicit cadence-specific policy without a D1 history rule',()=>{
 const q=assessFreshness({present:true,referenceAt:'2026-09-20T00:00:00Z',times,asOf:now},
 {id:'test-observation-monthly-v1',maxAgeMs:40*86400_000,futureToleranceMs:0,sessionModel:null,holidayAware:false});
 assert.equal(q.policyId,'test-observation-monthly-v1');assert.equal(q.state,'fresh');assert.equal(q.history,'not-applicable');assert.equal(q.barCoverage,'not-applicable');
});

test('DXY requires aligned dates, not merely five nonempty histories',()=>{
 const records=sourceRecords('LEVELS_DATA',{generated_epoch:now.getTime()/1000,pairs:fixtures.pairs},'vault-json',now);
 const yen=records.find(r=>r.key==='market:USD/JPY');yen.payload.bars=yen.payload.bars.map(b=>({...b,datetime:b.datetime.replace('2026','2025')}));
 const derived=buildSnapshot(records,[],now).derivedSeries[0];assert.equal(derived.available,false);assert.equal(derived.quality.eligible,false);assert.equal(derived.quality.history,'insufficient');
});
