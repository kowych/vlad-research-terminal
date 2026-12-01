import '../_support/database-test.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';import {createCurrentTestDatabase} from '../_support/current-schema.mjs';
import {moduleUrl,sourceUrl} from './runtime.mjs';
const load=f=>import(moduleUrl(sourceUrl(f))),budgetModule=await load('lib/research/fundamental-budget.server.ts'),pilot=await load('lib/research/ai-context-pilot-model.server.ts');
// A minimal supported text envelope: no legacy17-card fixtures or live data.
const body={model:'gpt-6.1-sol',reasoning:{effort:'medium'},service_tier:'default',store:false,background:false,max_output_tokens:32000,instructions:'Synthetic accounting fixture.',input:[{role:'user',content:[{type:'input_text',text:'{"snapshot":{},"previous":null}'}]}],tools:[],parallel_tool_calls:false,text:{format:{type:'json_schema',name:'test',strict:true,schema:{type:'object',properties:{},required:[],additionalProperties:false}}}};
async function setup(fn){const db=await createCurrentTestDatabase();globalThis.macroPool=db.pool;const saved=globalThis.fetch;globalThis.fetch=()=>{throw Error('Live transport forbidden');};try{await fn(db);}finally{globalThis.fetch=saved;delete globalThis.macroPool;await db.close();}}
async function args(db,{usage,actualModel='gpt-6.1-sol',requestBody=body}={}){
 const id=randomUUID();await db.pool.query("insert into fundamental_assessment_runs(id,cutoff,evidence_hash,rubric_version,packet) values($1,clock_timestamp(),$2,'daily-ai-v1',$3)",[id,createHash('sha256').update(id).digest('hex'),{kind:'control',rootId:id}]);
 const counts={send:0,audit:0};return {id,counts,call:{state:{id,rootId:id,kind:'overview'},packet:{},original:null,toolResults:[],round:2,feature:'daily-ai-v1',key:'sk-mock-only',request:{body:structuredClone(requestBody),context:{}},budget:budgetModule.assistantBudget(id,id,{enabled:true,dailyUsd:.25,runUsd:.25}),beforeSend:async()=>{},audit:async()=>{counts.audit++;},transport:async()=>{counts.send++;return new Response(JSON.stringify({id:'resp_mock',model:actualModel,service_tier:'default',status:'completed',usage:usage===undefined?{input_tokens:1000,output_tokens:100,input_tokens_details:{cached_tokens:200,cache_write_tokens:300}}:usage,output:[{content:[{type:'output_text',text:'{}'}]}]}));}}};
}
test('guarded known usage reserves/settles once; the same run cannot pay twice',async()=>setup(async db=>{
 const a=await args(db);await pilot.pilotCall(a.call);assert.equal(a.counts.send,1);const rows=(await db.pool.query('select phase,actual_microusd,reserved_microusd from fundamental_ai_budget_events where run_id=$1 order by created_at',[a.id])).rows;
 assert.equal(rows.length,2);assert.equal(rows[0].phase,'reserved');assert(Number(rows[0].reserved_microusd)>0);assert.equal(rows[1].phase,'completed');assert.equal(Number(rows[1].actual_microusd),2770);
 await assert.rejects(pilot.pilotCall(a.call));assert.equal(a.counts.send,1);assert.equal((await db.pool.query('select count(*)::int n from fundamental_ai_budget_events where run_id=$1',[a.id])).rows[0].n,2);
}));
test('guarded unsupported request is refused before reservation and mock send',async()=>setup(async db=>{
 const a=await args(db,{requestBody:{...body,model:'gpt-unreviewed'}});await assert.rejects(pilot.pilotCall(a.call),/unreviewed-model-request/);assert.equal(a.counts.send,0);assert.equal((await db.pool.query('select count(*)::int n from fundamental_ai_budget_events')).rows[0].n,0);
}));
test('guarded invalid usage keeps unknown hold and blocks subsequent requests without retry',async()=>setup(async db=>{
 const a=await args(db,{usage:{input_tokens:100,output_tokens:1,input_tokens_details:{cached_tokens:80,cache_write_tokens:30}}});await assert.rejects(pilot.pilotCall(a.call),/model-usage-needs-review/);assert.equal(a.counts.send,1);
 const rows=(await db.pool.query('select phase,actual_microusd,reserved_microusd from fundamental_ai_budget_events where run_id=$1 order by created_at',[a.id])).rows;assert.equal(rows.length,2);assert.equal(rows[1].phase,'failed');assert.equal(rows[1].actual_microusd,null);assert(Number(rows[0].reserved_microusd)>0);
 const next=await args(db);await assert.rejects(pilot.pilotCall(next.call),/unknown-usage/);assert.equal(next.counts.send,0);assert.equal((await db.pool.query('select count(*)::int n from fundamental_ai_budget_events where run_id=$1',[next.id])).rows[0].n,0);
}));
