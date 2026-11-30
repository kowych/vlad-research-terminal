// --quote is read-only. --run is an explicit local owner action bound to its
// displayed cost, source hash and idempotency ID; no daily grant or auto retry.
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {moduleUrl} from './server-module-loader.mjs';
const root=process.cwd(),args=process.argv.slice(2),dir='/tmp/research-scenario-private';
const api=await import(moduleUrl(new URL('../lib/research/daily-scenario-pilot.ts',import.meta.url)));
const {scenarioModelInput}=await import(moduleUrl(new URL('../lib/research/daily-scenario-model-input.ts',import.meta.url)));
const {scenarioValidityIssues}=await import(moduleUrl(new URL('../lib/research/daily-scenario-review.ts',import.meta.url)));
const read=async(pair,sample)=>JSON.parse(await readFile(dir+'/'+pair+(sample==='historical'?'.historical':'')+'.json','utf8'));
const {SCENARIO_PAIRS}=await import(moduleUrl(new URL('../lib/research/daily-scenario-context.ts',import.meta.url)));
const pairs=Object.keys(SCENARIO_PAIRS),prompts=await api.readScenarioPrompts();
if(args.length===1&&args[0]==='--plan'){
 const samples={},breakdown={},writes=[];let original;try{original=JSON.parse(await readFile(dir+'/pilot-preparation-before-compact.json','utf8'));}catch{}let measurement;try{measurement=JSON.parse(await readFile(dir+'/token-measurement.json','utf8'));}catch{}let previous;try{previous=JSON.parse(await readFile(dir+'/pilot-preparation.json','utf8'));}catch{}
 for(const sample of ['current','historical']){samples[sample]={};for(const pair of pairs){
  const p=await read(pair,sample),old=p.modelInput;
  breakdown[sample+':'+pair]=original?.breakdown?.[sample+':'+pair]??previous?.breakdown?.[sample+':'+pair]??{beforeBytes:p.size.bytes,beforeCategories:Object.fromEntries(Object.entries(old).map(([k,v])=>[k,Buffer.byteLength(JSON.stringify(v))]))};
  const auditOnly=structuredClone(p);for(const tf of Object.values(auditOnly.timeframes))tf.status='usable';
  const comparable=scenarioModelInput(auditOnly).input;breakdown[sample+':'+pair].cutoff??=p.cutoff;breakdown[sample+':'+pair].compactBothTfBytes=Buffer.byteLength(JSON.stringify(comparable));breakdown[sample+':'+pair].modelOhlcCount=30;
  const {input,sourceIndex}=scenarioModelInput(p),serialized=JSON.stringify(input),bytes=Buffer.byteLength(serialized);
  p.modelInput=input;p.sourceIndex=sourceIndex;p.size={...p.size,bytes,characters:serialized.length,estimatedTokens:sample==='historical'?measurement?.pairs?.[pair]?.after?.tokens??null:null,over150KB:bytes>150000,tokenEstimate:'Local o200k_base BPE where measured, not Luna billing tokens; see technical preparation. No bytes/3 estimate.'};
  writes.push([dir+'/'+pair+(sample==='historical'?'.historical':'')+'.json',JSON.stringify(p)]);
  const plan=api.scenarioPilotPlan(p,sample,prompts),measured=measurement?.pairs?.[pair],measurementMatches=measured?.analyst?.requestHash===plan.analyst.requestHash&&measured?.verifier?.requestHash===plan.verifier.requestHash;
  samples[sample][pair]={...plan,localTokens:sample==='historical'&&measurementMatches?measured:null,sizeAudit:breakdown['current:'+pair],inputIssues:scenarioValidityIssues(p,sample,new Date(),api.SCENARIO_CALL_HEADROOM)};
 }}
 for(const[file,data]of writes)await writeFile(file,data,{mode:0o600});
 const result={preparedAt:new Date().toISOString(),liveAuthorized:false,samples,breakdown};
 await writeFile(dir+'/pilot-preparation.json',JSON.stringify(result),{mode:0o600});
 console.log(JSON.stringify({liveAuthorized:false,samples:Object.fromEntries(Object.entries(samples).map(([s,ps])=>[s,Object.fromEntries(Object.entries(ps).map(([id,p])=>[id,{cutoff:p.cutoff,categories:p.categories,analyst:p.analyst,verifier:p.verifier,maximumUsd:p.totalMaximumMicrousd/1e6,inputIssues:p.inputIssues}]))])),breakdown}));
}else if(args.length===1&&args[0]==='--reevaluate'){
 const {normaliseScenarioCandidate,scenarioCandidateIssues,scenarioHash}=await import(moduleUrl(new URL('../lib/research/daily-scenario-review.ts',import.meta.url))),old=JSON.parse(await readFile('tests/market/fixtures/daily-scenario-original-pilot.json','utf8')),result=[];
 for(const item of old.samples){const packet=await read(item.pair,'historical'),raw=JSON.parse(item.responseText),n=normaliseScenarioCandidate(packet,raw),issues=scenarioCandidateIssues(packet,n.value);result.push({id:'first:'+item.pair,pair:item.pair,originalSha256:item.sha256,normalizations:n.changes,issues,readyForVerifier:false,inspection:'Offline contract/provenance checks only, not a verifier decision. Completeness, usefulness and bilingual meaning still require review; never repair an original response.',reason:'Old output lacks the newer outcome/location/zone-role contract; no inferred replacement'});}
 for(const pair of pairs){const packet=await read(pair,'historical'),prior=JSON.parse(await readFile(dir+'/pilot-historical-'+pair+'.json','utf8')),c=api.scenarioContinuation(packet,'historical',prior),plan=api.scenarioPilotPlan(packet,'historical',prompts);result.push({id:'latest:'+pair,pair,sourceRunId:prior.attempt.runId,sourceVersion:prior.attempt.version,packetHash:c.packetHash,rawHash:scenarioHash(c.raw),normalizations:c.normalizations,issues:c.issues,readyForVerifier:c.ready,maximumVerifierMicrousd:plan.verifier.maximumMicrousd,...(c.ready?{candidate:c.candidate}:{})});}
 const value={evaluatedAt:new Date().toISOString(),version:api.scenarioPilotPlan(await read(pairs[0],'historical'),'historical',prompts).version,accepted:false,paidCalls:0,results:result};await writeFile(dir+'/pilot-reevaluation.json',JSON.stringify(value),{mode:0o600});console.log(JSON.stringify({...value,results:result.map(r=>({...r,candidate:undefined}))}));
}else if(['--quote','--run'].includes(args[0])){
 const get=name=>{const n=args.indexOf(name);return n<0?null:args[n+1];},sample=get('--sample')??'historical',selected=(get('--pair')??pairs.join(',')).split(','),mode=args.includes('--verifier-only')?'verifier-only':'full';
 assert(['current','historical'].includes(sample));assert(selected.length&&selected.every(p=>pairs.includes(p))&&new Set(selected).size===selected.length);
 const {budgetEnabled}=await import(moduleUrl(new URL('../lib/research/fundamental-ai.ts',import.meta.url)));
 const {randomUUID}=await import('node:crypto'),requestId=get('--request-id')??randomUUID(),maximumUsd=Number(get('--max-usd')??.02);
 assert(Number.isFinite(maximumUsd)&&maximumUsd>0&&maximumUsd<=.20&&Number.isSafeInteger(maximumUsd*1e6));
 const packets=await Promise.all(selected.map(p=>read(p,sample)));
 createRequire(import.meta.url)('@next/env').loadEnvConfig(root,false,{info(){},error(){}});process.env.RESEARCH_DAILY_MANUAL='1';
 const {scenarioStore}=await import(moduleUrl(new URL('../lib/research/daily-scenario-store.server.ts',import.meta.url))),{rankingBudget,availableRankingBudget}=await import(moduleUrl(new URL('../lib/research/fundamental-budget.server.ts',import.meta.url))),{scenarioHash}=await import(moduleUrl(new URL('../lib/research/daily-scenario-review.ts',import.meta.url)));
 try{
  const standing=JSON.parse(await readFile('data/fundamental-ai-config.json','utf8'));assert(standing.enabled,'Standing Research AI disabled');
  const config={...api.SCENARIO_MODEL_PROPOSAL,enabled:true,dailyUsd:Math.min(.25,standing.dailyUsd),runUsd:Math.min(maximumUsd,standing.runUsd)},store=scenarioStore(undefined,dir),available=await availableRankingBudget(config),issues=[];
  const quotes=[];for(const packet of packets){const prior=await store.load(packet.pair,sample),continuation=mode==='verifier-only'?api.scenarioContinuation(packet,sample,prior):null,plan=api.scenarioPilotPlan(packet,sample,prompts,config);quotes.push({pair:packet.pair,cutoff:packet.cutoff,packetHash:scenarioHash({sample,...scenarioModelInput(packet).input}),maximumMicrousd:mode==='verifier-only'?plan.verifier.maximumMicrousd:plan.totalMaximumMicrousd,continuation:continuation?{ready:continuation.ready,issues:continuation.issues,originRunId:continuation.originRunId,rawHash:continuation.raw===undefined?null:scenarioHash(continuation.raw)}:null});issues.push(...scenarioValidityIssues(packet,sample,new Date(),api.SCENARIO_CALL_HEADROOM),...(continuation?.issues??[]));}
  if(!budgetEnabled(config))issues.push('AI disabled or pricing expired');
  const total=quotes.reduce((n,p)=>n+p.maximumMicrousd,0),reviewHash=api.scenarioReviewHash(prompts,config),quoteHash=scenarioHash({sample,mode,quotes,reviewHash,maximumUsd});
  if(total>Math.min(200000,Math.floor(config.runUsd*1e6)))issues.push('Requested roles exceed confirmed pass maximum');if(total>available)issues.push('Insufficient shared budget: need '+total+' microusd; available '+available);
  console.log(JSON.stringify({kind:'owner-manual-quote',checkedAt:new Date().toISOString(),requestId,sample,mode,model:config.model,reasoning:config.reasoningEffort,quotes,maximumMicrousd:total,maximumUsd:total/1e6,availableMicrousd:available,availableUsd:available/1e6,maximumCalls:selected.length*(mode==='verifier-only'?1:2),confirmedMaximumUsd:maximumUsd,quoteHash,issues,command:`node scripts/daily-scenario-pilot.mjs --run --pair ${selected.join(',')} --sample ${sample} --request-id ${requestId} --quote-hash ${quoteHash} --max-usd ${maximumUsd}${mode==='verifier-only'?' --verifier-only':''}`}));
  if(args[0]==='--run'){
   assert(get('--request-id')&&get('--max-usd')&&get('--quote-hash')===quoteHash,'Run requires the displayed request ID, quote hash and explicit maximum');assert(!issues.length,issues.join('; '));
   const key=(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]??'';assert(key.startsWith('sk-'),'AI key unavailable');
   const result=await api.runScenarioPilot({packets,sample,prompts,config,key,store,budget:run=>rankingBudget(run,config),remainingBudget:()=>availableRankingBudget(config),source:'openai',manual:{requestId,mode},readPacket:pair=>read(pair,sample)});
   console.log(JSON.stringify(result.map(s=>({pair:s.attempt.pair,status:s.attempt.status,reason:s.attempt.reason,costMicrousd:s.attempt.costMicrousd,requestId:s.attempt.requestId,runId:s.attempt.runId}))));
  }
 }finally{await globalThis.macroPool?.end();}
}else throw Error('Usage: --plan | --quote --pair eur-usd [--verifier-only] | --run --pair eur-usd --request-id UUID --quote-hash HASH --max-usd AMOUNT');
