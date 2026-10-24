// Explicit legacy source input; no browser launch and no provider requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source=fs.readFileSync(process.env.LEGACY_TRACKER_TEST_SOURCE??new URL('../providers/legacy_html_reference.txt',import.meta.url),'utf8');
const scripts=source.includes('<script')?[...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n'):source;
const tree=ts.createSourceFile('legacy.js',scripts,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
const functions=tree.statements.filter(n=>ts.isFunctionDeclaration(n)&&['fetchBatch','fetchAllOHLC'].includes(n.name?.text)).map(n=>n.getText(tree)).join('\n');

test('legacy direct HTML request fails before fetch',async()=>{
 const context=vm.createContext({fetch(){assert.fail('HTTP forbidden');}});
 vm.runInContext(functions,context);
 await assert.rejects(vm.runInContext("fetchBatch(['EUR/USD'])",context),/acquisition disabled/);
});
test('legacy refresh retains TD cache while checking non-TD sources without re-dating it',async()=>{
 const calls=[];const price={candles:[{date:'2026-10-01'}]},raw=[{datetime:'2026-10-01'}];
 const status={},button={};
 const context=vm.createContext({document:{getElementById:id=>id==='fetch-status'?status:button},
  fetch(){assert.fail('Real HTTP forbidden');},fetchGen:0,ohlcData:{'EUR/USD':price},rawOhlc:{'EUR/USD':raw},
  YAHOO_SYMBOLS:{SP500:'^GSPC'},PAIRS:['EUR/USD','SP500'],
  fetchYahooPair:async()=>calls.push('yahoo'),fetchTodayEvents:async()=>calls.push('calendar'),fetchMacroNews:async()=>calls.push('news'),
  renderVolCatalyst:()=>calls.push('render'),saveLiveCache(){assert.fail('Old TD data must not receive new cache timestamp');},
  setTimeout(){},Date,console});
 button.setAttribute=()=>{};button.removeAttribute=()=>{};
 vm.runInContext(functions,context);await vm.runInContext('fetchAllOHLC()',context);
 assert.equal(context.ohlcData['EUR/USD'],price);assert.equal(context.rawOhlc['EUR/USD'],raw);
 assert.deepEqual(calls,['yahoo','calendar','news','render']);assert.match(status.textContent,/Twelve Data disabled/);
});
