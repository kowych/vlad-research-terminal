// Local retained-data computation only. Loaded code is reused; each message
// starts a new transaction and reads the current sources, never a prior result.
import {parentPort} from 'node:worker_threads';
import {moduleUrl} from './server-module-loader.mjs';
if(!parentPort)throw Error('Daily snapshot worker requires a parent');
let modules;
parentPort.on('message',async()=>{
 try{
  modules??=Promise.all([import(moduleUrl(new URL('../lib/fx-tracker/repository.server.ts',import.meta.url))),import(moduleUrl(new URL('../lib/fx-tracker/daily-snapshot.ts',import.meta.url)))]);
  const [{readTrackerSnapshot},{dailySnapshot}]=await modules;
  parentPort.postMessage({ok:true,snapshot:dailySnapshot(await readTrackerSnapshot())});
 }catch{parentPort.postMessage({ok:false});}
});
