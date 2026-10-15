import assert from 'node:assert/strict';import {test} from 'node:test';import {loadModule} from './module-loader.mjs';import {readFixture,scenarioInput} from './replay.mjs';
const {dailyMarkets}=await loadModule('../../lib/fx-tracker/daily-markets.ts'),{analyseTracker}=await loadModule('../../lib/fx-tracker/analysis.ts'),{availableMarketFilters,matchesMarketFilter}=await loadModule('../../lib/fx-tracker/presentation.ts');
const now='2026-10-15T12:30:00Z';
const point={id:'p',kind:'fvg-up',timeframe:'W1',low:1,high:2,retired:false,fill:0,touchAt:null,location:'near',distanceAtr:.1};
const row=(id='eur-jpy',extra={})=>({instrumentId:id,symbol:'EUR/JPY',state:'current',price:2.01,priceAt:now,nextCheckAt:'2026-10-15T16:02:00Z',nearest:point,points:[point],...extra});
test('Screening is a subset of one24market list with the same cards/order and no duplicates',()=>{
 const a=analyseTracker(scenarioInput(readFixture('scenarios.json')[0]),now),location={rows:[row(),row('eur-usd')]};
 const all=dailyMarkets(a.cards,location,now);assert.equal(all.length,24);assert.equal(new Set(all.map(r=>r.instrumentId)).size,24);
 for(const c of a.cards)assert.equal(all.find(r=>r.instrumentId===c.instrumentId).card,c);
 const chosen=all.filter(r=>matchesMarketFilter(r.state,'screening',r.screening));assert.deepEqual(chosen.map(r=>r.instrumentId),all.filter(r=>r.point).map(r=>r.instrumentId));assert(chosen.some(r=>r.instrumentId==='eur-jpy'&&r.card===null));
 assert.equal(availableMarketFilters(all).find(f=>f.value==='screening').count,2);
});
test('touched, partly filled, stale, missing and expired points never receive a screening badge',()=>{
 for(const extra of [{points:[{...point,touchAt:now}]},{points:[{...point,fill:.01}]},{points:[{...point,retired:true}]},{state:'stale'},{state:'missing'},{priceAt:'2026-10-15T06:00Z'},{nextCheckAt:'2026-10-15T08:02Z'}])assert.equal(dailyMarkets([],{rows:[row('eur-jpy',extra)]},now).find(r=>r.instrumentId==='eur-jpy').screening,false);
 const swing={...point,kind:'swing-high',timeframe:'D1',touchAt:now,fill:0};assert(dailyMarkets([],{rows:[row('eur-jpy',{points:[swing]})]},now).find(r=>r.instrumentId==='eur-jpy').screening);
});
