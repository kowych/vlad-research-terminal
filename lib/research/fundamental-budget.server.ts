import {assistantActualSql,dailyContinuationSql} from './assistant-ledger.server';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {dailyBudgetPolicy,PAIR_BUDGET_FEATURE} from './fundamental-budget-policy';
import 'server-only';
import {query,databaseTransaction} from '@/lib/database';
import {budgetEnabled,type AIConfig,type Budget} from './fundamental-ai';
async function dailyPolicy(config:AIConfig,feature:string,now:string){let grant:unknown;try{grant=JSON.parse(await readFile('data/fundamental-daily-allowance.json','utf8'));}catch{/* Missing or invalid grant cannot raise the standing limit. */}if(process.env.RESEARCH_DAILY_MANUAL==='1')return {dailyUsd:Math.min(.25,config.dailyUsd),authorization:null};return dailyBudgetPolicy(config.dailyUsd,feature,now,grant);}
// Assistant shares the canonical aggregate UTC policy and settlement protocol.
// No assistant request/root/day dollar cap; no legacy feature allowance transfer.
export function assistantBudget(runId:string,rootId:string,config:AIConfig):Budget{return {
 async reserve(id,bound,metadata){
  if(!config.enabled||!Number.isSafeInteger(bound)||bound<=0)throw Error('shared-budget-disabled');
  await databaseTransaction(async client=>{
   await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ai-budget',0))");
   const {rows:[run]}=await client.query<{ok:boolean;feature:string;kind:string}>("select packet->>'kind' kind,rubric_version feature,rubric_version in ('ai-context-pilot-v1','daily-ai-v1') and packet->>'rootId'=$2 ok from fundamental_assessment_runs where id=$1",[runId,rootId]);
   if(!run?.ok)throw Error('invalid-assistant-budget-binding');
   const manualDaily=run.feature==='daily-ai-v1'&&['run','control'].includes(run.kind)&&(metadata as {model?:string})?.model==='gpt-6.1-sol';
   const {rows:[cost]}=await client.query<{daily:string;now:string;unknown:boolean}>(`select clock_timestamp()::text now,coalesce(sum(coalesce(${assistantActualSql()},r.reserved_microusd)) filter(where (r.created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date),0)::text daily,
    coalesce(bool_or(($1::boolean or r.metadata->>'feature' in ('ai-context-pilot-v1','daily-ai-v1')) and ${assistantActualSql()} is null and not ($1::boolean and ${dailyContinuationSql()})),false) unknown
    from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved'`,[manualDaily]);
   if(cost.unknown)throw Error('assistant-unknown-usage-needs-review');
   if(manualDaily){
    // Owner-authorized manual Daily: ledger/holds/dedupe, no application dollar cap.
    const prior=await client.query("select 1 from fundamental_ai_budget_events where run_id=$1 and phase='reserved' limit 1",[runId]);
    if(prior.rowCount)throw Error('daily-ai-already-reserved-no-retry');

   }
   const policy=await dailyPolicy(config,run.feature,cost.now);
   if(!manualDaily&&(!Number.isFinite(config.dailyUsd)||config.dailyUsd<=0||Number(cost.daily)+bound>Math.floor(policy.dailyUsd*1e6)))throw Error('shared-UTC-budget-exhausted');
   await client.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata) values($1,$2,'reserved',$3,$4)",[runId,id,bound,{...metadata as Record<string,unknown>,feature:run.feature,rootId,...(manualDaily?{budgetPolicy:'owner-manual-no-app-dollar-cap'}:{})}]);
  });
 },
 settle:rankingBudget(runId,config).settle
};}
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
     select r.run_id,r.created_at,coalesce(${assistantActualSql()},r.reserved_microusd) cost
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
export async function availableRankingBudget(config:AIConfig,allowance?:OneRunAllowance){
 if(allowance&&(!Number.isSafeInteger(allowance.maxMicrousd)||allowance.maxMicrousd<=0||allowance.maxMicrousd>1e6||Math.round(config.runUsd*1e6)!==allowance.maxMicrousd||Math.round(config.dailyUsd*1e6)!==allowance.maxMicrousd||!allowance.economies.length||new Set(allowance.economies).size!==allowance.economies.length))throw Error('Invalid one-run allowance.');
 const {rows:[r]}=await query<{cost:string;now:string}>(`select clock_timestamp()::text now,coalesce(sum(coalesce(${assistantActualSql()},r.reserved_microusd)),0)::text cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved' and (r.created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date`);
 const policy=allowance?{dailyUsd:config.dailyUsd}:await dailyPolicy(config,PAIR_BUDGET_FEATURE,r.now);
 return Math.max(0,Math.floor(policy.dailyUsd*1e6)-Number(r.cost));
}

// Hold the complete bounded scenario batch in the SAME shared UTC ledger before
// its first call. Unused slots are released; started calls with unknown usage
// retain their entire reservation. No secondary money limiter or retry queue.
export async function reserveRankingBatch(runId:string,config:AIConfig,slots:{economy:string;role:'analyst'|'verifier';maximumMicrousd:number}[]){
 const planned=slots.map(s=>({...s,id:randomUUID(),assigned:false,started:false,settled:false}));
 if(!budgetEnabled(config)||!planned.length||planned.length>6||new Set(planned.map(s=>s.economy+':'+s.role)).size!==planned.length||planned.some(s=>!Number.isSafeInteger(s.maximumMicrousd)||s.maximumMicrousd<=0))throw Error('Invalid bounded scenario reservation');
 const total=planned.reduce((n,s)=>n+s.maximumMicrousd,0),ceiling=Math.min(35000,Math.floor(config.runUsd*1e6));
 if(total>ceiling)throw Error('Scenario reservation needs $'+(total/1e6).toFixed(6)+'; approved job maximum $'+(ceiling/1e6).toFixed(6));
 let reservationDay='';
 const metadata=(s:typeof planned[number],extra:Record<string,unknown>={})=>({economy:s.economy,role:s.role,feature:'daily-scenario-v1',batchReservation:true,jobCeilingMicrousd:ceiling,...extra});
 await databaseTransaction(async client=>{
  await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ai-budget',0))");
  const {rows:[cost]}=await client.query<{daily:string;prior:string;now:string;utc_day:string}>(`with calls as(select r.run_id,r.created_at,coalesce(${assistantActualSql()},r.reserved_microusd) cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved') select clock_timestamp()::text now,(clock_timestamp() at time zone 'UTC')::date::text utc_day,coalesce(sum(cost) filter(where (created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date),0)::text daily,count(*) filter(where run_id=$1)::text prior from calls`,[runId]);
  const policy=await dailyPolicy(config,'daily-scenario-v1',cost.now);
  if(Number(cost.prior))throw Error('Scenario batch already reserved; no automatic retry');
  if(Number(cost.daily)+total>Math.floor(policy.dailyUsd*1e6))throw Error('Shared UTC budget insufficient: need '+total+' microusd; available '+Math.max(0,Math.floor(policy.dailyUsd*1e6)-Number(cost.daily)));
  for(const slot of planned)await client.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata,created_at) values($1,$2,'reserved',$3,$4,clock_timestamp())",[runId,slot.id,slot.maximumMicrousd,metadata(slot)]);
  reservationDay=cost.utc_day;
 });
 const ledger=rankingBudget(runId,config);
 let rollover:Promise<void>|undefined;
 async function ensureDay(){
  if(rollover)return rollover;
  rollover=(async()=>{
   const replacements:{slot:typeof planned[number];id:ReturnType<typeof randomUUID>}[]=[];
   await databaseTransaction(async client=>{
    await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ai-budget',0))");
    const {rows:[clock]}=await client.query<{now:string;utc_day:string}>("select clock_timestamp()::text now,(clock_timestamp() at time zone 'UTC')::date::text utc_day");
    if(clock.utc_day===reservationDay)return;
    const pending=planned.filter(s=>!s.started&&!s.settled),needed=pending.reduce((n,s)=>n+s.maximumMicrousd,0);
    const {rows:[cost]}=await client.query<{daily:string;run:string}>(`with calls as(select r.run_id,r.created_at,coalesce(${assistantActualSql()},r.reserved_microusd) cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved') select coalesce(sum(cost) filter(where (created_at at time zone 'UTC')::date=$2::date),0)::text daily,coalesce(sum(cost) filter(where run_id=$1),0)::text run from calls`,[runId,clock.utc_day]);
    if(Number(cost.run)>ceiling)throw Error('Scenario job ceiling exhausted; UTC rollover does not renew it');
    const policy=await dailyPolicy(config,'daily-scenario-v1',clock.now);
    if(Number(cost.daily)+needed>Math.floor(policy.dailyUsd*1e6))throw Error('Shared UTC budget insufficient after midnight; job ceiling unchanged');
    for(const slot of pending){
     const id=randomUUID();
     // Append-only transfer: old UNUSED hold closes at zero; the identical
     // remaining role is held on its actual UTC day. Paid/unknown calls never move.
     await client.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,actual_microusd,metadata) values($1,$2,'completed',$3,0,$4)",[runId,slot.id,slot.maximumMicrousd,{status:'unused-UTC-rollover',replacementInvocationId:id}]);
     await client.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata,created_at) values($1,$2,'reserved',$3,$4,clock_timestamp())",[runId,id,slot.maximumMicrousd,metadata(slot,{rolloverFrom:slot.id})]);
     replacements.push({slot,id});
    }
    reservationDay=clock.utc_day;
   });
   for(const {slot,id}of replacements)slot.id=id;
  })();
  try{await rollover;}finally{rollover=undefined;}
 }
 const budget:Budget={
  async invocationId(purpose){const p=purpose as {economy?:string;role?:string},slot=planned.find(s=>s.economy===p?.economy&&s.role===p?.role);if(!slot||slot.assigned||slot.started||slot.settled)throw Error('Scenario role already used or not reserved');slot.assigned=true;await ensureDay();return slot.id;},
  async reserve(id,bound,purpose){
   const p=purpose as {economy?:string;role?:string},slot=planned.find(s=>s.id===id);
   if(!slot||slot.started||slot.settled||slot.economy!==p?.economy||slot.role!==p?.role||!Number.isSafeInteger(bound)||bound<=0||bound>slot.maximumMicrousd)throw Error('Scenario request exceeds its reserved role');
   slot.started=true;
   try{await databaseTransaction(async client=>{
    await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ai-budget',0))");
    const {rows:[r]}=await client.query<{sameDay:boolean}>("select (created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date \"sameDay\" from fundamental_ai_budget_events r where invocation_id=$1 and phase='reserved' and not exists(select 1 from fundamental_ai_budget_events t where t.invocation_id=r.invocation_id and t.phase in ('completed','failed'))",[id]);
    if(!r?.sameDay)throw Error('UTC day changed while binding request; no call sent, no automatic retry');
    const {rows:[cost]}=await client.query<{daily:string;run:string;now:string}>(`with calls as(select r.run_id,r.created_at,coalesce(${assistantActualSql()},r.reserved_microusd) cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved') select clock_timestamp()::text now,coalesce(sum(cost) filter(where (created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date),0)::text daily,coalesce(sum(cost) filter(where run_id=$1),0)::text run from calls`,[runId]);
    if(Number(cost.run)>ceiling)throw Error('Scenario job ceiling exhausted');
    if(Number(cost.daily)>Math.floor((await dailyPolicy(config,'daily-scenario-v1',cost.now)).dailyUsd*1e6))throw Error('Shared UTC budget exhausted');
   });}
   catch(error){slot.started=false;throw error;}
  },
  async settle(id,_bound,actual,purpose){const slot=planned.find(s=>s.id===id);if(!slot?.started||slot.settled)throw Error('Invalid scenario slot settlement');await ledger.settle(id,slot.maximumMicrousd,actual,purpose);slot.settled=true;}
 };
 return {budget,total,async close(){for(const slot of planned)if(!slot.started&&!slot.settled){await ledger.settle(slot.id,slot.maximumMicrousd,0,{status:'unused-scenario-slot'});slot.settled=true;}}};
}
