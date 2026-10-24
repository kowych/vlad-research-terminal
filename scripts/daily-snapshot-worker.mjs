// Pure retained-data read in a separate thread; never start refresh/research workers.
import {parentPort} from 'node:worker_threads';
import {moduleUrl} from './server-module-loader.mjs';
if(!parentPort)throw Error('Daily snapshot worker requires a parent');
try{
 const {readTrackerSnapshot}=await import(moduleUrl(new URL('../lib/fx-tracker/repository.server.ts',import.meta.url)));
 const {dailySnapshot}=await import(moduleUrl(new URL('../lib/fx-tracker/daily-snapshot.ts',import.meta.url)));
 const snapshot=dailySnapshot(await readTrackerSnapshot());
 parentPort.postMessage({ok:true,snapshot});
}catch{parentPort.postMessage({ok:false});}
finally{await globalThis.macroPool?.end();}
