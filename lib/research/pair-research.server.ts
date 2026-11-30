import 'server-only';
import {isDailyPairPaused,NZD_ANALYSIS_PAUSED} from './daily-universe';
import {readFile} from 'node:fs/promises';
import {query,databaseTransaction} from '@/lib/database';
import {resolveTrackerContext} from '@/lib/market/context.server';
import {rankingBudget,availableRankingBudget} from './fundamental-budget.server';
import config from '@/data/fundamental-ai-config.json';
import {PAIR_RESEARCH_VERSION,researchHash,researchBounds,runPairAgents,analystConfig,verifierConfig,type PairPacket} from './pair-research';
import {readPairResearch} from './pair-research-store.server';
import {readMonetaryBoard} from './monetary-support.server';
import {monetaryHeadroomIssues,pairHeadroomIssues,reviewHeadroomMs} from './review-headroom';
import {buildPairPacket} from './pair-packet.server';
import {activeResearchContract} from './pair-research-contract.server';
import {researchEligibility,affordableResearchBatch,retryableResearchAttempt} from './pair-research-queue';
import {pairDecisionFingerprint,batchDecisionFingerprint,subsetPairPacket} from './pair-research-fingerprint';
const PILOT=['gbp-usd','eur-cad'];
export async function preparePairPacket(only?:string[]):Promise<PairPacket>{return databaseTransaction(async c=>{
 await c.query('set transaction isolation level repeatable read');
 const at=new Date(),ctx=await resolveTrackerContext(at,c);
 return buildPairPacket(c,ctx,at.toISOString(),only);
});}
export async function pairPrompts(){return (await activeResearchContract()).prompts;}
export const pairConfig={...config,reasoningEffort:'low' as const};
export function packetFingerprint(packet:PairPacket,prompts:{analyst:string;verifier:string}){return researchHash({decision:batchDecisionFingerprint(packet),prompts,model:pairConfig.model,reasoningEffort:pairConfig.reasoningEffort});}
export async function researchPlan(pilot=false,only?:string[]){
 const packet=await preparePairPacket(only??(pilot?PILOT:undefined)),prompts=await pairPrompts();
 return {packet,prompts,bounds:researchBounds(pairConfig,packet,prompts),fingerprint:packetFingerprint(packet,prompts)};
}
export async function runDailyPairResearch(options:{refreshJobId?:string;pilot?:boolean;contextId?:string;reviewRun?:string;only?:string[]}={}){
 if(options.only?.some(isDailyPairPaused)){
  const paused=options.only.filter(isDailyPairPaused),only=options.only.filter(id=>!isDailyPairPaused(id));
  if(!only.length)return {created:false,status:'paused',reason:NZD_ANALYSIS_PAUSED,paused,accepted:0,remaining:0};
  options={...options,only};
 }
 if(options.refreshJobId){const job=(await query<{status:string}>('select status from fx_tracker_refresh_jobs where id=$1',[options.refreshJobId])).rows[0];if(!job||!['succeeded','partial'].includes(job.status))throw Error('Prices have not completed.');}
 const source=options.reviewRun?(await query<{id:string;packet:PairPacket;prompts:{analyst:string;verifier:string};analyst:unknown;invocations:{analyst:unknown};status:string;reason:string;accepted:{id:string}[]}>("select id::text,packet,prompts,analyst,invocations,status,reason,accepted from daily_pair_research_runs where id=$1",[options.reviewRun])).rows[0]:null;
 const contract=await activeResearchContract();
 if(options.reviewRun&&(!source||source.packet.contractHash!==contract.hash||!source.analyst||!(source.status==='failed'&&['analysis-unavailable','analyst-evidence-rejected','verifier-evidence-rejected'].includes(source.reason)||source.status==='partial'&&!!options.only?.length&&options.only.every(id=>!source.accepted.some(a=>a.id===id)))))throw Error('Retained analyst is not eligible for current-contract review.');
 const plan=source?{packet:options.only?subsetPairPacket(source.packet,options.only):source.packet,prompts:source.prompts}:await researchPlan(options.pilot,options.only);
 if(options.contextId&&plan.packet.contextId!==options.contextId)throw Error('Requested context has changed.');
 const current=await readPairResearch(plan.packet.contextId,undefined,plan.packet.cutoff,plan.packet);
 const unchanged=plan.packet.pairs.filter(p=>current[p.id]?.current);
 for(const pair of unchanged){const r=current[pair.id];await query(`insert into daily_pair_research_validations(run_id,pair_id,context_id,contract_hash,fingerprint,evidence_hash,validated_at) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing`,[r.runId,pair.id,plan.packet.contextId,contract.hash,pairDecisionFingerprint(plan.packet,pair),researchHash(plan.packet.facts.filter(f=>pair.evidenceIds.includes(f.id))),plan.packet.cutoff]);}
 const pending=plan.packet.pairs.filter(p=>source||!current[p.id]?.current).sort((a,b)=>{const x=current[a.id]?.cutoff??'',y=current[b.id]?.cutoff??'';return x.localeCompare(y)||a.id.localeCompare(b.id);}).map(p=>p.id);
 if(!pending.length)return {created:false,status:'reviewed',accepted:unchanged.length,reused:unchanged.length};
 const eligibility=researchEligibility(plan.packet,pending),blocked=eligibility.blocked;pending.splice(0,pending.length,...eligibility.ready);
 const attempted:string[]=[],runs:{id:string;status:string;accepted:number}[]=[];
 let reason='';
 while(pending.length){
  // A source check can expire while an earlier batch is being reviewed.
  // Recheck the existing gate before each new manual batch can reserve money.
  if(process.env.RESEARCH_DAILY_MANUAL==='1'){
   const board=await readMonetaryBoard();
   const until=Date.now()+reviewHeadroomMs(pending.length),issues=[...monetaryHeadroomIssues(board,until,true),...pairHeadroomIssues(plan.packet,pending,until)];
   if(issues.length){
    reason='monetary-inputs-not-ready: '+issues.join('; ');
    break;
   }
  }
  const remaining=await availableRankingBudget(pairConfig);
  const selected=affordableResearchBatch(plan.packet,pending,remaining,pairConfig,plan.prompts,!!source);
  if(!selected){reason='daily-budget-reached';break;}
  let {packet}=selected;
  const decisionFingerprint=packetFingerprint(packet,plan.prompts);packet={...packet,decisionFingerprint};
  const run=await databaseTransaction(async c=>{
   await c.query("select pg_advisory_xact_lock(hashtextextended('daily-pair-research',0))");
   await c.query("update daily_pair_research_runs set status='failed',reason='worker-expired',finished_at=clock_timestamp(),updated_at=clock_timestamp() where status='running' and updated_at<clock_timestamp()-interval '10 minutes'");
   const active=(await c.query<{id:string;status:string}>("select id::text,status from daily_pair_research_runs where status='running' limit 1")).rows[0];if(active)return {...active,created:false};
   const prior=(await c.query<{id:string;status:string;reason:string}>("select id::text,status,reason from daily_pair_research_runs where coalesce(packet->>'decisionFingerprint',fingerprint)=$1 order by created_at desc,id desc limit 1",[decisionFingerprint])).rows[0];
   // An explicit refresh can retry a transient failure or a previous allowance block.
   if(prior&&!retryableResearchAttempt(prior,!!source))return {...prior,created:false};
   const fingerprint=prior?researchHash({decisionFingerprint,retryOf:prior.id}):decisionFingerprint;
   const retained=await c.query<{id:string}>('insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4) returning id::text',[packet!.cutoff,researchHash({fingerprint,packet}),PAIR_RESEARCH_VERSION,packet]);const id=retained.rows[0].id;
   await c.query("insert into daily_pair_research_runs(id,refresh_job_id,context_id,fingerprint,status,packet,prompts,model) values($1,$2,$3,$4,'running',$5,$6,$7)",[id,options.refreshJobId??null,packet!.contextId,fingerprint,packet,plan.prompts,pairConfig.model]);return {id,status:'running',created:true};
  });
  if(!run.created)return {...run,reused:unchanged.length};
  let status='failed',accepted=0;
  try{
   const key=process.env.OPENAI_API_KEY||(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]||'';
   const result=await runPairAgents({retainedAnalyst:source?{payload:source.analyst,invocation:source.invocations.analyst}:undefined,packet,config:pairConfig,key,prompts:plan.prompts,budget:rankingBudget(run.id,pairConfig),retain:async(role,payload,invocation)=>{
    if(!['analyst','verifier'].includes(role))throw Error('Invalid role.');await query(`update daily_pair_research_runs set ${role}=$2,invocations=invocations||jsonb_build_object($3::text,$4::jsonb),updated_at=clock_timestamp() where id=$1 and status='running'`,[run.id,payload,role,JSON.stringify({...invocation as Record<string,unknown>,outputTokenLimit:role==='verifier'?verifierConfig(pairConfig,packet!.pairs.length).maxOutputTokens:analystConfig(pairConfig,packet!.pairs.length).maxOutputTokens,reasoningEffort:pairConfig.reasoningEffort,promptHash:researchHash(plan.prompts[role as 'analyst'|'verifier'])})]);
   }});
   accepted=result.accepted.length;status=!accepted?'rejected':accepted===packet.pairs.length?'reviewed':'partial';
   await query("update daily_pair_research_runs set status=$2,reason=$3,accepted=$4,finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[run.id,status,status==='reviewed'?'':'review-withheld-some-pairs',JSON.stringify(result.accepted)]);
  }catch(e){const budget=e instanceof Error&&/budget/i.test(e.message);reason=budget?'daily-budget-reached':e instanceof Error&&/^Analyst evidence check failed/.test(e.message)?'analyst-evidence-rejected':e instanceof Error&&/Verifier evidence/.test(e.message)?'verifier-evidence-rejected':'analysis-unavailable';status=budget?'budget':'failed';await query("update daily_pair_research_runs set status=$2,reason=$3,finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[run.id,status,reason]);}
  runs.push({id:run.id,status,accepted});const ids=packet.pairs.map(p=>p.id);attempted.push(...ids);pending.splice(0,ids.length);
  if(['failed','budget'].includes(status)||source)break;
 }
 const withheld=pending.length?pending:blocked;
 if(withheld.length){
  const packet=subsetPairPacket(plan.packet,withheld),why=pending.length?(reason||'analysis-unavailable'):'price-inputs-not-ready',decisionFingerprint=packetFingerprint(packet,plan.prompts);
  await databaseTransaction(async c=>{
   await c.query("select pg_advisory_xact_lock(hashtextextended('daily-pair-research',0))");
   const exists=(await c.query("select id from daily_pair_research_runs where coalesce(packet->>'decisionFingerprint',fingerprint)=$1 limit 1",[decisionFingerprint])).rows.length;
   if(exists)return;
   const retained=await c.query<{id:string}>('insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4) returning id::text',[packet.cutoff,researchHash({decisionFingerprint,packet}),PAIR_RESEARCH_VERSION,packet]);
   await c.query("insert into daily_pair_research_runs(id,refresh_job_id,context_id,fingerprint,status,reason,packet,prompts,model,finished_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp())",[retained.rows[0].id,options.refreshJobId??null,packet.contextId,decisionFingerprint,why==='daily-budget-reached'?'budget':'failed',why,{...packet,decisionFingerprint},plan.prompts,pairConfig.model]);
  });
  reason ||= why;
 }
 const accepted=unchanged.length+runs.reduce((n,r)=>n+r.accepted,0),status=accepted===plan.packet.pairs.length?'reviewed':accepted?'partial':reason==='daily-budget-reached'?'budget':'failed';
 return {created:runs.length>0,id:runs.at(-1)?.id,status,reason,accepted,reused:unchanged.length,attempted:attempted.length,remaining:pending.length+blocked.length,blocked,runs};
}
