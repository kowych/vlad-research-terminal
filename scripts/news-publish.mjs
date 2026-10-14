// Publish existing classified Macro news only; no acquisition or AI call.
import {createRequire} from 'node:module';import {moduleUrl} from './server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
try{const {publishNewsContext}=await import(moduleUrl(new URL('../lib/news/context.server.ts',import.meta.url)));console.log('Published shared news evidence: '+await publishNewsContext());}catch{console.error('News publication unavailable. Check database/migrations041–043; no provider was called.');process.exitCode=1;}finally{await globalThis.macroPool?.end();}
