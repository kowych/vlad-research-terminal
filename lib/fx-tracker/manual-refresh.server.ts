import 'server-only';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {query} from '../database';
import {resolveTrackerContext} from '../market/context.server';
import {readPairResearch} from '../research/pair-research-store.server';
import {readMonetaryBoard} from '../research/monetary-support.server';
import {researchPlan,runDailyPairResearch} from '../research/pair-research.server';
import {executeDailyRefresh,DAILY_STAGES,pairRefreshInputs} from './manual-refresh';
import {saveDailyAttempt,saveDailyDisplay} from './daily-publication.server';
import type {DailyAttempt,DailyStageName,DailyStageResult} from './daily-publication';
import {currentProviderWeek} from '../calendar/schedule';

type CommandResult={code:number;result:Record<string,unknown>};
async function command(executable:string,args:string[]):Promise<CommandResult>{
 return new Promise(resolve=>{
  const child=spawn(executable,args,{cwd:process.cwd(),env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',RESEARCH_TD_RUN_LIMIT:'41',RESEARCH_DAILY_MANUAL:'1'},stdio:['ignore','pipe','pipe']});
  let output='',done=false;
  const finish=(code:number)=>{if(done)return;done=true;clearTimeout(deadline);let result:Record<string,unknown>={};for(const line of output.split('\n').reverse()){try{const v=JSON.parse(line);if(v&&typeof v==='object'){result=v;break;}}catch{/* Progress is not JSON. */}}resolve({code,result});};
  child.stdout.on('data',bytes=>{output=(output+String(bytes)).slice(-250000);});
  // Never put raw provider stderr/URLs/keys into persisted public status.
  child.stderr.resume();child.once('error',()=>finish(1));child.once('exit',code=>finish(code??1));
  const deadline=setTimeout(()=>{child.kill('SIGKILL');finish(1);},15*60_000);
 });
}
const python=()=>process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python');
const py=(source:string)=>command(python(),['-B','-c',"import sys;sys.path.insert(0,'ingestion');"+source]);
const complete:DailyStageResult={status:'complete'};
export async function runManualDailyRefresh(jobId:string){
 const {rows}=await query("update fx_tracker_refresh_jobs set status='running',phase='daily-full:starting',total=$2,updated_at=clock_timestamp() where id=$1 and status='queued' returning id",[jobId,DAILY_STAGES.length]);
 if(!rows.length)return;
 const attempt:DailyAttempt={jobId,startedAt:new Date().toISOString(),finishedAt:null,status:'running',stages:{}};
 const save=async(a:DailyAttempt)=>{await saveDailyAttempt(a);const finished=Object.keys(a.stages).length;await query("update fx_tracker_refresh_jobs set phase=$2,completed=$3,total=$4,updated_at=clock_timestamp() where id=$1 and status='running'",[jobId,'daily-full:'+(DAILY_STAGES[finished]??'finishing'),finished,DAILY_STAGES.length]);};
 const heartbeat=setInterval(()=>{void query("update fx_tracker_refresh_jobs set updated_at=clock_timestamp() where id=$1 and status='running'",[jobId]).catch(()=>{});},25000);
 let display:Awaited<ReturnType<typeof resolveTrackerContext>>|undefined,priceFailures:string[]=[];
 try{
  await executeDailyRefresh(attempt,async(name:DailyStageName):Promise<DailyStageResult>=>{
   if(name==='prices'){
    const r=await command(python(),['-B','ingestion/fx_tracker_refresh.py','--job-id',jobId,'--daily-data','--managed']);
    priceFailures=Array.isArray(r.result.failed)?r.result.failed.map(String):r.code?['All price inputs']:[];
    const checked=await resolveTrackerContext();
    priceFailures.push(...checked.snapshot.markets.filter(m=>!m.quality.eligible).map(m=>m.instrument+' D1'));
    priceFailures.push(...(checked.snapshot.priceLocation?.rows??[]).filter(row=>!['current','partial'].includes(row.state)||checked.snapshot.priceLocation?.structures?.[row.instrumentId]?.status!=='current').map(row=>row.symbol+' closed D1/H4'));
    priceFailures=[...new Set(priceFailures)];
    return !r.code&&r.result.status==='succeeded'&&!priceFailures.length?complete:{status:'partial',reason:'Candles unavailable or TD limit blocked: '+priceFailures.join(', ')};
   }
   if(name==='news'){
    const r=await command(process.execPath,['scripts/news-worker.mjs','--once']);
    const {rows:[health]}=await query<{failed:number}>("select count(*)::int failed from news_feeds f join sources s on s.id=f.source_id where f.active and s.active and f.last_error is not null");
    return !r.code&&!health.failed?complete:{status:'partial',reason:'Shared news feed checks incomplete'};
   }
   if(name==='policy'){
    const r=await py("import os,json;from currency_policy_news import refresh;print(json.dumps(refresh(os.environ['DATABASE_URL'])))");
    return !r.code&&!r.result.failed?complete:{status:'partial',reason:'Official currency policy feeds incomplete'};
   }
   if(name==='calendar'){
    const r=await command(python(),['-B','ingestion/ff_calendar_refresh.py','--once','--full-weeks']);
    const current=currentProviderWeek(new Date()),next=new Date(Date.parse(current+'T12:00:00Z')+7*86400000).toISOString().slice(0,10);
    const weeks=[r.result.weekStart,(r.result.nextWeek as {weekStart?:string}|undefined)?.weekStart];
    return !r.code&&!r.result.error&&!r.result.resultsError&&!r.result.nextWeekError&&weeks.includes(current)&&weeks.includes(next)?complete:{status:'partial',reason:String(r.result.nextWeekError??r.result.resultsError??r.result.error??'Calendar cooldown or current/next week coverage incomplete')};
   }
   if(name==='macro'){
    // Existing collectors, restricted to the economies used by Daily facts.
    const failures:string[]=[];
    for(const country of ['US','GB','NZ','JP','AU','CA','CH','PL']){
     const r=await command(process.execPath,['scripts/macro-worker.mjs','--country',country]);if(r.code||r.result.failed)failures.push(country);
    }
    const euro=await command(process.execPath,['scripts/macro-worker.mjs','--economy','euro-area']);if(euro.code||euro.result.failed)failures.push('EUR');
    const board=await readMonetaryBoard();
    return !failures.length&&!board.issues.length?complete:{status:'partial',reason:[...failures.map(c=>c+' macro check incomplete'),...board.issues].join('; ')};
   }
   if(name==='monetary'){
    const before=await readMonetaryBoard();if(before.issues.length)return {status:'blocked',reason:before.issues.join('; ')};
    const r=await command(process.execPath,['scripts/monetary-support.mjs','--run']);
    const after=await readMonetaryBoard();
    if(after.review?.status==='current')return complete;
    if(r.result.reviewAccepted===false&&(r.result.review as {decision?:string}|undefined)?.decision==='reject')return {status:'rejected',reason:'Monetary verifier withheld publication'};
    return {status:'partial',reason:'Monetary review incomplete: budget, source or model gate'};
   }
   if(name==='pairs'){
    const board=await readMonetaryBoard(),plan=await researchPlan();
    const {blocked,ready,reason}=pairRefreshInputs(plan.packet.pairs,attempt,board.review?.status==='current',priceFailures);
    if(reason)return {status:'blocked',blockedPairs:blocked,reason};
    if(!ready.length)return {status:'blocked',blockedPairs:blocked,reason:'Fresh native price/closed-bar inputs unavailable'};
    // The existing immutable input/contract guards, independent verifier and
    // shared budget ledger remain authoritative. No forced review retry.
    const result=await runDailyPairResearch({only:ready});
    const ids=result.runs?.map(r=>r.id)??(result.id?[result.id]:[]);
    const {rows:assessed}=await query<{status:string;requested:{id:string}[];decisions:{id:string}[]|null}>("select status,packet->'pairs' requested,verifier->'pairs' decisions from daily_pair_research_runs where id=any($1::uuid[])",[ids]);
    const evaluated=assessed.length>0&&assessed.every(r=>['reviewed','partial','rejected'].includes(r.status)&&r.requested.every(p=>r.decisions?.some(d=>d.id===p.id)))&&!result.remaining&&assessed.reduce((n,r)=>n+r.requested.length,0)+(result.reused??0)>=ready.length;
    if(!blocked.length&&(result.status==='reviewed'||evaluated))return {status:result.status==='reviewed'?'complete':'rejected',reason:result.status==='reviewed'?undefined:'Verifier withheld one or more directions'};
    return {status:'partial',blockedPairs:blocked,reason:result.reason||'Some pairs were not assessed within the inputs/budget'};
   }
   display=await resolveTrackerContext();
   return complete;
  },save);
  if(!display)throw Error('Publication unavailable');
  const pairResearch=await readPairResearch(display.version.id,undefined,new Date().toISOString());
  await saveDailyDisplay({...display.snapshot,pairResearch},attempt);
  await query("update fx_tracker_refresh_jobs set status=$2,phase=$3,completed=$4,finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[jobId,attempt.status,'daily-full:'+attempt.status,DAILY_STAGES.length]);
 }catch{
  attempt.status='failed';attempt.finishedAt=new Date().toISOString();attempt.stages.publication={status:'failed',reason:'Saved publication unavailable; previous display retained'};
  await saveDailyAttempt(attempt);
  await query("update fx_tracker_refresh_jobs set status='failed',phase='daily-full:failed',finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[jobId]);
 }finally{clearInterval(heartbeat);}
}
