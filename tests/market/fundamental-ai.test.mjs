import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {structuredCall,requestBound}=await import(moduleUrl(new URL('../../lib/research/fundamental-ai.ts',import.meta.url)));
const {restoreModelPacket}=await import(moduleUrl(new URL('../../lib/research/fundamental-model-input.ts',import.meta.url)));
const {runSeparateAgents}=await import(moduleUrl(new URL('../../lib/research/fundamental-agents.ts',import.meta.url)));
const {rubric,rubricHash}=await import(moduleUrl(new URL('../../lib/research/currency-ranking.ts',import.meta.url)));
const config={enabled:true,model:'gpt-5.4-mini-2026-03-17',dailyUsd:1,runUsd:0.25,maxOutputTokens:6000,inputUsdPerMillion:0.75,outputUsdPerMillion:4.5,priceValidUntil:'9999-12-31'};
const budget=()=>{const events=[];return {events,async reserve(...v){events.push(['reserve',...v]);},async settle(...v){events.push(['settle',...v]);}};};
const args=()=>({config,key:'sk-synthetic-test-only',prompt:'test prompt',input:{public:'test only'},schema:{type:'object'},budget:budget()});
test('zero/disabled/expired budgets block before reservation and network',async()=>{
 for(const change of [{enabled:false},{dailyUsd:0},{runUsd:0},{priceValidUntil:'2000-01-01'}]){const a=args();a.config={...config,...change};let calls=0;await assert.rejects(structuredCall({...a,transport:async()=>{calls++;}}),/disabled/);assert.equal(calls,0);assert.equal(a.budget.events.length,0);}
});
test('reservation failure blocks network and no automatic retries follow provider failure',async()=>{
 const a=args();let calls=0;await assert.rejects(structuredCall({...a,budget:{...a.budget,reserve:async()=>{throw Error('budget exhausted');}},transport:async()=>{calls++;}}));assert.equal(calls,0);
 await assert.rejects(structuredCall({...a,transport:async()=>{calls++;throw Error('timeout with private details');}}),/AI call failed/);assert.equal(calls,1);assert.equal(a.budget.events.at(-1)[3],null);
});
test('bounded, stateless, tool-free Responses request pins model and stores actual usage',async()=>{
 const a=args();let body;
 const result=await structuredCall({...a,transport:async(url,options)=>{assert.equal(url,'https://api.openai.com/v1/responses');body=JSON.parse(options.body);assert.equal(options.redirect,'error');return Response.json({id:'response-a',model:config.model,status:'completed',usage:{input_tokens:100,output_tokens:20},output:[{content:[{type:'output_text',text:'{"ok":true}'}]}]});}});
 assert.equal(body.store,false);assert.equal(body.background,false);assert.equal(body.max_output_tokens,6000);assert.equal(body.tools,undefined);assert.equal(body.previous_response_id,undefined);assert.equal(body.conversation,undefined);assert.equal(body.text.format.strict,true);assert.equal(JSON.stringify(body).includes(a.key),false);assert.deepEqual(result.payload,{ok:true});assert.equal(result.costMicrousd,165);assert.ok(a.budget.events[0][2]>=165);
});
test('refusal/incomplete/malformed result abstains after one billable attempt',async()=>{
 for(const value of [{id:'r',model:config.model,status:'incomplete',output:[]},{id:'r',model:config.model,status:'completed',output:[{content:[{type:'refusal'}]}]},{id:'r',model:config.model,status:'completed',output:[{content:[{type:'output_text',text:'not json'}]}]}]){
  const a=args();let calls=0;await assert.rejects(structuredCall({...a,transport:async()=>{calls++;return Response.json(value);}}));assert.equal(calls,1);assert.equal(a.budget.events.at(-1)[3],null);
 }
});
test('oversized input and unreviewed model/rates reject before transport',async()=>{
 assert.throws(()=>requestBound(config,{text:'a'.repeat(180001)}),/bounded/);
 let calls=0;await assert.rejects(structuredCall({...args(),config:{...config,model:'other'},transport:async()=>{calls++;}}),/contract/);assert.equal(calls,0);
});
test('two agents receive separate prompts and original evidence, with host-bound identities',async()=>{
 const packet={version:'currency-evidence-v1',cutoff:new Date().toISOString(),rubricHash,universe:['us'],evidence:[{id:'e',economies:['us'],kind:'observation',value:'2',unit:'percent',period:'2026-09-01',availableAt:'2026-10-01T00:00:00Z',payload:{observationId:'e',value:'2',unit:'percent',period:'2026-09-01',availableAt:'2026-10-01T00:00:00Z',source:'Synthetic public source'}}],readiness:{us:[]},fingerprint:'synthetic'};
 const claims=rubric.factors.map(f=>({id:f.id,factor:f.id,support:0,mechanism:'Synthetic test balance.',assumptions:[],invalidation:'Contrary evidence.',evidenceIds:['e'],contraryEvidenceIds:[],quotes:[]}));
 const bodies=[],saved=[];
 const result=await runSeparateAgents({packet,economy:'us',config,key:'sk-synthetic-test-only',analystPrompt:'analyst prompt',verifierPrompt:'verifier prompt',budget:budget(),onCandidate:async c=>saved.push(c),transport:async(_url,options)=>{
  const body=JSON.parse(options.body);bodies.push(body);const input=JSON.parse(body.input[0].content[0].text);assert.deepEqual(restoreModelPacket(input),packet);
  const payload=bodies.length===1?{claims}:{decision:'accept',rubricAccepted:true,claimReviews:claims.map(c=>({claimId:c.id,disposition:'supported',evidenceIds:c.evidenceIds,reason:'Synthetic adjudication.',requiredLabel:null})),omittedContradictions:[],missingEvidence:[]};
  return Response.json({id:'response-'+bodies.length,model:config.model,status:'completed',usage:{input_tokens:10,output_tokens:10},output:[{content:[{type:'output_text',text:JSON.stringify(payload)}]}]});
 }});
 assert.equal(bodies.length,2);assert.equal(saved.length,1);assert.notEqual(bodies[0].instructions,bodies[1].instructions);assert.notEqual(result.candidate.invocation.contextId,result.review.invocation.contextId);assert.notEqual(result.candidate.invocation.invocationId,result.review.invocation.invocationId);assert.equal(result.gate.rating.score,5);
});
test('incomplete source readiness withholds both agents without a network request',async()=>{
 let calls=0;await assert.rejects(runSeparateAgents({packet:{universe:['us'],readiness:{us:[{code:'gap'}]}},economy:'us',config,key:'sk-synthetic-test-only',budget:budget(),transport:async()=>{calls++;}}),/source readiness/);assert.equal(calls,0);
});
