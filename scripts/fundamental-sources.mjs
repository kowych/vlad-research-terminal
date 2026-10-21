// Read shared evidence only. No acquisition, assessment write or model call.
import {createRequire} from 'node:module';
import {moduleUrl} from './server-module-loader.mjs';
if(process.argv.length!==2)throw Error('Usage: npm run fundamental:sources');
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
try{
 const {readSourceAudit}=await import(moduleUrl(new URL('../lib/research/source-audit.server.ts',import.meta.url)));
 console.log(JSON.stringify(await readSourceAudit(),null,2));
}catch{console.error('Source status unavailable. Connection details suppressed.');process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
