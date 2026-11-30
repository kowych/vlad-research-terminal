// Offline sizing only: reads the exact retained public-market fixture. No
// env/credentials, database, provider/model calls or runtime cap changes.
import {readFile} from 'node:fs/promises';
import {moduleUrl} from './server-module-loader.mjs';
const load=name=>import(moduleUrl(new URL('../lib/research/'+name+'.ts',import.meta.url)));
const [pilot,review,ai]=await Promise.all(['daily-scenario-pilot','daily-scenario-review','fundamental-ai'].map(load));
const fixture=JSON.parse(await readFile(new URL('../tests/market/fixtures/daily-scenario-verifier-control-2026-10-29.json',import.meta.url),'utf8')),prompts=await pilot.readScenarioPrompts();
const rows=fixture.rows.map(row=>{
 const input={sample:'current',...row.input},config=pilot.SCENARIO_MODEL_PROPOSAL;
 const analyst=ai.structuredRequest({...config,maxOutputTokens:1024},prompts.analyst,input,review.scenarioAnalystSchemaFor(row.packet,row.input));
 const analystBound=ai.requestBound({...config,maxOutputTokens:1024},analyst);
 const schema=review.scenarioVerifierSchemaForZones(input.zones.map(z=>z.id).sort((a,b)=>Buffer.byteLength(b)-Buffer.byteLength(a)).slice(0,4));
 return {pair:row.pair,inputHash:row.attempt.packetHash,rawCandidateHash:row.rawCandidateHash,analystMaximumMicrousd:analystBound,caps:[512,1024,1536,2048].map(cap=>{
  const role={...config,maxOutputTokens:cap},exact=ai.structuredRequest(role,prompts.verifier,{input,candidate:row.attempt.candidate},review.scenarioVerifierSchemaFor(row.attempt.candidate)),worst=ai.structuredRequest(role,prompts.verifier,{input,candidate:'\\'.repeat(review.SCENARIO_CANDIDATE_BYTES/2+16)},schema);
  const verifierMaximumMicrousd=ai.requestBound(role,worst);
  return {cap,exactRequestBytes:Buffer.byteLength(JSON.stringify(exact)),worstRequestBytes:Buffer.byteLength(JSON.stringify(worst)),exactRequestMaximumMicrousd:ai.requestBound(role,exact),verifierMaximumMicrousd,fullPairMaximumMicrousd:analystBound+verifierMaximumMicrousd};
 })};
});
const caps=[512,1024,1536,2048].map(cap=>{const items=rows.map(r=>r.caps.find(x=>x.cap===cap)),verifierOnlyMaximumMicrousd=items.reduce((n,x)=>n+x.verifierMaximumMicrousd,0);return {cap,verifierOnlyMaximumMicrousd,exactVerifierOnlyMaximumMicrousd:items.reduce((n,x)=>n+x.exactRequestMaximumMicrousd,0),twentyLikeLargerPairMaximumMicrousd:Math.max(...items.map(x=>x.fullPairMaximumMicrousd))*20,twentyMeanComparablePairsMaximumMicrousd:items.reduce((n,x)=>n+x.fullPairMaximumMicrousd,0)*10,targetMicrousd:200000,withinTargetForLarger:items.every(x=>x.fullPairMaximumMicrousd*20<=200000)};});
console.log(JSON.stringify({offlineOnly:true,activeVerifierCap:pilot.scenarioRoleConfig(pilot.SCENARIO_MODEL_PROPOSAL,'verifier').maxOutputTokens,approvedVerifierCap:1536,runId:fixture.runId,cutoff:fixture.cutoff,model:pilot.SCENARIO_MODEL_PROPOSAL.model,reasoning:'low',reviewHash:pilot.scenarioReviewHash(prompts),tariff:{inputUsdPerMillion:.125,outputUsdPerMillion:.5,cacheDiscount:false},method:'ceil((UTF8 request bytes + 8192)*0.125 + output cap*0.50) microusd; exact candidate and existing worst-4KB-candidate pipeline bound shown separately. All output includes reasoning. Twenty means comparable packet sizes only, not other-pair readiness.',rows,caps},null,2));
