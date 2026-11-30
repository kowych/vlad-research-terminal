// Explicit statistical collection. Page reads do not invoke this command.
import {spawn} from 'node:child_process';
import path from 'node:path';
import './macro-worker-env.mjs';
const args=process.argv.slice(2);
if(args.some((a,i)=>a!=='--plan'&&a!=='--country'&&a!=='--economy'&&a!=='--source'&&a!=='--dataset'&&a!=='--check-before'&&!(i>0&&((args[i-1]==='--country'&&/^[a-z]{2}$/i.test(a))||(args[i-1]==='--dataset'&&a.length>0&&a.length<=300&&!a.startsWith('--'))||(args[i-1]==='--check-before'&&Number.isFinite(Date.parse(a)))||(args[i-1]==='--source'&&/^[a-z][a-z0-9-]{1,79}$/.test(a))||(args[i-1]==='--economy'&&['us','euro-area','gb','nz','jp','au','ca'].includes(a)))))||['--country','--economy','--source','--dataset','--check-before'].includes(args.at(-1)))throw Error('Usage: macro:refresh [-- --country US | --economy us|euro-area|gb|nz|jp|au|ca] [--source SLUG] [--dataset KEY] [--check-before ISO] [--plan]');
const managed=process.env.RESEARCH_DAILY_MANUAL==='1';
const child=spawn(process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python'),['-B','ingestion/macro_refresh.py',...args],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:'inherit',detached:!managed&&process.platform!=='win32'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{try{if(managed||process.platform==='win32')child.kill(signal);else process.kill(-child.pid,signal);}catch{/* Child already exited. */}});
child.once('error',()=>{console.error('Macro runtime unavailable; saved data retained.');process.exitCode=1;});
child.once('exit',code=>{process.exitCode=code??1;});
