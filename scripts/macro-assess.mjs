// Explicit local publication from existing observations; no providers or AI.
import {createRequire} from 'node:module';import {moduleUrl} from './server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
try{const {publishUsMacro}=await import(moduleUrl(new URL('../lib/market/macro-regime.server.ts',import.meta.url)));const id=await publishUsMacro();console.log('Published retained US macro context: '+id);}catch{console.error('Macro publication unavailable. Check database/migration040; no provider was called.');process.exitCode=1;}finally{await globalThis.macroPool?.end();}
