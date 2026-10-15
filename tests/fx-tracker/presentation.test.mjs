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
