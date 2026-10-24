// Explicit analysis of retained prices. Never collects sources or raises the cap.
import pg from 'pg';
import './macro-worker-env.mjs';
import {moduleUrl} from './server-module-loader.mjs';
const [id,...extra]=process.argv.slice(2);
if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id??'')||extra.length)throw Error('Invalid analysis job');
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 const started=await db.query("update fx_tracker_refresh_jobs set status='running',phase='analysis',updated_at=clock_timestamp() where id=$1 and status='queued' returning id",[id]);
 if(started.rows.length){
  const {runDailyPairResearch}=await import(moduleUrl(new URL('../lib/research/pair-research.server.ts',import.meta.url)));
  const result=await runDailyPairResearch();
  const status=result.status==='reviewed'?'succeeded':result.status==='partial'?'partial':'failed';
  await db.query("update fx_tracker_refresh_jobs set status=$2,phase=$3,finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status='running'",[id,status,'analysis:'+result.status]);
 }
}catch{
 await db.query("update fx_tracker_refresh_jobs set status='failed',phase='analysis:failed',finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status in ('queued','running')",[id]);process.exitCode=1;
}finally{await db.end();await globalThis.macroPool?.end();}
