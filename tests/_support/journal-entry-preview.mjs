// Test-only boundary: application command/enqueue stays real; external worker launch is recorded, not executed.
import './preview-database.mjs';
import childProcess from 'node:child_process';import {syncBuiltinESMExports} from 'node:module';import {EventEmitter} from 'node:events';import {appendFileSync} from 'node:fs';
const original=childProcess.spawn;
childProcess.spawn=function(exe,args,options){
 if(args?.some(a=>/author-translation-worker\.mjs|public-site-build\.mjs/.test(String(a)))){
  appendFileSync(process.env.MARKET_FIXTURE_TRACE,JSON.stringify({blockedExternalWorker:true,kind:args.some(a=>String(a).includes('translation'))?'translation':'publication'})+'\n');
  const child=new EventEmitter();child.unref=()=>{};child.kill=()=>true;queueMicrotask(()=>{child.emit('spawn');child.emit('exit',0);});return child;
 }
 return original.call(this,exe,args,options);
};syncBuiltinESMExports();
