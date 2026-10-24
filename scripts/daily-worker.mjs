// One queued Daily job: prices, optional H4+ screening, then due country series.
import {spawn} from 'node:child_process';
import path from 'node:path';
import pg from 'pg';
import './macro-worker-env.mjs';
const args=process.argv.slice(2);
if(!/^[-\da-f]{36}$/i.test(args[0]??'')||args.length>2||(args[1]&&!['--prices-only','--h1-only','--poi-only','--poi-pilot','--all-data','--daily-data','--td-acceptance'].includes(args[1])))throw Error('Invalid Daily job arguments.');
const child=spawn(process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python'),
 ['-B','ingestion/fx_tracker_refresh.py','--job-id',...args],
 {cwd:process.cwd(),env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
async function failed(phase='Daily runtime unavailable'){
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
 try{await db.query("update fx_tracker_refresh_jobs set status='failed',phase=$2,finished_at=now(),updated_at=now() where id=$1 and status in ('queued','running')",[args[0],phase]);}
 catch{/* A later reader reconciles an unavailable database or abandoned job. */}
 finally{await db.end();}
}
child.once('error',async()=>{process.exitCode=1;await failed();});
child.once('exit',async(code,signal)=>{
 process.exitCode=code??1;
 // Bounded Python owns its job lifecycle; a losing duplicate must not fail the lock owner.
 if(code!==0&&args[1]!=='--td-acceptance')await failed(signal?'Daily refresh interrupted':'Daily runtime unavailable');
 // Only the explicit full refresh starts paid research; recovery/H4 polling never do.
 if(code===0&&args[1]==='--all-data'){
  const research=spawn(process.execPath,['scripts/daily-pair-research.mjs','--job',args[0]],{cwd:process.cwd(),env:{...process.env},stdio:'inherit'});
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>research.kill(signal));
  await new Promise(resolve=>{research.once('error',resolve);research.once('exit',resolve);});
 }
 process.exitCode=code??1;
});
