import test from 'node:test';import assert from 'node:assert/strict';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {priceReturn,positionQuotes}=await loadModule('../../lib/positions/performance.ts');
const {contentInput}=await loadModule('../../lib/positions/contracts.ts');
const quote=price=>({price,date:'2026-10-06',quality:'fresh',provider:'fixture'});
test('signed percent and price change account for Long/Short and zero',()=>{
 assert.deepEqual(priceReturn('100','LONG',quote(110)),{change:10,percent:10});assert.deepEqual(priceReturn('100','SHORT',quote(110)),{change:-10,percent:-10});assert.deepEqual(priceReturn('100','SHORT',quote(90)),{change:10,percent:10});assert.deepEqual(priceReturn('100','LONG',quote(100)),{change:0,percent:0});
});
test('missing entry/direction/quote and invalid numbers withhold return',()=>{
 for(const p of [undefined,'','0','-1','Infinity','bad'])assert.equal(priceReturn(p,'LONG',quote(2)),null);
 assert.equal(priceReturn('2','NEUTRAL',quote(3)),null);assert.equal(priceReturn('2','LONG',undefined),null);assert.equal(priceReturn('2','LONG',quote(NaN)),null);
});
test('entry parsing accepts decimal comma/point and preserves old empty content',()=>{
 assert.equal(contentInput({title:'Pair',entryPrice:' 1,2345 '}).entryPrice,'1.2345');assert.equal(contentInput({title:'Pair',entryPrice:'.5'}).entryPrice,'.5');assert.equal(contentInput({title:'Pair'}).entryPrice,undefined);
 for(const entryPrice of ['0','-1','NaN','Infinity','1e4','1,000,000',2])assert.throws(()=>contentInput({title:'Pair',entryPrice}),/Entry price/);
});
test('Positions projects the shared price contract without changing values or quality',()=>{
 const book={schemaVersion:1,asOf:'2026-10-06T10:00:00Z',prices:{'eur-usd':{price:1.2,date:'2026-10-06',quality:'stale',provider:'Daily OHLC'}}};
 assert.deepEqual(positionQuotes(book),{'eur-usd':{price:1.2,date:'2026-10-06',quality:'stale',provider:'Daily OHLC'}});
});
