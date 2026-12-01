import {pathToFileURL} from 'node:url';
export const runtime=process.env.JOURNAL_CONFIDENCE_RUNTIME??process.cwd();
const {moduleUrl}=await import(pathToFileURL(runtime+'/scripts/server-module-loader.mjs'));
export const load=f=>import(moduleUrl(pathToFileURL(runtime+'/'+f)));
export const model=await load('lib/journal/model.ts'),confidence=await load('lib/journal/confidence.ts'),{CONFIDENCE_RULES:rules}=await load('lib/journal/confidence-rules.server.ts'),contracts=await load('lib/journal/contracts.ts'),client=await load('lib/journal/client.ts');
export const idea=(id='00000000-0000-4000-8000-000000000001')=>model.createIdea({originMonth:'2026-11',title:'Confidence fixture',thought:'Original independent hypothesis',at:'2026-11-01T08:00:00Z',entryConditions:'',invalidation:'',direction:'LONG',invalidationLevel:null,images:[],sourceLanguage:'en',isPublic:true},id);
export const entry=(confidence,extra={})=>({at:'2026-11-02T09:00:00Z',accountId:'personal',risk:{unit:'USD',value:25},price:1.08,initialStop:1.07,initialTargets:[1.1],expectedRR:3,images:[],pattern:{kind:'standard',code:'Flag'},sourceLanguage:'en',...(confidence===undefined?{}:{confidence}),...extra});
