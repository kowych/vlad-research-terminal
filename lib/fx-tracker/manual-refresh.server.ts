import {calendarRefreshState,savedCalendarRefreshIssues} from '@/lib/calendar/refresh.server';
import 'server-only';
import {spawn} from 'node:child_process';
import {runDailyAiAfterRefresh} from '../research/daily-ai-service.server';
import path from 'node:path';
import {query} from '../database';
import {executeDailyRefresh,DAILY_STAGES} from './manual-refresh';
import {saveDailyAttempt} from './daily-publication.server';
import type {DailyAttempt,DailyStageName,DailyStageResult} from './daily-publication';
import {currentProviderWeek} from '../calendar/schedule';
import {readNewsRefreshChecks} from '../news/feed-health.server';
import {collectDailySma,updateDailySma} from './daily-sma.server';
import {smaInputKeys,smaFetchInputs,type SmaInputResult} from './daily-sma-inputs';
import {checkDailySmaRuntime,DailySmaRuntimeError} from '../../scripts/check-daily-sma-runtime.mjs';
import {classifyMacroFailures,classifySmaBoard} from './refresh-known-limits';

type CommandResult={code:number;result:Record<string,unknown>};
async function command(executable:string,args:string[],timeoutMs=15*60_000):Promise<CommandResult>{
 return new Promise(resolve=>{
  const child=spawn(executable,args,{cwd:process.cwd(),env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',RESEARCH_TD_RUN_LIMIT:'41',RESEARCH_DAILY_MANUAL:'1'},detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});
  let output='',done=false,timedOut=false,forceStop:ReturnType<typeof setTimeout>|undefined;
  const finish=(code:number)=>{if(done)return;done=true;clearTimeout(deadline);clearTimeout(forceStop);let result:Record<string,unknown>={};for(const line of output.split('\n').reverse()){try{const v=JSON.parse(line);if(v&&typeof v==='object'){result=v;break;}}catch{/* Progress is not JSON. */}}resolve({code:timedOut?1:code,result});};
  const stop=(signal:NodeJS.Signals)=>{try{if(process.platform==='win32')child.kill(signal);else if(child.pid)process.kill(-child.pid,signal);}catch{/* Already exited. */}};
  child.stdout.on('data',bytes=>{output=(output+String(bytes)).slice(-250000);});
  // Never put raw provider stderr/URLs/keys into persisted public status.
  child.stderr.resume();child.once('error',()=>finish(1));child.once('close',code=>finish(code??1));
  const deadline=setTimeout(()=>{timedOut=true;stop('SIGTERM');forceStop=setTimeout(()=>{stop('SIGKILL');finish(1);},5000);},timeoutMs);
 });
}
const python=()=>process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python');
const py=(source:string)=>command(python(),['-B','-c',"import sys;sys.path.insert(0,'ingestion');"+source]);
const complete:DailyStageResult={status:'complete'};
export async function runManualDailyRefresh(jobId:string,language:'ru'|'en'='ru'){
 const {rows}=await query("update fx_tracker_refresh_jobs set status='running',phase='daily-full:starting',total=$2,updated_at=clock_timestamp() where id=$1 and status='queued' returning id",[jobId,DAILY_STAGES.length]);
 if(!rows.length)return;
 const attempt:DailyAttempt={jobId,startedAt:new Date().toISOString(),finishedAt:null,status:'running',stages:{}};
 const save=async(a:DailyAttempt)=>{await saveDailyAttempt(a);const finished=Object.keys(a.stages).length;await query("update fx_tracker_refresh_jobs set phase=$2,completed=$3,total=$4,updated_at=clock_timestamp() where id=$1 and status='running'",[jobId,'daily-full:'+(DAILY_STAGES[finished]??'finishing'),finished,DAILY_STAGES.length]);};
 const heartbeat=setInterval(()=>{void query("update fx_tracker_refresh_jobs set updated_at=clock_timestamp() where id=$1 and status='running'",[jobId]).catch(()=>{});},25000);
 let requested=smaInputKeys(),inputResults:SmaInputResult[]=[];

 try{
  const runtimeCheck=await checkDailySmaRuntime();
  await command(python(),['-B','ingestion/provider_quota.py','claim-manual','--job-id',jobId],10000);
  await executeDailyRefresh(attempt,async(name:DailyStageName):Promise<DailyStageResult>=>{
   if(name==='prices'){
    requested=smaFetchInputs(await collectDailySma(new Date().toISOString()));
    const configuredInputs=smaInputKeys().length,reused=configuredInputs-requested.length;
    if(!requested.length)return {status:'complete',reason:`SMA inputs: 0 requested; 0 received; ${reused} reused; 0 failed; no price requests`};
    const r=await command(python(),['-B','ingestion/daily_sma.py','--job-id',jobId,'--inputs',JSON.stringify(requested)]);
    inputResults=Array.isArray(r.result.inputs)?r.result.inputs.filter((v):v is SmaInputResult=>!!v&&typeof v==='object'&&requested.includes(v.instrumentId+':'+v.timeframe)&&['received','failed'].includes(v.status)):[];
    const missing=requested.filter(key=>!inputResults.some(v=>v.instrumentId+':'+v.timeframe===key&&v.status==='received'));
    const received=requested.length-missing.length,reason=`SMA inputs: ${requested.length} requested; ${received} received; ${reused} reused; ${missing.length} failed`;
    return {status:!r.code&&!missing.length?'complete':'partial',reason:reason+(missing.length?'; '+missing.join(', '):'')};
   }
   if(name==='news'){
    const r=await command(process.execPath,['scripts/news-worker.mjs','--once']);
    const checks=await readNewsRefreshChecks();
    const pipelineCompleted=!r.code&&r.result.pipelineCompleted===true;
    return pipelineCompleted&&!checks.blocked.length?{status:'complete',pipelineCompleted,warnings:checks.warnings}:{status:'partial',pipelineCompleted,warnings:checks.warnings,reason:'Shared news feed checks incomplete: '+[...checks.blocked,...(!pipelineCompleted?[String(r.result.reason??'acquisition, classification or publication did not complete')]:[])].join('; ')};
   }
   if(name==='policy'){
    const r=await py("import os,json;from currency_policy_news import refresh;print(json.dumps(refresh(os.environ['DATABASE_URL'])))");
    // This collector writes raw revisions after the shared news publication.
    // Admit its new material through the same local classifier/threader before
    // later packets read that publication, even when another feed has failed.
    const classified=await command(python(),['-B','ingestion/classify_news.py']);
    const threaded=classified.code?null:await command(python(),['-B','ingestion/thread_news_events.py']);
    const published=threaded&&!threaded.code?await command(process.execPath,['scripts/news-publish.mjs']):null;
    return !r.code&&!r.result.failed&&published?.code===0?complete:{status:'partial',reason:'Official currency policy feeds or publication incomplete'};
   }
   if(name==='calendar'){
    const r=await command(python(),['-B','ingestion/ff_calendar_refresh.py','--once','--full-weeks']);
    if(!r.code&&r.result.status==='cooldown-or-busy'){
     const health=await calendarRefreshState(),issues=await savedCalendarRefreshIssues();
     return !issues.length&&health.cooling&&health.status==='succeeded'?{status:'complete',warnings:['Saved current/next calendar weeks reused; source check '+health.lastSuccessfulCheckAt]}:{status:'partial',reason:issues.join('; ')||'Calendar worker busy; current check not complete'};
    }
    const current=currentProviderWeek(new Date()),next=new Date(Date.parse(current+'T12:00:00Z')+7*86400000).toISOString().slice(0,10);
    const weeks=[r.result.weekStart,(r.result.nextWeek as {weekStart?:string}|undefined)?.weekStart];
    return !r.code&&!r.result.error&&!r.result.resultsError&&!r.result.nextWeekError&&weeks.includes(current)&&weeks.includes(next)?complete:{status:'partial',reason:String(r.result.nextWeekError??r.result.resultsError??r.result.error??'Calendar cooldown or current/next week coverage incomplete')};
   }
   if(name==='macro'){
    // Existing collectors, restricted to the economies used by Daily facts.
    const stageStart=new Date().toISOString(),failures:{country:string;count:number}[]=[];
    for(const country of ['US','GB','NZ','JP','AU','CA','CH','PL']){
     const r=await command(process.execPath,['scripts/macro-worker.mjs','--country',country]);if(r.code||r.result.failed)failures.push({country,count:typeof r.result.failed==='number'?r.result.failed:0});
    }
    const euro=await command(process.execPath,['scripts/macro-worker.mjs','--economy','euro-area']);if(euro.code||euro.result.failed)failures.push({country:'EUR',count:typeof euro.result.failed==='number'?euro.result.failed:0});
    if(!failures.length)return complete;
    // Name the failing datasets of this run; documented limits and scheduled releases become warnings, anything else stays partial.
    const {rows:datasets}=await query<{dataset_key:string;error_code:string|null}>("select dataset_key,error_code from macro_dataset_refresh_state where status='failed' and attempted_at>=$1::timestamptz order by dataset_key",[stageStart]);
    const {fresh,warnings}=classifyMacroFailures(datasets.map(d=>({dataset:d.dataset_key,error:d.error_code})));
    const unexplained=datasets.length?[]:failures.map(f=>f.country+' (collector failed)');
    return fresh.length||unexplained.length?{status:'partial',reason:'Independent Macro context incomplete: '+[...fresh,...unexplained].join('; '),warnings}:{status:'complete',warnings};
   }
   if(name==='monetary'||name==='scenario'||name==='pairs')return {status:'skipped',reason:'Daily SMA20: archived AI analysis is not executed'};
   if(name==='sma'){
    const board=await updateDailySma(jobId,inputResults,requested),counts={updated:0,partial:0,retained:0,unconfigured:0};
    for(const s of Object.values(board))counts[s.attempt.dataStatus??'retained']++;
    // Inputs the owner deferred (e.g. XAU D1) are a known limit, not a failure of this run.
    const {deferred,problems}=classifySmaBoard(board,runtimeCheck.coverage.deferredInputs);
    return {status:problems.length?'partial':'complete',reason:`SMA20: ${counts.updated} updated; ${counts.partial} partially updated; ${counts.retained} unsuccessful attempts, prior results retained where available; ${counts.unconfigured} sources not configured; ${Object.keys(board).length} instruments total`,...(deferred.length?{warnings:deferred.map(k=>k+' deferred by owner')}:{})};
   }
   return {status:'skipped',reason:'Public snapshot preparation is a separate explicit publication action'};
  },save);
  await query("update fx_tracker_refresh_jobs set phase='daily-full:ai',updated_at=clock_timestamp() where id=$1 and status='running'",[jobId]);
  try{await runDailyAiAfterRefresh(jobId,language);}catch{/* AI failure never rolls back the independently saved data attempt; no retry. */}
  await query("update fx_tracker_refresh_jobs set status=$2,phase=$3,completed=$4,finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[jobId,attempt.status,'daily-full:'+attempt.status,DAILY_STAGES.length]);
 }catch(error){
  if(error instanceof DailySmaRuntimeError)attempt.stages.prices={status:'failed',reason:error.message};
  attempt.status='failed';attempt.finishedAt=new Date().toISOString();attempt.stages.publication={status:'skipped',reason:'Refresh worker failed; public preparation was not requested'};
  await saveDailyAttempt(attempt);
  await query("update fx_tracker_refresh_jobs set status='failed',phase='daily-full:failed',finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[jobId]);
 }finally{
  clearInterval(heartbeat);
  await command(python(),['-B','ingestion/provider_quota.py','close-manual','--job-id',jobId],10000);
 }
}
