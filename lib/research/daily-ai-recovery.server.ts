import 'server-only';
import {query,withDatabaseConnection} from '../database';
import {assistantActualSql,reconcileDailyUsage} from './assistant-ledger.server';
import {loadDailyAi,finishDailyAi,saveDailyAiStage} from './daily-ai-store.server';
import {dailyOwnerAlive,savedOwner,type Owner} from './daily-ai-execution.server';
// Startup / explicit owner action / child-exit only. Never resends a model request.
export async function recoverInterruptedDailyAi(options:{id?:string;ownerAlive?:(owner:Owner)=>boolean}={}){
 const {rows}=await query<{id:string}>("select payload->'state'->>'id' id from fx_tracker_cache where key like 'daily-ai:request:%' and payload->'state'->>'status'='running' and ($1::text is null or payload->'state'->>'id'=$1)",[options.id??null]);const recovered:string[]=[];
 for(const {id}of rows)await withDatabaseConnection(async c=>{
  const {rows:[lock]}=await c.query("select pg_try_advisory_lock(hashtextextended('daily-ai-execution:'||$1,0)) held",[id]);if(!lock.held)return;
  try{const state=await loadDailyAi(id);if(!state||state.status!=='running')return;const owner=await savedOwner(id);
   if(owner?(options.ownerAlive??dailyOwnerAlive)(owner):!(await c.query("select 1 from fx_tracker_refresh_jobs where id=$1 and (status not in ('queued','running') or updated_at<clock_timestamp()-interval '10 minutes')",[id])).rowCount)return;
   const {rows:reservations}=await c.query(`select r.*,t.id terminal_id from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved' and r.run_id=$1`,[id]);
   for(const r of reservations){const progress=(await c.query("select packet->'payload' p from fundamental_assessment_runs where rubric_version='daily-ai-v1' and packet->>'kind'='invocation-progress' and packet->>'rootId'=$1 and packet#>>'{payload,contextId}'=$2 order by created_at,id",[id,r.invocation_id])).rows.map(x=>x.p);
    const sent=r.metadata.dispatchPolicy!=='persist-before-transport-v1'||progress.some(x=>x.stage==='dispatching');
    if(!r.terminal_id)await c.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,actual_microusd,metadata) values($1,$2,$3,$4,$5,$6) on conflict do nothing",[id,r.invocation_id,sent?'failed':'completed',r.reserved_microusd,sent?null:0,{feature:'daily-ai-v1',status:sent?'worker-interrupted-unknown':'worker-interrupted-before-send'}]);
    const response=progress.findLast(x=>x.stage==='response-received'&&x.raw);if(response)try{await reconcileDailyUsage(r.invocation_id,response.raw,'saved-provider-response-before-worker-interruption');}catch{/* Invalid/missing usage stays unknown. */}
   }
   const facts=(await c.query("select packet->'payload' p from fundamental_assessment_runs where rubric_version='daily-ai-v1' and packet->>'kind'='facts' and packet->>'rootId'=$1 order by created_at desc,id desc limit 1",[id])).rows[0]?.p;if(facts){state.snapshot??=facts.snapshot;state.previous??=facts.previous;}
   const {rows:[usage]}=await c.query(`select count(*) filter(where ${assistantActualSql()} is null)::int unknown,coalesce(sum(${assistantActualSql()}),0)::text cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved' and r.run_id=$1`,[id]);
   state.status='failed';state.error='daily-ai-interrupted';state.unknownCalls=usage.unknown;state.costMicrousd=Number(usage.cost);state.finishedAt=(await c.query('select clock_timestamp()::text now')).rows[0].now;await saveDailyAiStage(state,'interruption-detected',{owner:owner??null,mayHaveBeenSent:usage.unknown>0,retry:false});await finishDailyAi(state);
   await c.query("update fx_tracker_refresh_jobs set status='failed',phase='daily-full:worker-interrupted',finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status in ('queued','running')",[id]);recovered.push(id);
  }finally{await c.query("select pg_advisory_unlock(hashtextextended('daily-ai-execution:'||$1,0))",[id]);}
 });return recovered;
}
