import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {DailyReadCache}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-read-cache.ts',import.meta.url)));
const {dailyCacheUntil}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-read.server.ts',import.meta.url)));
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test('concurrent page/API reads share one calculation and never invent a newer observed time',async()=>{
 let at=0,calls=0;const done=deferred(),snapshot={observedAt:'original'};
 const cache=new DailyReadCache(async()=>{calls++;await done.promise;return snapshot;},()=>1000,()=>at);
 const a=cache.read('source-a'),b=cache.read('source-a');assert.equal(calls,1);done.resolve();const values=await Promise.all([a,b]);assert(values.every(r=>r.value===snapshot));assert.equal(calls,1);at=900;assert.equal((await cache.read('source-a')).state,'hit');assert.equal(snapshot.observedAt,'original');
});
test('source changes, proof expiry and TTL force new calculation instead of stale success',async()=>{
 let at=0,calls=0;const cache=new DailyReadCache(async()=>++calls,()=>at+1000,()=>at);
 assert.equal((await cache.read('a',false,500)).value,1);at=400;assert.equal((await cache.read('a')).value,1);at=500;assert.equal((await cache.read('a')).value,2);assert.equal((await cache.read('withdrawal')).value,3);at=1500;assert.equal((await cache.read('withdrawal')).value,4);
});
test('different source generations serialize expensive work; no competing workers',async()=>{
 let calls=0,active=0,max=0;const done=deferred();const cache=new DailyReadCache(async()=>{const n=++calls;max=Math.max(max,++active);if(n===1)await done.promise;active--;return n;},()=>1000,()=>0);
 const a=cache.read('a'),b=cache.read('b'),c=cache.read('b');done.resolve();assert.deepEqual((await Promise.all([a,b,c])).map(r=>r.value),[1,2,2]);assert.equal(max,1);assert.equal(calls,2);
});
test('failed calculation cannot clear a source failure with a previous result; retry is possible',async()=>{
 let fail=false,calls=0;const cache=new DailyReadCache(async()=>{calls++;if(fail)throw Error('offline');return calls;},()=>1000,()=>0);
 await cache.read('old');fail=true;await assert.rejects(cache.read('new'),/offline/);fail=false;assert.equal((await cache.read('new')).value,3);
});
test('background replacement keeps a valid previous same-generation result available',async()=>{
 let calls=0;const done=deferred(),cache=new DailyReadCache(async()=>{const n=++calls;if(n===2)await done.promise;return n;},()=>1000,()=>0);
 await cache.read('a');const warming=cache.read('a',true);assert.equal((await cache.read('a')).value,1);done.resolve();assert.equal((await warming).value,2);assert.equal((await cache.read('a')).value,2);
});
test('cache lifetime is bounded by current HTF/native-source and calendar risk deadlines',()=>{
 const at=Date.parse('2026-10-22T12:09:30Z'),s={observedAt:new Date(at).toISOString(),dailyRisk:{eur:{assessedAt:new Date(at).toISOString(),events:[]}},pairResearch:{'eur-usd':{current:true,validationPolicy:'htf-retention-v1',validUntil:'2026-10-22T12:10:00Z'}},priceLocation:{rows:[{instrumentId:'eur-usd',priceAt:'2026-10-22T08:02:00Z',nextCheckAt:'2026-10-22T12:02:00Z'}]}};
 assert.equal(dailyCacheUntil(s),Date.parse('2026-10-22T12:10:00Z'));s.dailyRisk.eur.events=[{scheduledAt:'2026-10-22T12:09:45Z'}];assert.equal(dailyCacheUntil(s),Date.parse('2026-10-22T12:09:45Z'));delete s.pairResearch['eur-usd'].validUntil;assert.equal(dailyCacheUntil(s),0);
});
