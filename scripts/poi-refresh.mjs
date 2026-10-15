// Explicit local acquisition; no installed scheduler.
import './macro-worker-env.mjs';
import {spawn} from 'node:child_process';
import path from 'node:path';
import pg from 'pg';
if(process.argv.slice(2).some(v=>v!=='--pilot'))throw Error('Usage: npm run poi:refresh [-- --pilot]');
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});let id;
try{const r=await db.query("insert into fx_tracker_refresh_jobs(status) values('queued') on conflict(singleton) where status in ('queued','running') do nothing returning id::text");id=r.rows[0]?.id;}finally{await db.end();}
if(!id){console.log('Another Daily refresh is running.');process.exitCode=1;}else{
 console.log('POI job '+id);
 const c=spawn(process.execPath,[path.resolve('scripts/daily-worker.mjs'),id,process.argv.includes('--pilot')?'--poi-pilot':'--poi-only'],{env:process.env,stdio:'inherit'});
 c.once('exit',code=>{process.exitCode=code??1;});
}
