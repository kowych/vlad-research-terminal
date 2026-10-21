// Common FX coverage from shared stores. No provider/model call.
import './macro-worker-env.mjs';import {moduleUrl} from './server-module-loader.mjs';const {pairDataMatrix}=await import(moduleUrl(new URL('../lib/research/pair-data-standard.ts',import.meta.url)));
try{const api=await import(moduleUrl(new URL('../lib/research/pair-research.server.ts',import.meta.url)));const {packet}=await api.researchPlan();console.log(JSON.stringify(pairDataMatrix(packet),null,2));}
catch(e){console.error(e instanceof Error?e.message:'Pair data unavailable');process.exitCode=1;}finally{await globalThis.macroPool?.end();}
