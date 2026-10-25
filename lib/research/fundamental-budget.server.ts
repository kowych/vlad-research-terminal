import {readFile} from 'node:fs/promises';
import {dailyBudgetPolicy,PAIR_BUDGET_FEATURE} from './fundamental-budget-policy';
import 'server-only';
import {query,databaseTransaction} from '@/lib/database';
import {budgetEnabled,type AIConfig,type Budget} from './fundamental-ai';
async function dailyPolicy(config:AIConfig,feature:string,now:string){let grant:unknown;try{grant=JSON.parse(await readFile('data/fundamental-daily-allowance.json','utf8'));}catch{/* Missing or invalid grant cannot raise the standing limit. */}if(process.env.RESEARCH_DAILY_MANUAL==='1')return {dailyUsd:Math.min(.25,config.dailyUsd),authorization:null};return dailyBudgetPolicy(config.dailyUsd,feature,now,grant);}
type OneRunAllowance={maxMicrousd:number;economies:string[]};
export function rankingBudget(runId:string,config:AIConfig,allowance?:OneRunAllowance):Budget{return {
 async reserve(id,bound,metadata){
  if(!budgetEnabled(config))throw Error('AI disabled: zero budget or expired pricing.');
  if(!Number.isSafeInteger(bound)||bound<=0)throw Error('Invalid cost reservation.');
  if(allowance&&(!Number.isSafeInteger(allowance.maxMicrousd)||allowance.maxMicrousd<=0||allowance.maxMicrousd>1e6||Math.round(config.runUsd*1e6)!==allowance.maxMicrousd||Math.round(config.dailyUsd*1e6)!==allowance.maxMicrousd||!allowance.economies.length||new Set(allowance.economies).size!==allowance.economies.length))throw Error('Invalid one-run allowance.');
  await databaseTransaction(async client=>{
   await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ai-budget',0))");
   if(!allowance){
    const {rows:[priorGrant]}=await client.query<{exists:boolean}>("select exists(select 1 from fundamental_ai_budget_events where run_id=$1 and phase='reserved' and metadata->'authorization'->>'kind'='one-run')",[runId]);
    if(priorGrant.exists)throw Error('Retained one-run allowance is required for this run.');
   }
   let retainedMetadata=metadata;
   if(allowance){
    const purpose=metadata as {economy?:string;role?:string}|null;
    if(!purpose?.economy||!allowance.economies.includes(purpose.economy)||!['analyst','verifier'].includes(purpose.role??''))throw Error('Invalid one-run purpose.');
    const authorization={kind:'one-run',runId,maxMicrousd:allowance.maxMicrousd,economies:allowance.economies};
    const {rows:[saved]}=await client.query<{universe:string[]}>("select packet->'universe' universe from fundamental_assessment_runs where id=$1",[runId]);
    if(!saved||JSON.stringify(saved.universe)!==JSON.stringify(allowance.economies))throw Error('One-run universe does not match retained evidence.');
    const {rows:prior}=await client.query<{metadata:{economy?:string;role?:string};sameAuthorization:boolean}>("select metadata,coalesce(metadata->'authorization'=$2::jsonb,false) \"sameAuthorization\" from fundamental_ai_budget_events where run_id=$1 and phase='reserved'",[runId,JSON.stringify(authorization)]);
    // Stable allowance and one attempt per role/economy, including failures and unknown usage.
    if(prior.some(p=>!p.sameAuthorization))throw Error('One-run allowance cannot change or replace prior authorization.');
    if(prior.some(p=>p.metadata.economy===purpose.economy&&p.metadata.role===purpose.role))throw Error('One-run attempt already reserved.');
    if(prior.length>=allowance.economies.length*2)throw Error('One-run call limit reached.');
    retainedMetadata={...purpose,authorization};
   }
   const {rows:[cost]}=await client.query<{daily:string;run:string;now:string}>(`with calls as (
     select r.run_id,r.created_at,coalesce(t.actual_microusd,r.reserved_microusd) cost
     from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed')
     where r.phase='reserved')
     select clock_timestamp()::text now,coalesce(sum(cost) filter(where (created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date),0)::text daily,
       coalesce(sum(cost) filter(where run_id=$1),0)::text run from calls`,[runId]);
   const policy=allowance?{dailyUsd:config.dailyUsd,authorization:null}:await dailyPolicy(config,(metadata as {feature?:string}|null)?.feature??'',cost.now);
   if(Number(cost.daily)+bound>Math.floor(policy.dailyUsd*1e6)||Number(cost.run)+bound>Math.floor(config.runUsd*1e6))throw Error('AI budget exhausted.');
   if(policy.authorization)retainedMetadata={...retainedMetadata as Record<string,unknown>,dailyAuthorization:policy.authorization};
   await client.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata) values($1,$2,'reserved',$3,$4)",[runId,id,bound,retainedMetadata]);
  });
 },
 async settle(id,bound,actual,metadata){await databaseTransaction(async client=>{
  await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ai-budget',0))");
  const {rows:[r]}=await client.query<{reserved:string}>("select reserved_microusd::text reserved from fundamental_ai_budget_events where run_id=$1 and invocation_id=$2 and phase='reserved'",[runId,id]);
  if(!r||Number(r.reserved)!==bound||actual!==null&&(!Number.isSafeInteger(actual)||actual<0))throw Error('Invalid budget settlement.');
  await client.query('insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,actual_microusd,metadata) values($1,$2,$3,$4,$5,$6) on conflict do nothing',[runId,id,actual===null?'failed':'completed',bound,actual,metadata]);
 });}
};}

// Read-only preflight; reserve still owns the atomic authoritative check.
export async function availableRankingBudget(config:AIConfig){
 const {rows:[r]}=await query<{cost:string;now:string}>(`select clock_timestamp()::text now,coalesce(sum(coalesce(t.actual_microusd,r.reserved_microusd)),0)::text cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved' and (r.created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date`);
 const policy=await dailyPolicy(config,PAIR_BUDGET_FEATURE,r.now);
 return Math.max(0,Math.floor(policy.dailyUsd*1e6)-Number(r.cost));
}
