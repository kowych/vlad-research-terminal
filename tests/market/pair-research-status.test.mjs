import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';import {pairFixture,candidate} from './fixtures/pair-research.mjs';
const {readPairResearch}=await import(moduleUrl(new URL('../../lib/research/pair-research-store.server.ts',import.meta.url)));
const {activeResearchContract}=await import(moduleUrl(new URL('../../lib/research/pair-research-contract.server.ts',import.meta.url)));
const {materializeAnalysis}=await import(moduleUrl(new URL('../../lib/research/pair-research.ts',import.meta.url)));
const {pairDecisionFingerprint}=await import(moduleUrl(new URL('../../lib/research/pair-research-fingerprint.ts',import.meta.url)));
const contract=await activeResearchContract(),packet={...pairFixture(),contractHash:contract.hash,methodologyHash:contract.methodologyHash},at='2026-10-20T13:00:00Z';
const row={id:'run',contextId:'old-context',packet,accepted:[materializeAnalysis(candidate().pairs[0],packet)],publishedAt:'2026-10-20T12:01:00Z'};
const reader=(r=row)=>({async query(sql){if(sql.includes('from daily_pair_research_runs'))return {rows:[r]};throw Error('Unexpected read');}});
const current=()=>({...structuredClone(packet),contextId:'new-context',cutoff:at});
test('unrelated global-context/day identity cannot invalidate identical pair evidence',async()=>{const r=(await readPairResearch('new-context',reader(),at,current()))['gbp-usd'];assert(r.current);assert.equal(r.contextId,'old-context');assert.equal(r.validatedContextId,'new-context');assert.equal(r.cutoff,packet.cutoff);});
test('MA crossings, required macro, relevant policy and method changes invalidate the affected pair',async()=>{
 for(const alter of [p=>p.facts.find(f=>f.id==='price:gbp-usd').data.price=1.2,p=>p.facts.find(f=>f.id==='price:gbp-usd').data.price=1.28,p=>p.facts.find(f=>f.id==='macro:GBP:policy-rate').data.value=4,p=>p.contractHash='obsolete',p=>p.methodologyHash='obsolete',p=>{p.facts.push({id:'policy:GBP:new',kind:'publisher-excerpt',sourceIds:['source'],knownAt:packet.cutoff,data:{currency:'GBP',url:'https://www.bankofengland.co.uk/decision',publishedAt:packet.cutoff,headline:'New policy decision'}});p.pairs[0].evidenceIds.push('policy:GBP:new');}]){const p=current();alter(p);assert.equal((await readPairResearch('new-context',reader(),at,p))['gbp-usd'].current,false);}
});
test('metadata-only source rechecks keep the decision key; expiry does not',async()=>{const p=current();p.facts.find(f=>f.id==='macro:GBP:policy-rate').data.checkedAt=at;assert.equal(pairDecisionFingerprint(packet,packet.pairs[0]),pairDecisionFingerprint(p,p.pairs[0]));assert((await readPairResearch('new-context',reader(),at,p))['gbp-usd'].current);p.cutoff='2026-10-20T13:00:01Z';assert.equal((await readPairResearch('new-context',reader(),p.cutoff,p))['gbp-usd'].current,false);});
test('uncited foreign information cannot change the pair fingerprint',()=>{const p=current();p.facts.push({id:'foreign',kind:'macro',knownAt:at,sourceIds:['unrelated'],data:{currency:'JPY',value:99}});assert.equal(pairDecisionFingerprint(packet,packet.pairs[0]),pairDecisionFingerprint(p,p.pairs[0]));});
test('an obsolete stored contract never receives a current label',async()=>{assert.equal((await readPairResearch('new-context',reader({...row,packet:{...packet,contractHash:'obsolete'}}),at,current()))['gbp-usd'].current,false);});

test('fresh quote updates on the same MA20 side reuse the review without changing its dates',async()=>{
 const p=current(),price=p.facts.find(f=>f.id==='price:gbp-usd');
 Object.assign(price.data,{price:1.4,acquiredAt:at,nativeH4BarStart:'2026-10-20T12:00:00Z',nativeH4BarEnd:'2026-10-20T16:00:00Z',currentPriceRelativeToClosedD1Ma20:'below'});
 price.sourceIds=['new-quote-source'];
 assert.equal(pairDecisionFingerprint(packet,packet.pairs[0]),pairDecisionFingerprint(p,p.pairs[0]),'Compute the relation from numbers, never trust a cached label');
 const r=(await readPairResearch('new-context',reader(),at,p))['gbp-usd'];
 assert(r.current);assert.equal(r.cutoff,packet.cutoff);assert.equal(r.publishedAt,new Date(row.publishedAt).toISOString());
 assert.equal(r.validatedAt,at);assert.equal(r.validatedContextId,'new-context');
});
test('new closed bars, revised MA, source quarantine and lost coverage still invalidate',async()=>{
 for(const alter of [
  p=>p.facts.find(f=>f.id==='structure:gbp-usd').data.candle.end='2026-10-20T13:00:00Z',
  p=>p.facts.find(f=>f.id==='structure:gbp-usd').data.ma20=1.27,
  p=>p.facts.find(f=>f.id==='structure:gbp-usd').data.ma20Window.through='2026-10-20T01:00:00Z',
  p=>p.facts.find(f=>f.id==='price:gbp-usd').data.price=NaN,
  p=>{p.pairs[0].marketCurrent=false;p.facts.find(f=>f.id==='price:gbp-usd').data.issues=['source-quarantine'];},
  p=>p.facts.find(f=>f.id==='macro:GBP:policy-rate').data.freshness='stale',
  p=>p.facts.find(f=>f.id==='macro:GBP:policy-rate').data.period='2026-10-01'
 ]){const p=current();alter(p);assert.equal((await readPairResearch('new-context',reader(),at,p))['gbp-usd'].current,false);}
});
test('a fresh quote restores eligibility after expiry only if the underlying facts still match',async()=>{
 const p=current();p.cutoff='2026-10-20T13:01:00Z';
 assert.equal((await readPairResearch('new-context',reader(),p.cutoff,p))['gbp-usd'].current,false);
 Object.assign(p.facts.find(f=>f.id==='price:gbp-usd').data,{price:1.301,acquiredAt:p.cutoff});
 assert((await readPairResearch('new-context',reader(),p.cutoff,p))['gbp-usd'].current);
 p.facts.find(f=>f.id==='price:gbp-usd').data.price=1.27;
 assert.equal((await readPairResearch('new-context',reader(),p.cutoff,p))['gbp-usd'].current,false);
});
