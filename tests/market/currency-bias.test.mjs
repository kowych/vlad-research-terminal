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
 assert.equal(currencyBias(resolveInstrument('aud-nzd'),b).policy,'neutral');
 b.rows[0].unroundedScore=6.04;assert.equal(currencyBias(resolveInstrument('aud-nzd'),b).policy,'long');
 for(const v of [NaN,Infinity,11,-1]){b.rows[0].unroundedScore=v;assert.equal(currencyBias(resolveInstrument('aud-nzd'),b).status,'unavailable');}
});

test('calculated scores feed numeric pair comparisons without an unreviewed direction',()=>{
 const p=currencyBias(resolveInstrument('aud-nzd'),{...board,status:'calculated',publicationId:null},'Bias - Short');
 assert.equal(p.status,'calculated');assert.deepEqual(p.base,{currency:'AUD',score:7.8});assert.deepEqual(p.quote,{currency:'NZD',score:5});assert.equal(p.gap,2.8);
 assert.equal(p.policy,null);assert.equal(p.publicationId,null);assert.equal(p.alignment,'technical-only');assert.deepEqual(p.evidenceIds,['AUD-now','AUD-past','NZD-now','NZD-past']);
});

test('pair details compare observed rates, policy changes and only matched forwards',()=>{
 const b={...board,status:'calculated',publicationId:null,rows:rows.map(r=>({...r,rate:r.currency==='AUD'?4.6:2.75,change:r.currency==='AUD'?.5:.25}))};
 const p=currencyBias(resolveInstrument('aud-nzd'),b);
 assert.deepEqual(p.comparison,[{metric:'rate',base:4.6,quote:2.75,gap:1.85},{metric:'change6m',base:.5,quote:.25,gap:.25}]);
 const reversed=currencyBias({...resolveInstrument('aud-nzd'),baseCurrency:'NZD',quoteCurrency:'AUD'},b);assert.equal(reversed.comparison[0].gap,-1.85);assert.equal(reversed.comparison[1].gap,-.25);
 b.rows.find(r=>r.currency==='AUD').expectation={date:'2026-10-20',startYears:.5,endYears:.75,percent:4.8,evidenceIds:['aud-forward']};
 assert.equal(currencyBias(resolveInstrument('aud-nzd'),b).comparison.length,2);
 b.rows.find(r=>r.currency==='NZD').expectation={date:'2026-10-20',startYears:.5,endYears:.75,percent:3.1,evidenceIds:['nzd-forward']};
 const both=currencyBias(resolveInstrument('aud-nzd'),b);assert.deepEqual(both.comparison.at(-1),{metric:'forward',base:4.8,quote:3.1,gap:1.7});assert.ok(both.evidenceIds.includes('aud-forward'));assert.ok(both.evidenceIds.includes('nzd-forward'));assert.equal(both.policy,null);
 for(const mismatch of [{date:'2026-10-19'},{startYears:.25},{endYears:1},{date:'invalid'}]){const changed=structuredClone(b);Object.assign(changed.rows.find(r=>r.currency==='NZD').expectation,mismatch);assert.equal(currencyBias(resolveInstrument('aud-nzd'),changed).comparison.length,2);}
 for(const id of ['usd-chf','xau-usd','dxy'])assert.equal(currencyBias(resolveInstrument(id),b).comparison,undefined);
 assert.equal(currencyBias(resolveInstrument('aud-nzd'),{...b,status:'pending'}).comparison,undefined);
});

test('neutral band uses unrounded scores symmetrically; display rounding cannot cross the boundary',()=>{
 const b={...board,rows:rows.map(r=>({...r,score:5,unroundedScore:5}))};
 for(const [gap,expected] of [[.086,'neutral'],[-.11540863,'neutral'],[.504,'neutral'],[.9996,'neutral'],[-.9996,'neutral'],[1,'long'],[-1,'short'],[1.01,'long'],[-1.01,'short']]){
  b.rows[0].unroundedScore=5+gap;const p=currencyBias(resolveInstrument('aud-nzd'),b);assert.equal(p.policy,expected);assert(Math.abs(p.rawGap-gap)<1e-12);
  if(gap===.9996)assert.equal(p.gap,1);
 }
});
