import '../_support/database-test.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';import {randomUUID,createHash} from 'node:crypto';
import {createCurrentTestDatabase} from '../_support/current-schema.mjs';import {moduleUrl,sourceUrl} from './runtime.mjs';
const load=f=>import(moduleUrl(sourceUrl(f))),store=await load('lib/research/daily-ai-store.server.ts'),execution=await load('lib/research/daily-ai-execution.server.ts');
const state=(id,over={})=>({id,rootId:id,jobId:id,day:'2026-12-01',language:'en',startedAt:new Date().toISOString(),finishedAt:null,status:'running',error:null,dataStatus:'partial',packet:{facts:[]},snapshot:null,previous:null,result:null,costMicrousd:0,unknownCalls:0,trace:[],...over});
// History must stay exactly what the previous per-run loadDailyAi read produced; only the query shape changed.
test('history, latest and selection equal the per-run loadDailyAi read',async()=>{
 const db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;
 const insert=(packet,rubric='daily-ai-v1',id=randomUUID())=>db.pool.query('insert into fundamental_assessment_runs(id,cutoff,evidence_hash,rubric_version,packet) values($1,clock_timestamp(),$2,$3,$4)',[id,createHash('sha256').update(randomUUID()).digest('hex'),rubric,packet]).then(()=>id);
 const run=async(cached,terminals=[])=>{const id=await insert({kind:'run',rootId:'pending'});if(cached)await db.pool.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'mock','fixture',$2)",[store.dailyAiKey(id),{state:state(id,cached)}]);for(const t of terminals)await insert({version:'daily-ai-v1',kind:'terminal',rootId:id,state:state(id,t)});return id;};
 try{
  const success=await run({status:'running'},[{status:'completed',costMicrousd:1},{status:'completed',costMicrousd:2,finishedAt:'2026-12-01T10:00:00.000Z'}]);
  const dead=await run({status:'running'});await store.saveDailyAiStage(state(dead),'execution-owner',{pid:99999999,birth:'gone'});
  await run(null);
  const unknown=await run({status:'running'},[{status:'completed',unknownCalls:1}]);
  await insert({kind:'run',rootId:'other'},'other-v1');await insert({version:'daily-ai-v1',kind:'terminal',rootId:randomUUID(),state:state(randomUUID(),{status:'completed'})});
  const newest=await run({status:'failed',error:'x'});
  const ids=(await db.pool.query("select id::text from fundamental_assessment_runs where rubric_version='daily-ai-v1' and packet->>'kind'='run' order by created_at desc,id desc")).rows.map(r=>r.id);
  const expected=[];for(const id of ids){const s=await store.loadDailyAi(id);if(s)expected.push(store.dailyAiBrief(await execution.dailyInterruptionView(s)));}
  const view=await store.readDailyAi();
  assert.deepEqual(view.history,expected);assert.deepEqual(view.history.map(h=>h.id),[newest,unknown,dead,success]);
  assert.equal(view.history.find(h=>h.id===success).costMicrousd,2);assert.equal(view.history.find(h=>h.id===dead).error,'daily-ai-interrupted');
  assert.deepEqual(view.latest,expected[0]);assert.equal(view.selected.id,success);assert.equal(view.selected.costMicrousd,2);assert.deepEqual(view.selected.packet,{facts:[]});
  assert.equal((await store.readDailyAi(dead)).selected.status,'failed');assert.equal((await store.readDailyAi(randomUUID())).selected,null);
 }finally{delete globalThis.macroPool;await db.close();}
});
