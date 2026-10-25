import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {DailyReadCache}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-read-cache.ts',import.meta.url)));
const {unvalidatedDailySnapshot,readRetainedDailySnapshot}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-retained.server.ts',import.meta.url)));
const {readDailySnapshot,readDailySnapshotForPage}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-read.server.ts',import.meta.url)));
const snapshot=()=>({schemaVersion:1,identityContractVersion:'fixture',observedAt:'2026-10-24T10:00:00Z',status:'partial',markets:[],feeds:[],derivedSeries:[],sourceIssues:[],assessment:{cards:[],strength:{ranking:[]}},contextVersion:{id:'retained',asOf:'2026-10-24T10:00:00Z',publishedAt:'2026-10-24T10:00:01Z',ruleVersion:'fixture',horizon:'fixture'},calendarReasons:{},pairResearch:{eur:{current:true,validatedAt:'2026-10-24T10:00:00Z',validatedContextId:'retained',validUntil:'2026-10-24T10:01:00Z',analysis:{thesis:'Original explanation'}}}});
test('inspection does not extend expiry or promote a different source; it works across HMR prototypes',async()=>{
 let now=0;const cache=new DailyReadCache(async()=>snapshot(),()=>10,()=>now);await cache.read('a');const original=DailyReadCache.inspect(cache,'a');assert(original.fresh);assert(!DailyReadCache.inspect(cache,'b').fresh);now=10;assert(!DailyReadCache.inspect(cache,'a').fresh);assert.equal(DailyReadCache.inspect(cache,'a').value,original.value);
 // Existing global instance can retain its previous class prototype in dev mode.
 Object.setPrototypeOf(cache,{});assert.equal(DailyReadCache.inspect(cache,'a').value,original.value);assert(!DailyReadCache.inspect(cache,'a').fresh);
});
test('retained projection preserves original time/status/explanation but never current FX validation; no mutation',()=>{
 const s=snapshot(),before=JSON.stringify(s),retained=unvalidatedDailySnapshot(s);assert.equal(JSON.stringify(s),before);assert.equal(retained.observedAt,s.observedAt);assert.equal(retained.status,'partial');assert.equal(retained.pairResearch.eur.current,false);assert.equal(retained.pairResearch.eur.validUntil,undefined);assert.equal(retained.pairResearch.eur.validatedContextId,undefined);assert.equal(retained.pairResearch.eur.analysis.thesis,'Original explanation');assert.equal(s.pairResearch.eur.current,true);
});
test('saved SQL read projects visible fields only, retains canonical ID/time, and never writes',async()=>{
 const calls=[],s=snapshot();let n=0;const run=async(sql,values)=>{calls.push({sql,values});return {rows:++n===1?[{id:'saved-id',as_of:s.observedAt,published_at:s.contextVersion.publishedAt,snapshot:s}]:[]};};
 const got=await readRetainedDailySnapshot(new Date('2026-10-24T12:00:00Z'),run);assert.equal(got.contextVersion.id,'saved-id');assert.equal(got.observedAt,s.observedAt);assert.equal(got.status,s.status);assert(calls.every(c=>/^\s*(select|with)\b/i.test(c.sql)));assert.equal(calls[0].values[2],'2026-10-24T12:00:00.000Z');assert.match(calls[0].sql,/published_at<=\$3/);assert.match(calls[0].sql,/rule_version=\$1/);assert.match(calls[0].sql,/jsonb_build_object/);assert(!/select\s+\*|select\s+payload\s+from/i.test(calls[0].sql));
 assert.equal(await readRetainedDailySnapshot(new Date(),async()=>({rows:[]})),null);
});
test('page/API only read saved JSON; no source probes, cache producers or jobs',async()=>{
 const old=globalThis.macroPool,calls=[],saved=snapshot();
 try{globalThis.macroPool={query:async(sql)=>{calls.push(sql);assert.match(sql,/^select /i);return {rows:sql.includes('select payload')?[{payload:saved}]:[]};}};
 const page=await readDailySnapshotForPage();assert.equal(page.cache,'saved');assert.equal(page.revalidating,false);assert.equal(page.snapshot.observedAt,saved.observedAt);assert.equal((await readDailySnapshot()).snapshot.observedAt,saved.observedAt);assert(!calls.some(s=>s.includes('jsonb_build_array')));
 }finally{globalThis.macroPool=old;}
});
test('no saved history is an honest empty state, never a GET calculation',async()=>{
 const old=globalThis.macroPool;try{globalThis.macroPool={query:async()=>({rows:[]})};await assert.rejects(readDailySnapshot(),/No saved/);}finally{globalThis.macroPool=old;}
});
