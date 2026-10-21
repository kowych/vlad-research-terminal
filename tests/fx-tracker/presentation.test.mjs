import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadModule} from './module-loader.mjs';
import {readFixture,scenarioInput} from './replay.mjs';
const {matchesMarketFilter,stateLabel,MARKET_FILTERS,availableMarketFilters}=await loadModule('../../lib/fx-tracker/presentation.ts');
const {analyseTracker}=await loadModule('../../lib/fx-tracker/analysis.ts');
for(const scenario of readFixture('scenarios.json')) {
 test(`state filters preserve ranked markets: ${scenario.id}`,()=>{
  const a=analyseTracker(scenarioInput(scenario),scenario.now);
  assert.deepEqual(a.cards.filter(c=>matchesMarketFilter(c.state,'all')).map(c=>c.pair),a.order);
  for(const filter of MARKET_FILTERS.filter(f=>f.value!=='all')) {
   assert(a.cards.filter(c=>matchesMarketFilter(c.state,filter.value)).every(c=>c.state===filter.value));
  }
 });
}
test('presentation labels are plain and every classifier state is selectable',()=>{
 for(const state of ['ready','hot','elev','coil','calm']){
  assert(MARKET_FILTERS.some(f=>f.value===state));assert(!/\p{Extended_Pictographic}/u.test(stateLabel(state)));
 }
 assert(!MARKET_FILTERS.some(f=>f.value==='watchlist'));
 assert.equal(matchesMarketFilter('unknown','hot'),false);
});

test('only populated state filters appear, with accurate counts',()=>{
 const filters=availableMarketFilters([{state:'hot'},{state:'hot'},{state:'elev'},{state:'calm'}]);
 assert.deepEqual(filters.map(({value,count})=>({value,count})),[
  {value:'all',count:4},{value:'screening',count:0},{value:'hot',count:2},{value:'elev',count:1},{value:'calm',count:1},
 ]);
 assert.deepEqual(availableMarketFilters([]).map(({value,count})=>({value,count})),[{value:'all',count:0},{value:'screening',count:0}]);
});

test('volatility label cannot imply permission to enter',()=>{assert.equal(stateLabel('ready'),'Catalyst + volatility');assert.doesNotMatch(stateLabel('ready'),/ready/i);});

const {assetCategory,matchesAssetFilter,ASSET_FILTERS}=await loadModule('../../lib/fx-tracker/presentation.ts');
test('asset filters use canonical identities, including crosses and DXY',()=>{
 for(const id of ['eur-usd','aud-nzd','eur-chf','usd-pln'])assert.equal(assetCategory(id),'forex');
 for(const id of ['dxy','sp500','nas100','ger40','eu50'])assert.equal(assetCategory(id),'index');
 assert.equal(assetCategory('btc-usd'),'crypto');assert.equal(assetCategory('xau-usd'),'commodity');
 assert.equal(matchesAssetFilter('not-in-catalog','forex'),false);assert.equal(matchesAssetFilter('not-in-catalog','all'),true);
 for(const filter of ASSET_FILTERS)assert.equal(matchesAssetFilter('aud-nzd',filter.value),['all','forex'].includes(filter.value));
});
test('asset, state and search filters intersect without replacing the source list',()=>{
 const rows=[{instrumentId:'aud-nzd',state:'hot',symbol:'AUD/NZD'},{instrumentId:'btc-usd',state:'hot',symbol:'BTC/USD'},{instrumentId:'eur-usd',state:'calm',symbol:'EUR/USD'}];
 assert.deepEqual(rows.filter(r=>matchesAssetFilter(r.instrumentId,'forex')&&matchesMarketFilter(r.state,'hot')&&r.symbol.includes('AUD')).map(r=>r.instrumentId),['aud-nzd']);
});
