// Explicit operator-reviewed evidence import, no provider acquisition.
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const args=process.argv.slice(2);if(!args[0]?.endsWith('.json')||!(args.length===1||args.length===3&&args[1]==='--cases'&&args[2].endsWith('.json')))throw Error('Usage: npm run news:review -- review.json [--cases cases.json]');
const {Client}=require('pg');const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
let child,stopped=false;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopped=true;if(child?.pid)try{if(process.platform==='win32')child.kill(signal);else process.kill(-child.pid,signal);}catch{/* Process already ended. */}});
async function python(file,arguments_=[]){
 if(stopped)throw Error('Review cycle interrupted');
 await new Promise((resolve,reject)=>{child=spawn(process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python'),['-B','ingestion/'+file,...arguments_],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:'inherit',detached:process.platform!=='win32'});child.once('error',reject);child.once('exit',c=>{child=undefined;if(c===0)resolve();else reject(Error('Review stage failed'));});});
}
try{
 await db.connect();if(!(await db.query("select pg_try_advisory_lock(hashtextextended('news-pipeline',0)) ok")).rows[0].ok)throw Error('News pipeline already running');
 await python('news_review.py',[path.resolve(args[0])]);await python('classify_news.py');await python('thread_news_events.py');
 if(args[2])await python('news_cases.py',[path.resolve(args[2]),'--pipeline-locked']);
 if(stopped)throw Error('Review cycle interrupted');
 const {moduleUrl}=await import('./server-module-loader.mjs');const {publishNewsContext}=await import(moduleUrl(new URL('../lib/news/context.server.ts',import.meta.url)));
 console.log('Published reviewed news evidence: '+await publishNewsContext());
}catch(error){console.error(error.message==='News pipeline already running'?error.message:'Reviewed evidence was not published. Previous publication retained; inspect the reviewed file and database.');process.exitCode=1;}
finally{await db.end();await globalThis.macroPool?.end();}
