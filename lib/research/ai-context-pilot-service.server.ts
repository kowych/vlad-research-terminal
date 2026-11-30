import 'server-only';
import {readFile} from 'node:fs/promises';
import config from '../../data/ai-context-pilot.json';
import {assistantBudget} from './fundamental-budget.server';
import type {AIConfig,Budget} from './fundamental-ai';
import {pilotModelPacket} from './ai-context-pilot-projection';
import {collectPilotPacket} from './ai-context-pilot-sources.server';
import {officialTools,type OfficialTransport} from './ai-context-pilot-web.server';
import {pilotCall,pilotBody,PILOT_PROMPT,PILOT_QUESTION_PROMPT,type PilotAudit} from './ai-context-pilot-model.server';
import {validatePilotResult,validatePilotReply,type PilotState,type PilotPacket} from './ai-context-pilot';
import {pilotSnapshot,savePilotResponse,finishPilot,loadPilot,beginPilotExecution} from './ai-context-pilot-store.server';
export function pilotEnabled(){return config.enabled&&config.model==='gpt-6-luna'&&config.reasoningEffort==='low'&&config.serviceTier==='default'&&config.inputUsdPerMillion===.1&&config.outputUsdPerMillion===.5&&new Date().toISOString().slice(0,10)<=config.priceValidUntil;}
export type PilotDependencies={collect:()=>Promise<PilotPacket>;budget:(state:PilotState)=>Promise<Budget>;key:string;transport?:typeof fetch;officialTransport?:OfficialTransport};
async function productionDependencies():Promise<PilotDependencies>{if(!pilotEnabled())throw Error('pilot-disabled');const shared=JSON.parse(await readFile('data/fundamental-ai-config.json','utf8')) as AIConfig;let key=process.env.OPENAI_API_KEY??'';if(!key)try{key=(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]??'';}catch{/* no usable key */}return {collect:collectPilotPacket,budget:async s=>assistantBudget(s.id,s.rootId,shared),key};}
// Only an explicit owner POST schedules this. Dependency injection is local to
// tests; there is no environment switch exposing a fake/live transport in app.
export async function executePilot(state:PilotState,injected?:PilotDependencies){let sequence=0;
 if(!await beginPilotExecution(state.id))return await loadPilot(state.id);
 try{const deps=injected??await productionDependencies();
  const original=state.parentId?await loadPilot(state.parentId):null;
  state.packet=state.kind==='overview'?await deps.collect():original?.packet??null;if(!state.packet)throw Error('frozen-packet-missing');
  state.semanticSnapshot=state.kind==='question'?(original?.semanticSnapshot??pilotModelPacket(state.packet)):pilotModelPacket(state.packet);
  await pilotSnapshot(state,'facts',sequence++,{packet:state.packet,semanticSnapshot:state.semanticSnapshot,config,mode:injected?'mock':'live',original:original?.result??null,question:state.question,questionBasis:state.question?'unverified-owner-claim':null});
  if(state.kind==='overview'&&state.packet.coverage.every(c=>c.dataEligibility==='excluded')){state.status='data-blocked';}
  else{const tools=officialTools(state.packet,deps.officialTransport),toolResults:unknown[]=[],budget=await deps.budget(state);
   for(let round=0;round<(state.kind==='question'?1:3);round++){
    const response=await pilotCall({state,packet:state.packet,original:original?.result??null,toolResults,round,key:deps.key,budget,transport:deps.transport,beforeSend:async (invocationId,body,context)=>{state.context={...context,invocationId};await pilotSnapshot(state,'invocation-started',sequence++,{invocationId,round,body,context:state.context});},audit:async (audit:PilotAudit)=>{await savePilotResponse(state,audit.contextId,state.kind==='question'?PILOT_QUESTION_PROMPT:PILOT_PROMPT,audit.raw,{...audit,raw:undefined});state.trace.push({...audit,raw:undefined});state.costMicrousd+=audit.actual??0;if(audit.actual===null)state.unknownCalls++;}});
    if(response.payload!==null){if(state.kind==='question')state.reply=validatePilotReply(response.payload,state.packet,state.rootId);else state.result=validatePilotResult(response.payload,state.packet,state.rootId);state.status='completed';break;}
    for(const call of response.calls){if(typeof call.arguments!=='string'||call.arguments.length>2000||!['find_official_releases','read_official_page'].includes(call.name))throw Error('invalid-tool-call');let args:unknown;try{args=JSON.parse(call.arguments);}catch{throw Error('invalid-tool-arguments');}const receipt=await tools.call(call.name,args);toolResults.push(receipt);state.semanticSnapshot=pilotModelPacket(state.packet);await pilotSnapshot(state,'web-evidence',sequence++,{receipt,packet:state.packet});}
    // Preflight actual next AND final stages before another paid reservation.
    pilotBody(state,state.packet,original?.result??null,toolResults,round+1);
    pilotBody(state,state.packet,original?.result??null,toolResults,2);
   }
   if(state.status!=='completed')throw Error('model-round-limit');
  }
 }catch(error){state.status='failed';const message=error instanceof Error?error.message:'';state.error=/^[a-zA-Z0-9 -]{1,100}$/.test(message)?message:'assistant-failed-no-automatic-retry';}
 state.finishedAt=new Date().toISOString();await finishPilot(state);return state;
}
