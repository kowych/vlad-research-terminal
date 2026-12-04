import 'server-only';
import {execFileSync} from 'node:child_process';
import {query,withDatabaseConnection} from '../database';
import {assistantActualSql} from './assistant-ledger.server';
import type {DailyAiState} from './daily-ai';
export type Owner={pid:number;birth:string|null};
const birth=(pid:number)=>{try{return execFileSync('ps',['-p',String(pid),'-o','lstart='],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()||null;}catch{return null;}};
export function dailyWorkerOwner():Owner{return {pid:process.pid,birth:birth(process.pid)};}
export function dailyOwnerAlive(owner:Owner){if(!owner.birth){try{process.kill(owner.pid,0);return true;}catch(e){return (e as NodeJS.ErrnoException).code!=='ESRCH';}}return birth(owner.pid)===owner.birth;}
export async function savedOwner(id:string){return (await query<{owner:Owner}>("select packet->'payload' owner from fundamental_assessment_runs where rubric_version='daily-ai-v1' and packet->>'kind'='execution-owner' and packet->>'rootId'=$1 order by created_at desc,id desc limit 1",[id])).rows[0]?.owner;}
export async function withDailyAiLease<T>(id:string,work:(signal:AbortSignal)=>Promise<T>){return withDatabaseConnection(async c=>{
 const {rows:[r]}=await c.query("select pg_try_advisory_lock(hashtextextended('daily-ai-execution:'||$1,0)) held",[id]);if(!r.held)return null;
 const stop=new AbortController(),abort=()=>stop.abort(Error('daily-worker-interrupted'));const lost=()=>abort();c.on('error',lost);process.once('SIGTERM',abort);process.once('SIGINT',abort);
 try{return await work(stop.signal);}finally{process.removeListener('SIGTERM',abort);process.removeListener('SIGINT',abort);c.removeListener('error',lost);try{await c.query("select pg_advisory_unlock(hashtextextended('daily-ai-execution:'||$1,0))",[id]);}catch{/* Lost connection already released its lease. */}}
});}
export async function dailyInterruptionView<T extends Pick<DailyAiState,'id'|'status'>>(state:T){
 if(state.status!=='running')return state;const owner=await savedOwner(state.id);if(!owner||dailyOwnerAlive(owner))return state;
 const {rows:[r]}=await query<{unknown:number;cost:string}>(`select count(*) filter(where ${assistantActualSql()} is null)::int unknown,coalesce(sum(${assistantActualSql()}),0)::text cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved' and r.run_id=$1`,[state.id]);
 return {...state,status:'failed' as const,error:'daily-ai-interrupted',unknownCalls:r.unknown,costMicrousd:Number(r.cost)};
}
