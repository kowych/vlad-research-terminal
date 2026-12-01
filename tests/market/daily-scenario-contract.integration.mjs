process.on('uncaughtException',error=>{console.error(error.name+': '+error.message);process.exitCode=1;});
// Test55432 only: replay exact retained output_text with a stub transport.
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {syntheticScenario,syntheticVerdict,syntheticRejection} from './fixtures/daily-scenario-pilot.mjs';
const directory='/tmp/research-scenario-private',info=JSON.parse(await readFile(directory+'/preview-location.json','utf8'));
assert.match(info.schema,/^market_http_[a-f0-9]{32}$/);
const url=new URL(process.env.TEST_DATABASE_URL);url.searchParams.set('options','-c search_path='+info.schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href}),identity=(await db.query('select current_database() db,current_user role,current_schema() schema')).rows[0];assert.deepEqual(identity,{db:'research_test',role:'research_test_runner',schema:info.schema});
const api=await import(moduleUrl(new URL('../../lib/research/daily-scenario-pilot.ts',import.meta.url))),{scenarioModelInput}=await import(moduleUrl(new URL('../../lib/research/daily-scenario-model-input.ts',import.meta.url)));
const {scenarioStore}=await import(moduleUrl(new URL('../../lib/research/daily-scenario-store.server.ts',import.meta.url))),{rankingBudget}=await import(moduleUrl(new URL('../../lib/research/fundamental-budget.server.ts',import.meta.url)));
const context=await import(moduleUrl(new URL('../../lib/research/daily-scenario-context.ts',import.meta.url)));
const prompts=await api.readScenarioPrompts(),config={...api.SCENARIO_MODEL_PROPOSAL,enabled:true,dailyUsd:1,runUsd:1};
const fixture=JSON.parse(await readFile('tests/market/fixtures/daily-scenario-completion-pilot.json','utf8')),eur=JSON.parse(await readFile('tests/market/fixtures/daily-scenario-latest-eur.json','utf8'));
const read=async pair=>JSON.parse(await readFile(directory+'/'+pair+'.historical.json','utf8'));
const originals=await Promise.all(['eur-usd','usd-jpy'].map(p=>readFile(directory+'/pilot-historical-'+p+'.json','utf8'))),receiptBefore=await readFile(directory+'/completion-v5-2026-10-29.json','utf8');
const baseline=(await db.query("select key,md5(payload::text) hash from fx_tracker_cache where key in ('daily:manual:display','daily-scenario:pilot:historical:eur-usd','daily-scenario:pilot:historical:usd-jpy') order by key")).rows;
const actualFetch=globalThis.fetch;globalThis.fetch=()=>{throw Error('Real external calls forbidden in this integration');};
const checks=[];
async function run(packet,{rawAnalyst,verdict=syntheticVerdict(),incomplete=false}={}){
 const namespace=':fixture:contract:'+randomUUID(),store=scenarioStore((sql,values=[])=>db.query(sql,values.map(v=>typeof v==='string'&&v.startsWith('daily-scenario:')?v+namespace:v)));
 const create=store.createRun;store.createRun=(binding,cutoff,universe)=>create({binding,fixture:namespace},cutoff,universe);
 const roles=[],input=scenarioModelInput(packet).input;
 const transport=async(_url,options)=>{const body=JSON.parse(options.body),payload=JSON.parse(body.input[0].content[0].text),role=payload.candidate?'verifier':'analyst';roles.push(role);
  const text=role==='analyst'?rawAnalyst??JSON.stringify(syntheticScenario(packet,input)):JSON.stringify(verdict);
  return Response.json({id:'fixture-'+randomUUID(),model:body.model,status:incomplete?'incomplete':'completed',incomplete_details:incomplete?{reason:'max_output_tokens'}:null,usage:{input_tokens:300,output_tokens:200},output:[{content:[{type:'output_text',text}]}]});};
 const args={packets:[packet],sample:'historical',prompts,config,key:'sk-fixture',source:'fixture',store,manual:{requestId:randomUUID()},budget:id=>rankingBudget(id,config,{maxMicrousd:1000000,economies:[packet.pair]}),transport};
 const [state]=await api.runScenarioPilot(args),persisted=await store.load(packet.pair,'historical');assert.deepEqual(persisted,state);const count=roles.length;
 await api.runScenarioPilot({...args,manual:undefined});await api.runScenarioPilot(args);assert.equal(roles.length,count,'Read/replay made another model call');
 const rows=(await db.query('select payload,invocation from fundamental_agent_responses where run_id=$1',[state.attempt.runId])).rows;
 if(!incomplete)assert.equal(rows.length,roles.length);
 if(rawAnalyst&&!incomplete){assert.equal(state.attempt.roles[0].rawText,rawAnalyst);assert.deepEqual(state.attempt.rawCandidate,JSON.parse(rawAnalyst));assert.equal(rows.find(r=>r.invocation.rawText===rawAnalyst)?.invocation.rawText,rawAnalyst);}
 return {state,roles};
}
try{
 const p=await read('eur-usd'),j=await read('usd-jpy');
 for(const sample of fixture.samples)assert.equal(createHash('sha256').update(sample.responseText).digest('hex'),sample.sha256);
 // The real verifier's clipped rationale lacks the new mandatory reason chain.
 // A labelled test-only projection removes the obsolete service field; originals remain immutable.
 const project=text=>{const value=JSON.parse(text);delete value.location;return JSON.stringify(value);};
 const eurProjected=project(eur.responseText),jpyProjected=project(fixture.samples.find(s=>s.role==='analyst').responseText);
 const legacy=await run(p,{rawAnalyst:eur.responseText});assert.deepEqual(legacy.roles,['analyst']);assert(legacy.state.attempt.reason.some(i=>i.includes('unknown field location')));checks.push('Unchanged legacy raw candidate is retained and not silently converted into the new protocol');
 const eurResult=await run(p,{rawAnalyst:eurProjected,verdict:JSON.parse(fixture.samples.find(s=>s.role==='verifier').responseText)});
 assert.deepEqual(eurResult.roles,['analyst','verifier']);assert.equal(eurResult.state.attempt.status,'error');assert(eurResult.state.attempt.reason.some(s=>s.includes('missing fact')));assert(!eurResult.state.accepted);assert.equal(eurResult.state.attempt.verdict.errors[0].ru.length,160);
 checks.push('Exact EUR candidate reaches verifier; old completed-but-clipped rationale is retained and fails the required assertion/fact/explanation contract');
 const jpyRaw=jpyProjected;
 const jpyResult=await run(j,{rawAnalyst:jpyRaw,verdict:syntheticRejection({kind:'incomplete',claim:{ru:'Это различит продолжение подъё',en:'That distinguishes persistence of the H4 upswing from failure to clear the'},fact:{ru:'Переданы разнонаправленные структуры старшего и младшего периода',en:'Higher and lower timeframe structures point in opposite directions'},factIds:['structure:D1','structure:H4'],ru:'Оба предложения оборваны до завершения различия, поэтому полный смысл не проверяем',en:'Both sentences end before completing the distinction, so their full meaning cannot be verified'})});
 assert.deepEqual(jpyResult.roles,['analyst','verifier']);assert.equal(jpyResult.state.attempt.status,'rejected');assert.deepEqual(jpyResult.state.attempt.reason,['Verifier rejected candidate']);assert.equal(jpyResult.state.attempt.verdict.errors[0].kind,'incomplete');assert(!jpyResult.state.accepted);assert.equal(jpyResult.state.attempt.rawCandidate.scenario.en.length,280);
 checks.push('Exact JPY 280/280 text passes reference validation (no false number 0), then an explicit incomplete-text stub verdict is saved unchanged');
 const conditional=await run(p,{rawAnalyst:eurProjected});assert.equal(conditional.state.attempt.status,'verified-scenario');assert.equal(conditional.state.attempt.source,'fixture');checks.push('Conditional remains-below is not a deterministic contradiction gate; synthetic verifier acceptance is persisted only in a test namespace');
 const trueContradiction=syntheticScenario(p,scenarioModelInput(p).input);trueContradiction.scenario.ru='Последнее дневное закрытие выше прежнего минимума';trueContradiction.scenario.en='The last daily close is above the previous low';
 const contradiction=await run(p,{rawAnalyst:JSON.stringify(trueContradiction),verdict:syntheticRejection({kind:'fact',temporalScope:'at-cutoff',claim:{ru:trueContradiction.scenario.ru,en:trueContradiction.scenario.en},fact:{ru:'Последнее закрытие — 1.11362, прежний минимум — 1.11657',en:'The last close is 1.11362 and the previous low is 1.11657'},factIds:['close:D1','structure:D1'],ru:'Закрытие ниже минимума, а тезис утверждает, что оно выше',en:'The close is below the low, whereas the claim asserts it is above'})});
 assert.equal(contradiction.state.attempt.status,'rejected');assert.deepEqual(contradiction.roles,['analyst','verifier']);checks.push('Actual above/below contradiction has a complete grounded bilingual assertion → fact → contradiction chain');
 const falseLevel=JSON.parse(eurProjected);falseLevel.scenario.en+=' Price is 999999.';const forged=await run(p,{rawAnalyst:JSON.stringify(falseLevel)});assert.deepEqual(forged.roles,['analyst']);assert(forged.state.attempt.reason.some(s=>s.includes('unsupported number')));
 const badId=JSON.parse(jpyRaw);badId.scenario.en=badId.scenario.en.replace('H4:z0','H4:z9999');const foreign=await run(j,{rawAnalyst:JSON.stringify(badId)});assert.deepEqual(foreign.roles,['analyst']);assert(foreign.state.attempt.reason.some(s=>s.includes('unknown reference')));checks.push('Invented number and unknown zone reference stop before verifier, not weakened by ID masking');
 const badFact=syntheticRejection();badFact.errors[0].fact.en='The actual close is 999999';const badReview=await run(p,{verdict:badFact});assert(badReview.state.attempt.reason.some(s=>s.includes('verifier fact: unsupported number')));assert(!badReview.state.accepted);
 const skip=syntheticScenario(p,scenarioModelInput(p).input);Object.assign(skip,{outcome:'skip',skipBasis:'zones',zones:[],scenario:{...skip.scenario,ru:'Нет подходящей подтверждённой зоны для сценария наблюдения',en:'No suitable verified zone is supplied for an observation scenario'}});
 const skipped=await run(p,{rawAnalyst:JSON.stringify(skip)});assert.equal(skipped.state.attempt.status,'verified-skip');checks.push('Complete verifier fact must itself be grounded; a supported synthetic Skip remains a successful assessment');
 const partial=await run(p,{rawAnalyst:eur.responseText,incomplete:true});assert.equal(partial.state.attempt.status,'error');assert.deepEqual(partial.state.attempt.reason,['Scenario output incomplete: max_output_tokens']);assert.deepEqual(partial.roles,['analyst']);assert.equal(partial.state.attempt.roles[0].rawText,eur.responseText);checks.push('API incomplete status saves exact raw text as technical error and never calls verifier/retries');
 for(const [pair,base,quote,priceDecimals]of [['eur-jpy','EUR','JPY',2],['xau-usd','XAU','USD',1],['nas100','INDEX','USD',0]]){const packet=structuredClone(p);packet.pair=pair;packet.instrument={base,quote,priceDecimals};context.SCENARIO_PAIRS[pair]=packet.instrument;try{const r=await run(packet);assert.equal(r.state.attempt.status,'verified-scenario');assert.deepEqual(r.roles,['analyst','verifier']);assert.equal(r.state.attempt.candidate.base,base);}finally{delete context.SCENARIO_PAIRS[pair];}}
 checks.push('JPY cross, metal and integer-scale instrument use identical prompt/client/host/verifier/storage code with packet configuration only');
 assert.deepEqual(await Promise.all(['eur-usd','usd-jpy'].map(p=>readFile(directory+'/pilot-historical-'+p+'.json','utf8'))),originals);assert.equal(await readFile(directory+'/completion-v5-2026-10-29.json','utf8'),receiptBefore);
 assert.deepEqual((await db.query("select key,md5(payload::text) hash from fx_tracker_cache where key in ('daily:manual:display','daily-scenario:pilot:historical:eur-usd','daily-scenario:pilot:historical:usd-jpy') order by key")).rows,baseline);
 console.log(JSON.stringify({identity,checks,externalCalls:0,realAI:0,originalsUnchanged:true}));
}finally{globalThis.fetch=actualFetch;await db.end();await globalThis.macroPool?.end();}
