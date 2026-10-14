import {createRequire} from 'node:module';
import {moduleUrl} from './server-module-loader.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
try{const {readVaultRecords,storeRecords}=await import(moduleUrl(new URL('../lib/fx-tracker/import.server.ts',import.meta.url)));const source=await readVaultRecords();await storeRecords(source.records);console.log(`Imported ${source.records.length} validated source records; ${source.issues.length} unavailable/invalid sources. Existing last-good inputs retained.`);}catch{console.error('Tracker import failed. Check database, migration 037 and the configured source path.');process.exitCode=1;}finally{await globalThis.macroPool?.end();}
