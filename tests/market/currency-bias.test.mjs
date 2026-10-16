import assert from 'node:assert/strict';
import {test} from 'node:test';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {currencyBias}=await import(moduleUrl(new URL('../../lib/market/currency-bias.ts',import.meta.url)));
const {resolveInstrument}=await import(moduleUrl(new URL('../../lib/market/catalog.ts',import.meta.url)));
const method={version:'synthetic-policy-test'};
const rows=[['AUD',7.8],['USD',6.6],['NZD',5],['JPY',2.8],['EUR',4.6]].map(([currency,score])=>({currency,score,unroundedScore:score,evidence:[{id:currency+'-now'},{id:currency+'-past'}]}));
const board={status:'reviewed',publicationId:'reviewed-fixture',method,rows};
test('cross-pair policy direction follows base minus quote; technical conflict stays explicit',()=>{
 const p=currencyBias(resolveInstrument('aud-nzd'),board,'Bias - Short\nOriginal reasons');
 assert.equal(p.policy,'long');assert.equal(p.technical,'short');assert.equal(p.alignment,'conflict');assert.equal(p.gap,2.8);
 assert.equal(p.scope,'monetary-policy-only');assert.equal(p.publicationId,board.publicationId);
 assert.deepEqual(p.evidenceIds,['AUD-now','AUD-past','NZD-now','NZD-past']);
 const reversed=currencyBias({...resolveInstrument('aud-nzd'),baseCurrency:'NZD',quoteCurrency:'AUD'},board);
 assert.equal(reversed.policy,'short');assert.equal(reversed.gap,-2.8);assert.equal(reversed.alignment,'policy-only');
});
test('USD as base and as quote keeps the same orientation',()=>{
 assert.equal(currencyBias(resolveInstrument('usd-jpy'),board,'Bias - Long').alignment,'aligned');
 assert.equal(currencyBias(resolveInstrument('eur-usd'),board,'Bias - Long').alignment,'conflict');
 assert.equal(currencyBias(resolveInstrument('eur-usd'),board,'Bias - Short').policy,'short');
});
test('missing/stale/unpublished scores never become neutral or a directional policy bias',()=>{
 for(const b of [{...board,status:'pending'},{...board,publicationId:null},{...board,rows:rows.filter(r=>r.currency!=='JPY')}]){
  const p=currencyBias(resolveInstrument('usd-jpy'),b,'Bias - Long');
  assert.equal(p.status,'unavailable');assert.equal(p.policy,null);assert.equal(p.gap,null);assert.equal(p.base,null);assert.equal(p.publicationId,null);assert.equal(p.alignment,'technical-only');
 }
 assert.equal(currencyBias(resolveInstrument('usd-chf'),board).policy,null);
});
test('metal/index/different assets cannot use a fabricated two-currency comparison',()=>{
 for(const id of ['xau-usd','dxy'])assert.equal(currencyBias(resolveInstrument(id),board).status,'not-applicable');
});
test('ties, non-directional technical verdicts and unrounded inputs remain distinct',()=>{
 const b={...board,rows:rows.map(r=>({...r,score:5,unroundedScore:5}))};
 assert.equal(currencyBias(resolveInstrument('aud-nzd'),b,'Bias - Long').policy,'neutral');
 assert.equal(currencyBias(resolveInstrument('aud-nzd'),board,'Bias - Wait').alignment,'policy-only');
 b.rows[0].unroundedScore=5.04;
 assert.equal(currencyBias(resolveInstrument('aud-nzd'),b).policy,'long');
 for(const v of [NaN,Infinity,11,-1]){b.rows[0].unroundedScore=v;assert.equal(currencyBias(resolveInstrument('aud-nzd'),b).status,'unavailable');}
});
