// Read shared facts only. No source/model request or publication.
import {createRequire} from 'node:module';
import {moduleUrl} from './server-module-loader.mjs';
if(process.argv.length!==2)throw Error('Usage: npm run fundamental:expectations');
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
try{const {readRateExpectations}=await import(moduleUrl(new URL('../lib/research/rate-expectations.server.ts',import.meta.url)));console.log(JSON.stringify(await readRateExpectations(),null,2));}
catch{console.error('Rate expectations unavailable; connection details suppressed.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
