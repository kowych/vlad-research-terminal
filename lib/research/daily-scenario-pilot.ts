import {readFile} from 'node:fs/promises';
import {structuredCall,structuredRequest,requestBound,budgetEnabled,AI_REQUEST_TIMEOUT_MS,type AIConfig,type Budget} from './fundamental-ai';
import {scenarioModelInput} from './daily-scenario-model-input';
import type {ScenarioPacket} from './daily-scenario-packet';
import {SCENARIO_VERIFIER_OUTPUT_TOKENS} from './daily-scenario-limits';
import {SCENARIO_REVIEW_VERSION,scenarioHash,scenarioAnalystSchema,scenarioAnalystSchemaFor,scenarioVerifierSchema,scenarioVerifierSchemaFor,scenarioVerifierSchemaForZones,scenarioVerifierClaims,scenarioCandidateIssues,scenarioVerifierIssues,scenarioValidityIssues,normaliseScenarioCandidate,SCENARIO_CANDIDATE_BYTES,type ScenarioSample,type ScenarioCandidate,type ScenarioVerdict} from './daily-scenario-review';

// Proposal only. $0.10/M ordinary input, $0.125/M cache writes: use the
// higher rate for ALL input in reservations/accounting, never assume a discount.
// Report this as conservatively accounted usage, not exact provider billing.
export const SCENARIO_MODEL_PROPOSAL:AIConfig={enabled:false,model:'gpt-6-luna',reasoningEffort:'low',maxOutputTokens:1024,dailyUsd:.20,runUsd:.20,inputUsdPerMillion:.125,outputUsdPerMillion:.50,priceValidUntil:'2026-11-14'};
export const scenarioReviewHash=(prompts:ScenarioPrompts,config:AIConfig=SCENARIO_MODEL_PROPOSAL)=>scenarioHash({version:SCENARIO_REVIEW_VERSION,prompts,schemas:{analyst:scenarioAnalystSchema,verifier:scenarioVerifierSchema},model:config.model,reasoning:config.reasoningEffort,maxOutputTokens:{analyst:config.maxOutputTokens,verifier:SCENARIO_VERIFIER_OUTPUT_TOKENS}});
export const SCENARIO_SAVE_HEADROOM=15000;
export const SCENARIO_CALL_HEADROOM=AI_REQUEST_TIMEOUT_MS*2+SCENARIO_SAVE_HEADROOM;
export type ScenarioPrompts={analyst:string;verifier:string};
export const readScenarioPrompts=async():Promise<ScenarioPrompts>=>({analyst:await readFile('docs/prompts/daily-scenario-analyst-v1.md','utf8'),verifier:await readFile('docs/prompts/daily-scenario-verifier-v2.md','utf8')});
export const SCENARIO_PASS_MICROUSD=200000;
export const scenarioDay=(at:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
export const scenarioRoleConfig=(config:AIConfig,role:'analyst'|'verifier')=>({...config,maxOutputTokens:role==='analyst'?1024:SCENARIO_VERIFIER_OUTPUT_TOKENS});
export function scenarioPilotPlan(packet:ScenarioPacket,sample:ScenarioSample,prompts:ScenarioPrompts,config=SCENARIO_MODEL_PROPOSAL){
 const input={sample,...scenarioModelInput(packet).input};
 const ac=scenarioRoleConfig(config,'analyst'),vc=scenarioRoleConfig(config,'verifier');
 const analyst=structuredRequest(ac,prompts.analyst,input,scenarioAnalystSchemaFor(packet));
 // Host rejects serialized candidates >4KB. A backslash-filled string pads
// the nested JSON request more than any accepted candidate of that byte size.
 const verifier=structuredRequest(vc,prompts.verifier,{input,candidate:'\\'.repeat(SCENARIO_CANDIDATE_BYTES/2+16)},scenarioVerifierSchemaForZones(input.zones.map(z=>z.id).sort((a,b)=>Buffer.byteLength(b)-Buffer.byteLength(a)).slice(0,4)));
 const audit=(body:unknown,c:AIConfig)=>{const bytes=Buffer.byteLength(JSON.stringify(body));return {requestHash:scenarioHash(body),requestBytes:bytes,estimatedInputTokens:null,maximumInputTokens:bytes+8192,maximumOutputTokens:c.maxOutputTokens,maximumMicrousd:requestBound(c,body)};};
 const a=audit(analyst,ac),v=audit(verifier,vc);
 return {version:SCENARIO_REVIEW_VERSION,pair:packet.pair,sample,cutoff:packet.cutoff,model:config.model,reasoning:config.reasoningEffort,maxOutputTokens:config.maxOutputTokens,
  categories:Object.fromEntries(Object.entries(input).map(([k,x])=>[k,Buffer.byteLength(JSON.stringify(x))])),analyst:a,verifier:v,totalMaximumMicrousd:a.maximumMicrousd+v.maximumMicrousd,
  tokenMethod:'Local plain-text BPE measurements are provided by the offline tokenizer audit; no bytes/3 estimate. Model-specific Responses framing/encoding is unmeasured. Reservation uses full UTF-8 request bytes +8192, worst candidate, all output including reasoning, and the higher $0.125/M cache-write input rate; no discounts. Shared ledger costs are conservative upper accounting, not exact provider billing.',prompts};
}
export type ScenarioRoleAudit={role:string;status?:string;responseId?:string|null;incompleteReason?:string|null;http?:number;elapsedMs:number;usage?:{input_tokens:number;output_tokens:number;input_tokens_details?:Record<string,number>;output_tokens_details?:Record<string,number>};candidate?:unknown;rawText?:string;rawTexts?:string[];transportError?:string};
type ScenarioStoredResponse=Awaited<ReturnType<typeof structuredCall>>&{status?:string;incompleteReason?:string|null;rawTexts?:string[]};
export type ScenarioAttempt={verifierClaims?:ReturnType<typeof scenarioVerifierClaims>;version:string;day:string;stage?:'analyst'|'verifier';status:'verified-scenario'|'verified-skip'|'input-blocked'|'rejected'|'error'|'running'|'accepted'|'analyst-rejected'|'verifier-rejected'|'blocked'|'expired'|'failed';packetHash:string;reviewHash:string;sample:ScenarioSample;pair:string;cutoff:string;contextValidAt?:string;requestId?:string;requestHash?:string;mode?:'full'|'verifier-only';originRunId?:string;rawCandidate?:unknown;rawText?:string;normalizations?:string[];startedAt:string;finishedAt?:string;reason?:string[];runId?:string;candidate?:ScenarioCandidate;verdict?:ScenarioVerdict;source:'fixture'|'openai';costMicrousd:number|null;roles?:ScenarioRoleAudit[];qualityReview?:{ru:string;en:string}[];zoneValues:{id:string;timeframe:string;kind:string;low:number;high:number;scope:string;through:string}[]};
export type ScenarioPilotState={attempt:ScenarioAttempt;accepted?:ScenarioAttempt;history?:ScenarioAttempt[]};
export type ScenarioStore={claimRequest:(pair:string,id:string,hash:string)=>Promise<'claimed'|'duplicate'|'busy'>;loadRequest:(pair:string,id:string)=>Promise<ScenarioPilotState|null>;ownsRequest:(pair:string,id:string)=>Promise<boolean>;finishRequest:(state:ScenarioPilotState)=>Promise<void>;load:(pair:string,sample:ScenarioSample)=>Promise<ScenarioPilotState|null>;save:(state:ScenarioPilotState)=>Promise<void>;
 createRun:(binding:unknown,cutoff:string,universe:string[])=>Promise<string>;response:(run:string,role:'analyst'|'verifier',prompt:string,value:ScenarioStoredResponse)=>Promise<void>};
export function scenarioContinuation(packet:ScenarioPacket,sample:ScenarioSample,prior:ScenarioPilotState|null){
 const a=[prior?.attempt,...(prior?.history??[]).slice().reverse()].find(a=>a&&(a.rawCandidate!==undefined||a.roles?.some(r=>r.role==='analyst'&&r.status==='completed'))),input={sample,...scenarioModelInput(packet,a?.contextValidAt??packet.cutoff).input};
 const raw=a?.rawCandidate??a?.roles?.find(r=>r.role==='analyst'&&r.status==='completed')?.candidate;
 const normalized=normaliseScenarioCandidate(packet,raw,input),issues:string[]=[];
 if(!a||a.source!=='openai'||!a.runId||!['daily-scenario-review-v4-evidence',SCENARIO_REVIEW_VERSION].includes(a.version))issues.push('No compatible completed analyst source');
 if(a?.packetHash!==scenarioHash(input)||a?.cutoff!==packet.cutoff||a?.sample!==sample)issues.push('Original analyst input differs from the supplied packet');
 issues.push(...scenarioCandidateIssues(packet,raw,input));
 return {ready:!issues.length,issues,raw,candidate:normalized.value as ScenarioCandidate,normalizations:normalized.changes,originRunId:a?.originRunId??a?.runId??null,packetHash:scenarioHash(input)};
}
export async function runScenarioPilot(args:{packets:ScenarioPacket[];sample:ScenarioSample;prompts:ScenarioPrompts;config:AIConfig;key:string;store:ScenarioStore;budget:(runId:string)=>Budget;
 manual?:{requestId:string;mode?:'full'|'verifier-only'};blockedReason?:string;remainingBudget?:()=>Promise<number>;transport?:typeof fetch;source:'fixture'|'openai';now?:()=>Date;readPacket?:(pair:string)=>Promise<ScenarioPacket>}){
 // Missing manual action is a saved read, never a new or repeated paid attempt.
 if(!args.manual)return (await Promise.all(args.packets.map(p=>args.store.load(p.pair,args.sample)))).filter((s):s is ScenarioPilotState=>!!s);
 const requestId=args.manual.requestId.trim().toLowerCase(),mode=args.manual.mode??'full';
 if(!/^[a-f0-9-]{36}$/.test(requestId))throw Error('Explicit UUID request ID required');
 const reviewHash=scenarioReviewHash(args.prompts,args.config),now=args.now??(()=>new Date()),day=scenarioDay(now()),universe=args.packets.map(p=>p.pair);
 if(!universe.length||universe.length>20||new Set(universe).size!==universe.length)throw Error('Invalid pilot universe');
 const plans=args.packets.map(p=>scenarioPilotPlan(p,args.sample,args.prompts,args.config)),bound=(p:typeof plans[number])=>mode==='verifier-only'?p.verifier.maximumMicrousd:p.totalMaximumMicrousd,total=plans.reduce((n,p)=>n+bound(p),0);
 const output:ScenarioPilotState[]=[];let runId:string|undefined;
 for(const [index,packet]of args.packets.entries()){
  const headroom=mode==='verifier-only'?AI_REQUEST_TIMEOUT_MS+SCENARIO_SAVE_HEADROOM:SCENARIO_CALL_HEADROOM;
  const contextValidAt=args.sample==='historical'?packet.cutoff:new Date(now().getTime()+headroom).toISOString();
  const input={sample:args.sample,...scenarioModelInput(packet,contextValidAt).input},packetHash=scenarioHash(input);
  const seed=mode==='verifier-only'?scenarioContinuation(packet,args.sample,await args.store.load(packet.pair,args.sample)):null,sourceCandidateHash=seed?.raw===undefined?null:scenarioHash(seed.raw);
  const requestHash=scenarioHash({requestId,mode,packetHash,reviewHash,sourceCandidateHash,source:args.source,runUsd:args.config.runUsd,dailyUsd:args.config.dailyUsd});
  const retained=await args.store.loadRequest(packet.pair,requestId);
  if(retained){if(retained.attempt.requestHash!==requestHash)throw Error('Request ID is bound to different inputs/options');output.push(retained);continue;}
  const claim=await args.store.claimRequest(packet.pair,requestId,requestHash);
  if(claim!=='claimed'){
   const duplicate=await args.store.loadRequest(packet.pair,requestId);if(duplicate){output.push(duplicate);continue;}
   output.push({attempt:{version:SCENARIO_REVIEW_VERSION,day,status:claim==='duplicate'?'running':'blocked',packetHash,reviewHash,requestId,requestHash,mode,sample:args.sample,pair:packet.pair,cutoff:packet.cutoff,startedAt:now().toISOString(),source:args.source,costMicrousd:0,reason:[claim==='duplicate'?'This manual request is already running':'Another manual request for this pair is running'],zoneValues:[]}});continue;
  }
  const prior=await args.store.load(packet.pair,args.sample);
  const attempt:ScenarioAttempt={version:SCENARIO_REVIEW_VERSION,day,status:'running',packetHash,reviewHash,requestId,requestHash,mode,sample:args.sample,pair:packet.pair,cutoff:packet.cutoff,contextValidAt,startedAt:now().toISOString(),source:args.source,costMicrousd:0,zoneValues:input.zones.map(z=>{const d=z.data as {timeframe:string;kind:string;low:number;high:number;scope:string;lifecycle:{checkedThrough:string}};return {id:z.id,timeframe:d.timeframe,kind:d.kind,low:d.low,high:d.high,scope:d.scope,through:d.lifecycle.checkedThrough};})};
  const state:ScenarioPilotState={attempt,...(prior?.accepted?{accepted:prior.accepted}:{}),...(prior?{history:[...(prior.history??[]),prior.attempt]}:{})};
  const finish=async(status:ScenarioAttempt['status'],reason:string[]=[])=>{attempt.status=status;attempt.reason=reason;attempt.finishedAt=now().toISOString();if(status==='verified-scenario'||status==='verified-skip')state.accepted={...attempt};await args.store.save(state);await args.store.finishRequest(state);output.push(state);};
  const check=async(reserve=0)=>{const current=args.readPacket?await args.readPacket(packet.pair):packet,currentInput=scenarioModelInput(current,contextValidAt).input,issues=scenarioValidityIssues(current,args.sample,now(),reserve,currentInput);if(scenarioHash({sample:args.sample,...currentInput})!==packetHash)issues.push('Packet changed during pilot');if(!await args.store.ownsRequest(packet.pair,requestId))issues.push('Manual request lease lost/expired');return issues;};
  try{
   const inputIssues=scenarioValidityIssues(packet,args.sample,now(),headroom,input),blockers=[...inputIssues];
   if(args.blockedReason)blockers.push(args.blockedReason);
   if(!budgetEnabled(args.config,now()))blockers.push('Model/budget approval disabled or pricing expired');
   if(args.remainingBudget){const available=await args.remainingBudget(),needed=plans.slice(index).reduce((n,p)=>n+bound(p),0);if(needed>available)blockers.push('Shared UTC budget insufficient: need '+needed+' microusd; available '+available);}
   if(total>Math.min(SCENARIO_PASS_MICROUSD,Math.floor(Math.min(args.config.runUsd,args.config.dailyUsd)*1e6)))blockers.push('Complete requested roles exceed approved ceiling');
   const continuation=mode==='verifier-only'?scenarioContinuation(packet,args.sample,prior):null;
   if(continuation&&!continuation.ready)blockers.push(...continuation.issues);
   if(continuation&&sourceCandidateHash!==(continuation.raw===undefined?null:scenarioHash(continuation.raw)))blockers.push('Saved analyst candidate changed before claim');
   if(blockers.length){await finish(inputIssues.length?'input-blocked':'blocked',blockers);continue;}
   runId??=await args.store.createRun({requestId,mode,version:SCENARIO_REVIEW_VERSION,reviewHash,day,sample:args.sample,packets:args.packets.map(p=>scenarioModelInput(p).input)},packet.cutoff,universe);attempt.runId=runId;await args.store.save(state);
   let analyst:Awaited<ReturnType<typeof structuredCall>>|undefined;
   if(continuation){attempt.originRunId=continuation.originRunId!;attempt.rawCandidate=continuation.raw;attempt.candidate=continuation.candidate;attempt.normalizations=continuation.normalizations;}
   else{
    attempt.stage='analyst';analyst=await structuredCall({config:scenarioRoleConfig(args.config,'analyst'),key:args.key,prompt:args.prompts.analyst,input,schema:scenarioAnalystSchemaFor(packet),budget:args.budget(runId),purpose:{economy:packet.pair,role:'analyst',feature:'daily-scenario-v1'},transport:args.transport});
    await args.store.response(runId,'analyst',args.prompts.analyst,analyst);attempt.costMicrousd=analyst.costMicrousd;attempt.rawCandidate=analyst.payload;attempt.rawText=analyst.rawText;attempt.roles=[{role:'analyst',status:'completed',elapsedMs:analyst.elapsedMs??0,usage:analyst.usage,candidate:analyst.payload,rawText:analyst.rawText}];
    const normalized=normaliseScenarioCandidate(packet,analyst.payload,input);attempt.normalizations=normalized.changes;
    const invalid=scenarioCandidateIssues(packet,normalized.value,input);if(invalid.length){await finish('rejected',invalid);continue;}attempt.candidate=normalized.value as ScenarioCandidate;
   }
   const expired=await check(AI_REQUEST_TIMEOUT_MS+SCENARIO_SAVE_HEADROOM);if(expired.length){await finish('input-blocked',expired);continue;}
   attempt.stage='verifier';attempt.verifierClaims=scenarioVerifierClaims(attempt.candidate!);
   const verifier=await structuredCall({config:scenarioRoleConfig(args.config,'verifier'),key:args.key,prompt:args.prompts.verifier,input:{input,candidate:attempt.candidate},schema:scenarioVerifierSchemaFor(attempt.candidate!),budget:args.budget(runId),purpose:{economy:packet.pair,role:'verifier',feature:'daily-scenario-v1'},transport:args.transport});
   await args.store.response(runId,'verifier',args.prompts.verifier,verifier);attempt.roles=[...(attempt.roles??[]),{role:'verifier',status:'completed',elapsedMs:verifier.elapsedMs??0,usage:verifier.usage,candidate:verifier.payload,rawText:verifier.rawText}];attempt.costMicrousd=verifier.costMicrousd===null||analyst?.costMicrousd===null?null:(analyst?.costMicrousd??0)+verifier.costMicrousd;
   const reviewIssues=scenarioVerifierIssues(verifier.payload,packet,input,attempt.candidate);attempt.verdict=verifier.payload as ScenarioVerdict;
   if(analyst&&(analyst.invocation.contextId===verifier.invocation.contextId||analyst.invocation.invocationId===verifier.invocation.invocationId))reviewIssues.push('Verifier context is not separate');
   if(reviewIssues.length){await finish('error',reviewIssues.map(i=>'Invalid verifier response: '+i));continue;}
   if(attempt.verdict.decision!=='accept'){await finish('rejected',['Verifier rejected candidate']);continue;}
   const finalIssues=[...await check(),...scenarioCandidateIssues(packet,attempt.candidate,input)];
   await finish(finalIssues.length?'input-blocked':attempt.candidate!.outcome==='skip'?'verified-skip':'verified-scenario',finalIssues);
  }catch(error){
   const audit=(error as {scenarioAudit?:{status:string;contextId:string;responseId:string|null;incompleteReason:string|null;validationError?:string;rawTexts:string[];usage:ScenarioRoleAudit['usage'];elapsedMs:number}})?.scenarioAudit;
   if(audit){
    const role=attempt.stage??'analyst',rawText=audit.rawTexts.length===1?audit.rawTexts[0]:undefined;
    attempt.roles=[...(attempt.roles??[]),{role,status:audit.status,responseId:audit.responseId,incompleteReason:audit.incompleteReason,transportError:audit.validationError,rawText,rawTexts:audit.rawTexts,usage:audit.usage,elapsedMs:audit.elapsedMs}];
    if(role==='analyst')attempt.rawText=rawText;
    // Preserve the failure envelope in the same immutable response archive.
    // It has no decision and can never stand in for a verifier verdict.
    await args.store.response(runId!,role,role==='verifier'?args.prompts.verifier:args.prompts.analyst,{
     payload:{status:audit.status,incompleteReason:audit.incompleteReason,rawTexts:audit.rawTexts},
     invocation:{model:args.config.model,contextId:audit.contextId,invocationId:audit.responseId},costMicrousd:null,
     rawText,rawTexts:audit.rawTexts,usage:audit.usage,elapsedMs:audit.elapsedMs,status:audit.status,incompleteReason:audit.incompleteReason
    });
   }
   const paid=attempt.roles??[];
   attempt.costMicrousd=paid.length&&paid.every(r=>Number.isInteger(r.usage?.input_tokens)&&Number.isInteger(r.usage?.output_tokens))?paid.reduce((sum,r)=>sum+Math.ceil(r.usage!.input_tokens*args.config.inputUsdPerMillion+r.usage!.output_tokens*args.config.outputUsdPerMillion),0):null;
   await finish('error',[error instanceof Error?error.message:'Pilot failed']);
  }
 }
 return output;
}
