import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {macroFxSeries}=await loadModule('../../lib/market/macro-fx.ts');
const {MARKET_CATALOG}=await loadModule('../../lib/market/catalog.ts');
const history={slug:'fx-usd',name:'Official FX',unit:'USD per local currency',sourceName:'ECB',freshness:'DELAYED',latest:{date:'2026-10-01',value:.5},asOfDate:'2026-10-01',ingestedAt:'2026-10-02',points:[{date:'2020-01-01',value:.25},{date:'2026-10-01',value:.5}]};
function snapshot(id,price=2,status='fresh'){
 return {schemaVersion:1,asOf:'2026-10-06T10:00:00Z',prices:{[id]:{instrumentId:id,seriesId:'series-'+id,price,date:'2026-10-06',generatedAt:'2026-10-06T10:00:00Z',quality:status,freshness:{times:{acquiredAt:'2026-10-06T10:00:00Z'}},provider:'Daily provider',bars:[{datetime:'2026-10-06',close:price},{datetime:'2026-10-05',close:price-0.1}]}}};
}
test('all supported currencies resolve their Daily instrument without changing quote direction',()=>{
 for(const [country,id] of [['DE','eur-usd'],['FR','eur-usd'],['IT','eur-usd'],['ES','eur-usd'],['GB','gbp-usd'],['AU','aud-usd'],['NZ','nzd-usd'],['CA','usd-cad'],['CH','usd-chf'],['JP','usd-jpy'],['PL','usd-pln']]){
  const result=macroFxSeries(country,snapshot(id),history);
  assert.equal(result.latest.value,2);assert.equal(result.fxQuote.instrumentId,id);assert.equal(result.points.at(-1).value,2);
  const usdBase=MARKET_CATALOG.instruments.find(i=>i.id===id).baseCurrency==='USD';
  assert.equal(result.unit,usdBase?'local currency per USD':'USD per local currency');
  assert.equal(result.points[0].value,usdBase?4:.25);assert.equal(result.points[0].segment,undefined);assert.equal(result.points.at(-1).segment,'daily');
 }
});
test('older official history retained; overlap removed; invalid/different units never spliced',()=>{
 const value=macroFxSeries('CA',snapshot('usd-cad'),history);assert.equal(value.fxQuote.historySource,'ECB');assert.equal(new Set(value.points.map(p=>p.date)).size,value.points.length);
 assert.equal(macroFxSeries('CA',snapshot('usd-cad'),{...history,unit:'index'}).points.length,2);
 assert.equal(macroFxSeries('CA',snapshot('usd-cad'),{...history,unit:'local currency per USD'}).points[0].value,.25);
 const corrupt={...history,points:[{date:'2020-01-01',value:0},{date:'2021-01-01',value:1e-320},{date:'2022-01-01',value:NaN}]};
 assert.equal(macroFxSeries('CA',snapshot('usd-cad'),corrupt).points.length,2);
});
test('no invented coverage, index substitution, double inversion or stale freshness',()=>{
 for(const country of ['US','CN','RU','UA','INVALID'])assert.equal(macroFxSeries(country,snapshot('eur-usd'),history),history);
 const invalid=snapshot('usd-cad');delete invalid.prices['usd-cad'];assert.equal(macroFxSeries('CA',invalid,history),history);
 assert.equal(macroFxSeries('CA',snapshot('usd-cad',NaN),history),history);
 assert.equal(macroFxSeries('CA',snapshot('eur-usd'),history),history);
 const future={...history,latest:{date:'2026-10-07',value:.5}};assert.equal(macroFxSeries('CA',snapshot('usd-cad'),future),future);
 assert.equal(macroFxSeries('CA',snapshot('usd-cad',2,'stale'),history).freshness,'DELAYED');
 assert.equal(macroFxSeries('GB',snapshot('gbp-usd')).points.length,2);
});
