import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {releaseComparison}=await loadModule('../../lib/calendar/comparison.ts');
const {resultContract,resultContracts,resultCoverage}=await loadModule('../../lib/calendar/result-contracts.ts');
const input={actual:'3.2%',forecast:'3.0%',title:'CPI y/y',currency:'USD',unit:'percent',baselineSameEvent:true,periodVerified:true};
test('signed difference uses percentage points and zero is retained',()=>{assert.equal(releaseComparison(input).label,'+0.2 percentage points');assert.equal(releaseComparison({...input,actual:'3.0%'}).value,0);});
test('quantity and index units remain explicit',()=>{assert.equal(releaseComparison({...input,title:'Non-Farm Employment Change',actual:'29K',forecast:'50K',unit:'thousands'}).label,'-21 K');assert.equal(releaseComparison({...input,title:'ISM Services PMI',actual:'55.1',forecast:'55.4',unit:'index'}).value,-0.3);});
test('unknown period, missing baseline, foreign currency and wrong units cannot compare',()=>{for(const patch of [{periodVerified:false},{baselineSameEvent:false},{forecast:null},{currency:'CNY'},{actual:'3.2K'},{unit:'index'},{actual:'NaN%'},{actual:'1e3%'}])assert.equal(releaseComparison({...input,...patch}).available,false);});

test('all reviewed currencies share one strict comparison contract',()=>{
 assert.equal(resultCoverage().length,8);
 for(const entry of resultContracts.entries){
  const suffix={percent:'%',thousands:'K',millions:'M',index:''}[entry.unit];
  const value={...input,currency:entry.currency,title:entry.title,unit:entry.unit,actual:'2'+suffix,forecast:'1'+suffix};
  assert.equal(releaseComparison(value).value,1,entry.currency+' '+entry.title);
  assert.equal(releaseComparison({...value,periodVerified:false}).available,false);
  assert.equal(releaseComparison({...value,baselineSameEvent:false}).available,false);
 }
 assert.equal(new Set(resultContracts.entries.map(e=>e.currency+'|'+e.title)).size,resultContracts.entries.length);
 assert.equal(resultContract('EUR','Final Services PMI').region,'Euro area');
 assert.equal(resultContract('EUR','German Final Services PMI').region,'Germany');
 for(const [currency,title] of [['CAD','Non-Farm Employment Change'],['JPY','BOJ Policy Rate'],['GBP','MPC Official Bank Rate Votes'],['EUR','German 10-y Bond Auction']])assert.equal(resultContract(currency,title),null);
});
