// Explicit retained-metadata review, never source acquisition.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import path from 'node:path';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const args=process.argv.slice(2);
if(args.length!==1||!args[0].endsWith('.json'))throw Error('Usage: npm run news:case-review -- data/review.json');
let child;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child?.kill(signal));
try{
 await new Promise((resolve,reject)=>{
  child=spawn(process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python'),['-B','ingestion/news_cases.py',path.resolve(args[0])],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:['ignore','pipe','pipe']});
  // Never forward Python DB exception/connection strings to a console.
  child.once('error',()=>reject(Error('Case review could not start')));
  child.once('exit',code=>code===0?resolve():reject(Error('Case review rejected; check bounded fields, retained evidence and migration 044.')));
 });
 const {moduleUrl}=await import('./server-module-loader.mjs');
 const {publishNewsContext}=await import(moduleUrl(new URL('../lib/news/context.server.ts',import.meta.url)));
 console.log('Published retained case evidence: '+await publishNewsContext());
}catch(error){console.error(error.message?.startsWith('Case review')?error.message:'Case publication failed; previous publication retained.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
