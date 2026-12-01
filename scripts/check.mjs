// One explicit quality gate. No live providers; isolated DB fixtures and retained builds.
import {spawn} from 'node:child_process';
import {mkdtemp,cp,symlink,access} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {checkEnvironment} from './check-environment.mjs';
const root=process.cwd();
const fast=process.argv.includes('--fast');
if(process.argv.slice(2).some(a=>a!=='--fast'))throw Error('Usage: npm run check [-- --fast]');
const python=process.env.FX_TRACKER_PYTHON||path.join(root,'.venv/bin/python');
let env;
async function run(title,exe,args,cwd=root){
 console.log('CHECK '+title);
 await new Promise((resolve,reject)=>{const child=spawn(exe,args,{cwd,env,stdio:'inherit'});
  child.once('error',()=>reject(Error(title+' could not start')));
  child.once('exit',c=>c===0?resolve():reject(Error(title+' failed')));
 });
}
try{
 env=checkEnvironment(process.env,{fast});
 Object.assign(process.env,env);
 if(!fast)await import('../tests/_support/database-test.mjs');
 await access(python);
 await run('Lint',process.execPath,['node_modules/eslint/bin/eslint.js']);
 await run('Next route types (no build)',process.execPath,['node_modules/next/dist/bin/next','typegen']);
 await run('TypeScript',process.execPath,['node_modules/typescript/bin/tsc','--noEmit']);
 await run('Unit tests',process.execPath,['scripts/check-tests.mjs','unit']);
 if(!fast){
  await run('Current-schema database contracts',process.execPath,['scripts/check-tests.mjs','db']);
  const build=await mkdtemp(path.join(tmpdir(),'research-check-build-'));
  for(const entry of ['instrumentation.ts','scripts','app','components','lib','public-site/media-allowlist.json','data','content','docs','public','ingestion','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts'])try{await cp(path.join(root,entry),path.join(build,entry),{recursive:true,filter:src=>!src.includes('__pycache__')&&(!path.basename(src).startsWith('.env')||path.basename(src).endsWith('.example'))});}catch(e){if(e.code!=='ENOENT')throw e;}
  await symlink(path.join(root,'node_modules'),path.join(build,'node_modules'));
  await run('Production build (separate directory)',process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'build','--webpack'],build);
  console.log('Retained build: '+build);
 }
 console.log(fast?'PASS fast checks only; DB acceptance excluded.':'PASS lint/types/unit/current DB/build; legacy DB migration remains pending. No live provider calls.');
}catch(e){console.error('FAIL '+(e.message?.includes('postgres')?'Database check unavailable; inspect local PostgreSQL.':e.message));process.exitCode=1;}
