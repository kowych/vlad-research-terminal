// Explicit local collection lifecycle. Provider requests belong to this worker, never GETs.
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';
import {moduleUrl} from './server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const args=process.argv.slice(2);
const job=args[1]==='--job-id'?args[2]:null;
if(!['--once'].includes(args[0])||(args.length!==1&&!(args.length===3&&args[0]==='--once'&&job&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(job))))throw Error('Usage: news-worker.mjs --once [--job-id UUID]');
const {Client}=createRequire(import.meta.url)('pg');
let stopped=false,child;
const managed=process.env.RESEARCH_DAILY_MANUAL==='1';
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopped=true;if(child?.pid){try{if(managed||process.platform==='win32')child.kill(signal);else process.kill(-child.pid,signal);}catch{/* Already exited. */}}});
async function cycle(){
 const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
 let heartbeat,started,deadline,forceStop;
 try{
  await db.connect();
  const update=async(status,error=null,result={})=>{if(job)await db.query("update news_refresh_state set status=$2,error_code=$3,result=$4,updated_at=clock_timestamp(),completed_at=case when $2 in ('completed','partial','failed') then clock_timestamp() else null end where singleton and job_id=$1",[job,status,error,JSON.stringify(result)]);};
  const locked=(await db.query("select pg_try_advisory_lock(hashtextextended('news-pipeline',0)) ok")).rows[0].ok;
  if(!locked){await update('partial','cycle-already-running');console.log(JSON.stringify({pipelineCompleted:false,reason:'news-pipeline-already-running'}));return;}
  started=(await db.query('select clock_timestamp()::text at')).rows[0].at;
  await update('running');
  if(job)heartbeat=setInterval(()=>{void db.query("update news_refresh_state set updated_at=clock_timestamp() where singleton and job_id=$1 and status='running'",[job]).catch(()=>{});},25000);
  const code=await new Promise(resolve=>{
 child=spawn(process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python'),['-B','ingestion/run_news_pipeline.py','--rss-only'],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:'inherit',detached:!managed&&process.platform!=='win32'});
 deadline=setTimeout(()=>{if(child?.pid){process.exitCode=1;try{if(managed||process.platform==='win32')child.kill('SIGTERM');else process.kill(-child.pid,'SIGTERM');}catch{}
  forceStop=setTimeout(()=>{if(child?.pid)try{if(managed||process.platform==='win32')child.kill('SIGKILL');else process.kill(-child.pid,'SIGKILL');}catch{}},5000);
 }},15*60_000);
 child.once('error',()=>{console.error('News runtime unavailable. Last saved data retained.');process.exitCode=1;resolve(1);});
 child.once('exit',code=>{if(code&&!stopped){console.error('News cycle failed. Check feed state; last publication retained.');process.exitCode=1;}child=undefined;resolve(code??1);});
});
  const {readNewsRefreshChecks}=await import(moduleUrl(new URL('../lib/news/feed-health.server.ts',import.meta.url)));
  const checks=await readNewsRefreshChecks(new Date(),db.query.bind(db));
  const counts=(await db.query(`select count(*) filter(where f.last_attempt_at>=$1)::int checked,
   count(*) filter(where f.last_attempt_at is null or f.last_attempt_at<$1)::int skipped
   from news_feeds f join sources s on s.id=f.source_id where f.active and s.active`,[started])).rows[0];
  counts.failed=checks.blocked.length;counts.warnings=checks.warnings;
  await update(code||stopped?'failed':counts.failed?'partial':'completed',stopped?'interrupted':code?'pipeline-failed':null,counts);
  console.log(JSON.stringify({pipelineCompleted:code===0&&!stopped,...counts,blocked:checks.blocked,warnings:checks.warnings}));
 }catch{console.error('News cycle unavailable. Check PostgreSQL; previous data retained.');console.log(JSON.stringify({pipelineCompleted:false,reason:'news-pipeline-unavailable'}));process.exitCode=1;}
 finally{clearTimeout(forceStop);clearTimeout(deadline);clearInterval(heartbeat);if(job&&process.exitCode)try{await db.query("update news_refresh_state set status='failed',error_code='pipeline-unavailable',completed_at=clock_timestamp(),updated_at=clock_timestamp() where singleton and job_id=$1 and status in ('queued','running')",[job]);}catch{}await db.end();}
}
await cycle();
