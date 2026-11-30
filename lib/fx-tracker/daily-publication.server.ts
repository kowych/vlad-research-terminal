import 'server-only';
import {query,databaseTransaction} from '../database';
import {publicDailySnapshot,type DailyUpdateState,type DailyAttempt} from './daily-publication';
import {readRetainedDailySnapshot} from './daily-retained.server';
import type {AssessedTrackerSnapshot} from '../market/context-contract';
import {savedScenarioStage} from './manual-refresh';

export const DAILY_DISPLAY_KEY='daily:manual:display';
export const DAILY_STATE_KEY='daily:manual:state';
export async function readDailyUpdateState():Promise<DailyUpdateState>{
 const {rows:[r]}=await query<{payload:DailyUpdateState}>('select payload from fx_tracker_cache where key=$1',[DAILY_STATE_KEY]);
 const state:DailyUpdateState=r?.payload??{lastSuccessfulAt:null,attempt:null};
 if(state.attempt?.stages.scenario?.status==='complete'){
  const {rows:[execution]}=await query<{executed:boolean}>("select exists(select 1 from fundamental_assessment_runs where packet->'binding'->>'jobId'=$1) executed",[state.attempt.jobId]);
  state.attempt.stages.scenario=savedScenarioStage(state.attempt.stages.scenario,execution.executed);
 }
 // Presentation metadata belongs to the saved display, not the newest attempt.
 // Its write time is inside the producing job, including snapshot preparation.
 const {rows:[display]}=await query<{observed_at:string;status:string|null}>(`select d.payload->>'observedAt' observed_at,
 case when s.payload#>>'{attempt,jobId}'=j.id::text then s.payload#>>'{attempt,status}' else j.status end status
 from fx_tracker_cache d left join fx_tracker_cache s on s.key=$2
 left join lateral (select id,status from fx_tracker_refresh_jobs where phase like 'daily-full:%'
 and created_at<=d.generated_at and (finished_at is null or finished_at>=d.generated_at)
 order by created_at desc,id desc limit 1) j on true where d.key=$1`,[DAILY_DISPLAY_KEY,DAILY_STATE_KEY]);
 if(display)state.display={observedAt:display.observed_at,status:display.status==='succeeded'?'complete':display.status&&['partial','failed'].includes(display.status)?'incomplete':null};
 const {rows:[job]}=await query<{id:string;phase:string;status:string;created_at:string;updated_at:string;finished_at:string|null}>('select id::text,phase,status,created_at::text,updated_at::text,finished_at::text from fx_tracker_refresh_jobs order by created_at desc,id desc limit 1');
 if(!job||(!job.phase.startsWith('daily-full:')&&job.id!==state.attempt?.jobId))return state;
 const expired=['queued','running'].includes(job.status)&&Date.now()-Date.parse(job.updated_at)>600000;
 if(job.id!==state.attempt?.jobId||expired||job.status==='failed'){
  const previous=job.id===state.attempt?.jobId?state.attempt:null;
  return {...state,attempt:{jobId:job.id,startedAt:previous?.startedAt??new Date(job.created_at).toISOString(),finishedAt:job.finished_at?new Date(job.finished_at).toISOString():null,status:expired||job.status==='failed'?'failed':'running',stages:{...previous?.stages,...(expired||job.status==='failed'?{publication:{status:'failed' as const,reason:expired?'Worker heartbeat expired; previous display retained':'Worker unavailable; previous display retained'}}:{})}}};
 }
 return state;
}
export async function saveDailyAttempt(attempt:DailyAttempt){
 await query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research','manual-refresh',jsonb_build_object('lastSuccessfulAt',null,'attempt',$2::jsonb))
 on conflict(key) do update set generated_at=excluded.generated_at,payload=jsonb_set(fx_tracker_cache.payload,'{attempt}',$2::jsonb)`,[DAILY_STATE_KEY,JSON.stringify(attempt)]);
}
export async function saveDailyDisplay(snapshot:AssessedTrackerSnapshot,attempt:DailyAttempt){
 const safe=publicDailySnapshot(snapshot);
 await databaseTransaction(async c=>{
  await c.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research','manual-refresh',$2) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload`,[DAILY_DISPLAY_KEY,JSON.stringify(safe)]);
  await c.query(`update fx_tracker_cache set generated_at=clock_timestamp(),payload=jsonb_set(jsonb_set(payload,'{attempt}',$2::jsonb),'{lastSuccessfulAt}',case when $3 then to_jsonb($4::text) else coalesce(payload->'lastSuccessfulAt','null'::jsonb) end) where key=$1`,[DAILY_STATE_KEY,JSON.stringify(attempt),attempt.status==='succeeded',attempt.finishedAt]);
 });
}
export async function readSavedDailySnapshot():Promise<AssessedTrackerSnapshot|null>{
 const {rows:[r]}=await query<{payload:AssessedTrackerSnapshot}>('select payload from fx_tracker_cache where key=$1',[DAILY_DISPLAY_KEY]);
 // Before the first manual run, reuse retained history; never manufacture a
 // successful-full-refresh time or start a producer from a page read.
 const saved=r?.payload??await readRetainedDailySnapshot();
 if(!saved)return null;
 const snapshot=publicDailySnapshot(saved);
 for(const research of Object.values(snapshot.pairResearch??{})){
  const until=(research as typeof research&{validUntil?:string}).validUntil;
  research.current=!!research.current&&!!until&&Number.isFinite(Date.parse(until))&&Date.now()<Date.parse(until);
 }
 const {rows:withdrawals}=await query<{run_id:string;pair_id:string}>('select run_id::text,pair_id from daily_pair_research_withdrawals where created_at<=clock_timestamp()');
 const withdrawn=Object.entries(snapshot.pairResearch??{}).filter(([id,r])=>withdrawals.some(w=>w.run_id===r.runId&&w.pair_id===id)).map(([id])=>id);
 if(withdrawn.length){
  const retained=await readRetainedDailySnapshot();
  for(const id of withdrawn){delete snapshot.pairResearch![id];if(retained?.pairResearch?.[id])snapshot.pairResearch![id]=publicDailySnapshot(retained).pairResearch![id];}
 }
 return snapshot;
}
