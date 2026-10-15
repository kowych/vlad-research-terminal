import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {isRedNews,redNewsCategory}=await import(moduleUrl(new URL('../../lib/market/red-news.ts',import.meta.url)));
const e=(title,currency='USD',impact='High')=>({title,currency,impact});
test('red-news policy admits only consumer inflation/PCE, US NFP and decisions',()=>{
 for(const [currency,titles] of Object.entries({USD:['CPI m/m','Core CPI y/y','Core PCE Price Index m/m','PCE Price Index y/y','Non-Farm Employment Change','Nonfarm Payrolls','Federal Funds Rate'],EUR:['CPI Flash Estimate y/y','Core CPI Flash Estimate y/y','Main Refinancing Rate'],GBP:['CPI y/y','Official Bank Rate'],JPY:['National Core CPI y/y','BOJ Policy Rate'],AUD:['Trimmed Mean CPI q/q','Cash Rate'],NZD:['CPI q/q','Official Cash Rate'],CAD:['CPI m/m','Overnight Rate'],CHF:['CPI m/m','SNB Policy Rate']}))for(const title of titles)assert(isRedNews(e(title,currency)),currency+' '+title);
 assert.equal(redNewsCategory(e('Non-Farm Employment Change')),'nfp');assert.equal(redNewsCategory(e('Federal Funds Rate')),'rate');
});
test('High speeches, regional CPI, PPI, GDP, ADP, minutes and other jobs never veto',()=>{
 for(const title of ['Fed Chairman Warsh Speaks','BOE Gov Bailey Speaks','FOMC Meeting Minutes','FOMC Statement','FOMC Press Conference','Core PPI m/m','PPI y/y','Retail Sales m/m','GDP m/m','ADP Non-Farm Employment Change','Employment Change','Unemployment Rate','German Prelim CPI m/m','Tokyo Core CPI y/y','CPI Expectations'])assert(!isRedNews(e(title)),title);
 assert(!isRedNews(e('Non-Farm Employment Change','CAD')));assert(!isRedNews(e('CPI m/m','USD','Medium')));assert(!isRedNews(e('CPI m/m','XYZ')));
});
