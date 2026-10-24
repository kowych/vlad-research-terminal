import assert from 'node:assert/strict';import {test} from 'node:test';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';import {pairFixture,candidate} from './fixtures/pair-research.mjs';
const {revalidateHtfThesis}=await import(moduleUrl(new URL('../../lib/research/pair-research-validity.ts',import.meta.url)));
const {materializeAnalysis}=await import(moduleUrl(new URL('../../lib/research/pair-research.ts',import.meta.url)));
const {activeResearchContract}=await import(moduleUrl(new URL('../../lib/research/pair-research-contract.server.ts',import.meta.url)));
const {readPairResearch}=await import(moduleUrl(new URL('../../lib/research/pair-research-store.server.ts',import.meta.url)));
const contract=await activeResearchContract();
function setup(){
 const before={...pairFixture(),contractHash:contract.hash,methodologyHash:contract.methodologyHash};
 const quote=before.facts.find(f=>f.kind==='price').data;Object.assign(quote,{state:'partial',issues:['partial-history'],nativeH4BarStart:'2026-10-20T12:00:00Z',nativeH4BarEnd:'2026-10-20T16:00:00Z'});
 const raw=candidate().pairs[0];raw.counter.claimIds=['ma-falling','h4-neutral'];const analysis=materializeAnalysis(raw,before);
 const now=structuredClone(before);now.cutoff='2026-10-20T14:00:00Z';now.contextId='new-context';
 const currentQuote=now.facts.find(f=>f.kind==='price').data;Object.assign(currentQuote,{price:1.301,acquiredAt:'2026-10-20T12:02:00Z',marketCurrent:false});
 const technical=now.facts.find(f=>f.kind==='technical');technical.data.candle={id:'new-h4',end:'2026-10-20T12:00:00Z',direction:'short',pattern:'Bearish Engulfing'};technical.data.legs={short:{trigger:true}};technical.sourceIds.push('new-h4');
 now.pairs[0].marketCurrent=false;now.pairs[0].allowedPriceBias=['unknown'];now.pairs[0].missing.push('current-price-or-closed-bars');now.pairs[0].entry='avoid';
 return {before,now,analysis};
}
function renew(x){return revalidateHtfThesis(x.before,x.before.pairs[0],x.now,x.now.pairs[0],x.analysis);}
test('two-hour H4 quote retains an identical reviewed D1 thesis and removes old H4 prose',()=>{
 const x=setup(),original=structuredClone(x),a=renew(x);assert(a);assert.equal(a.priceBias,'long');assert.equal(a.counter.en,'MA20 is falling.');assert.deepEqual(a.claimCodes.counter,['ma-falling']);assert.deepEqual(x,original);
});
test('a new H4 candle, setup leg and calendar risk cannot by themselves erase HTF direction',()=>{
 const x=setup();Object.assign(x.now.facts.find(f=>f.kind==='price').data,{acquiredAt:'2026-10-20T16:02:00Z',nativeH4BarStart:'2026-10-20T16:00:00Z',nativeH4BarEnd:'2026-10-20T20:00:00Z'});x.now.cutoff='2026-10-20T18:00:00Z';
 x.now.facts.push({id:'calendar:gbp-usd',kind:'calendar',knownAt:x.now.cutoff,sourceIds:[],data:{state:'skip',events:[{currency:'GBP'}]}});x.now.pairs[0].evidenceIds.push('calendar:gbp-usd');assert(renew(x));assert.equal(x.now.pairs[0].entry,'avoid');
});
test('source cadence has a hard deadline and never accepts a stale or future quote',()=>{
 const atBoundary=setup();atBoundary.now.cutoff='2026-10-20T16:10:00Z';assert(renew(atBoundary));atBoundary.now.cutoff='2026-10-20T16:10:00.001Z';assert.equal(renew(atBoundary),null);
 for(const patch of [{acquiredAt:'2026-10-20T15:00:00Z'},{nativeH4BarEnd:'2026-10-25T16:00:00Z'},{nativeH4BarEnd:null},{price:null},{price:NaN},{state:'stale'},{issues:['source-quarantine']}]){const x=setup();Object.assign(x.now.facts.find(f=>f.kind==='price').data,patch);assert.equal(renew(x),null,JSON.stringify(patch));}
});
test('closed D1 changes, MA crossing, rates, macro releases, missing evidence and policy still invalidate',()=>{
 for(const mutate of [
  x=>x.now.facts.find(f=>f.kind==='price').data.price=1.27,
  x=>x.now.facts.find(f=>f.kind==='technical').data.ma20=1.27,
  x=>x.now.facts.find(f=>f.kind==='technical').data.ma20Window.through='2026-10-20T01:00:00Z',
  x=>x.now.facts.find(f=>f.kind==='technical').data.swingDirection='short',
  x=>x.now.facts.find(f=>f.id==='rates:GBP').data.policyRate=4,
  x=>x.now.facts.find(f=>f.id==='macro:GBP:inflation-yoy').data.value=5,
  x=>x.now.facts.find(f=>f.id==='macro:GBP:inflation-yoy').data.freshness='stale',
  x=>x.now.facts.find(f=>f.id==='macro:GBP:inflation-yoy').sourceIds=[],
  x=>x.now.facts.find(f=>f.kind==='technical').data.ma20Window.barIds.fill('duplicate'),
  x=>x.now.facts.find(f=>f.kind==='technical').data.candle.id='unproven',
  x=>{x.now.facts.push({id:'policy:GBP:new',kind:'publisher-excerpt',knownAt:x.now.cutoff,sourceIds:['source'],data:{currency:'GBP',headline:'New policy',url:'https://www.bankofengland.co.uk/new',publishedAt:x.now.cutoff}});x.now.pairs[0].evidenceIds.push('policy:GBP:new');}
 ]){const x=setup();mutate(x);assert.equal(renew(x),null,mutate.toString());}
});
test('same-contract requirement cannot promote old methodology, fabricated claims or unknown conclusions',()=>{
 for(const mutate of [x=>x.before.contractHash='old',x=>x.before.methodologyHash='old',x=>x.analysis.claimCodes.summary=['d1-below-ma'],x=>x.analysis.priceBias='unknown',x=>delete x.analysis.claimCodes,x=>x.now.cutoff='2026-10-19T12:00:00Z']){const x=setup();mutate(x);assert.equal(renew(x),null);}
});
test('real reader renews without changing publication time or granting an old entry state',async()=>{
 const x=setup(),reader={async query(){return {rows:[{id:'run',contextId:'old-context',packet:x.before,accepted:[x.analysis],publishedAt:'2026-10-20T12:01:00Z'}]};}};
 const r=(await readPairResearch('new-context',reader,x.now.cutoff,x.now))['gbp-usd'];assert(r.current);assert.equal(r.cutoff,x.before.cutoff);assert.equal(r.publishedAt,'2026-10-20T12:01:00.000Z');assert.equal(r.entry,'avoid');assert.equal(r.validatedContextId,'new-context');assert.equal(r.validUntil,'2026-10-20T16:10:00.000Z');assert.equal(r.analysis.counter.en,'MA20 is falling.');
});
