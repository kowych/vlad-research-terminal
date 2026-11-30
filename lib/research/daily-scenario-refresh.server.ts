import 'server-only';
import {readFile} from 'node:fs/promises';
import {query,databaseTransaction} from '../database';
import standing from '@/data/fundamental-ai-config.json';
import type {DailyStageResult} from '../fx-tracker/daily-publication';
import {collectScenarioPackets} from './daily-scenario-source.server';
import {scenarioStore} from './daily-scenario-store.server';
import {readScenarioPrompts,runScenarioPilot,scenarioPilotPlan,SCENARIO_MODEL_PROPOSAL} from './daily-scenario-pilot';
import {SCENARIO_REVIEW_VERSION} from './daily-scenario-review';
import {scenarioModelInput} from './daily-scenario-model-input';
import {scenarioNotRun} from '../fx-tracker/manual-refresh';
import {reserveRankingBatch} from './fundamental-budget.server';

export const REFRESH_SCENARIO_PAIRS=['eur-usd','usd-jpy','gbp-usd'] as const;
export const SCENARIO_REFRESH_PERMISSION='daily-scenario:refresh-permission';
export const SCENARIO_CONTROL_MODE='isolated-scenario-v1';
export const SCENARIO_CONTROL_MICROUSD=35000;
type Permission={status:'ready'|'running'|'closed';mode:string;maximumMicrousd:number;maximumCalls:number;pairs:string[];version:string;jobId?:string;model:string;reasoning:string};
export function isIsolatedScenarioPermission(p:Permission|null){return !!p&&['ready','running'].includes(p.status)&&p.mode===SCENARIO_CONTROL_MODE&&p.maximumMicrousd===SCENARIO_CONTROL_MICROUSD&&p.maximumCalls===6&&p.version===SCENARIO_REVIEW_VERSION&&p.model===SCENARIO_MODEL_PROPOSAL.model&&p.reasoning==='low'&&JSON.stringify(p.pairs)===JSON.stringify(REFRESH_SCENARIO_PAIRS);}
export async function claimRefreshScenario(jobId:string){
 const p=await scenarioRefreshPermission();
 if(!isIsolatedScenarioPermission(p))return false;
 if(p!.status==='running')return p!.jobId===jobId;
 const {rows}=await query(`update fx_tracker_cache set generated_at=clock_timestamp(),payload=payload||jsonb_build_object('status','running','jobId',$1::text,'startedAt',clock_timestamp()) where key=$2 and payload=$3::jsonb returning payload`,[jobId,SCENARIO_REFRESH_PERMISSION,JSON.stringify(p)]);
 return rows.length>0;
}
export async function closeRefreshScenario(jobId:string){await query("update fx_tracker_cache set generated_at=clock_timestamp(),payload=payload||jsonb_build_object('status','closed','finishedAt',clock_timestamp()) where key=$1 and payload->>'jobId'=$2 and payload->>'status'='running'",[SCENARIO_REFRESH_PERMISSION,jobId]);}
export async function scenarioRefreshPermission(){return (await query<{payload:Permission}>('select payload from fx_tracker_cache where key=$1',[SCENARIO_REFRESH_PERMISSION])).rows[0]?.payload??null;}
async function packetsAt(cutoff:string){return databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');await client.query("set local statement_timeout='30000ms'");return (await collectScenarioPackets(client,cutoff)).packets;});}
export async function runRefreshScenario(jobId:string):Promise<DailyStageResult>{
 const permission=await scenarioRefreshPermission();
 if(!isIsolatedScenarioPermission(permission)||permission?.status!=='running'||permission.jobId!==jobId)return scenarioNotRun();
 let held:Awaited<ReturnType<typeof reserveRankingBatch>>|undefined;
 let recordBlocked:((reason:string)=>Promise<unknown>)|undefined;
 try{
 const cutoff=new Date().toISOString(),store=scenarioStore(),prompts=await readScenarioPrompts();
 const config={...SCENARIO_MODEL_PROPOSAL,enabled:standing.enabled,dailyUsd:Math.min(.25,standing.dailyUsd),runUsd:Math.min(.035,standing.runUsd)};
 const packets=await packetsAt(cutoff),plans=packets.map(p=>scenarioPilotPlan(p,'current',prompts,config));
 if(JSON.stringify(packets.map(p=>p.pair))!==JSON.stringify(REFRESH_SCENARIO_PAIRS))throw Error('Unexpected scenario scope');
 // Persist exact post-acquisition evidence before spending. Page reads only this
 // saved packet; they never assemble one or invoke the source reader.
 for(const packet of packets)await query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research scenario pilot','owner-only',$2) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload",['daily-scenario:packet:current:'+packet.pair,packet]);
 // Retain the exact private source packets with the immutable run, not just
 // mutable latest-cache pointers. Actual role projections resolve from these
 // packets plus each attempt's contextValidAt; nothing is exported publicly.
 const runId=await store.createRun({jobId,cutoff,version:SCENARIO_REVIEW_VERSION,packets},cutoff,[...REFRESH_SCENARIO_PAIRS]);
 const maximum=plans.reduce((n,p)=>n+p.totalMaximumMicrousd,0);
 recordBlocked=reason=>runScenarioPilot({packets,sample:'current',prompts,config,key:'',source:'openai',manual:{requestId:jobId},store,budget:()=>{throw Error('Blocked scenario cannot spend');},blockedReason:reason});
 await query("update fx_tracker_cache set payload=payload||$3::jsonb where key=$1 and payload->>'jobId'=$2",[SCENARIO_REFRESH_PERMISSION,jobId,JSON.stringify({cutoff,runId,maximumMicrousdRequired:maximum})]);
  if(maximum>SCENARIO_CONTROL_MICROUSD)throw Error('Scenario reserve requires $'+(maximum/1e6).toFixed(6)+' (per-pair '+plans.map(p=>p.pair+' $'+(p.totalMaximumMicrousd/1e6).toFixed(6)).join(', ')+'); approved $0.035 total, no per-pair allocation');
  const key=(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]??'';
  if(!key.startsWith('sk-'))throw Error('Scenario AI credential unavailable');
  held=await reserveRankingBatch(runId,config,plans.flatMap(p=>[{economy:p.pair,role:'analyst' as const,maximumMicrousd:p.analyst.maximumMicrousd},{economy:p.pair,role:'verifier' as const,maximumMicrousd:p.verifier.maximumMicrousd}]));
  const states=await runScenarioPilot({packets,sample:'current',prompts,config,key,source:'openai',manual:{requestId:jobId},store:{...store,createRun:async()=>runId},budget:()=>held!.budget});
  const failures=states.filter(s=>!['verified-scenario','verified-skip'].includes(s.attempt.status)),rejected=failures.filter(s=>s.attempt.status==='rejected'&&s.attempt.verdict?.decision==='reject');
  const summaries=states.map(s=>{const packet=packets.find(p=>p.pair===s.attempt.pair)!,projection=scenarioModelInput(packet,s.attempt.contextValidAt);return {pair:s.attempt.pair,status:s.attempt.status,reason:s.attempt.reason,runId:s.attempt.runId,costMicrousd:s.attempt.costMicrousd,news:projection.input.facts.filter(f=>f.kind==='news').map(f=>({id:f.id,sourceId:projection.sourceIndex[f.id],...f.data as object})),coverage:projection.input.facts.filter(f=>f.kind==='coverage')};});
  await query("update fx_tracker_cache set payload=payload||$3::jsonb where key=$1 and payload->>'jobId'=$2",[SCENARIO_REFRESH_PERMISSION,jobId,JSON.stringify({results:summaries})]);
  return {status:!failures.length?'complete':failures.length===rejected.length?'rejected':'partial',blockedPairs:failures.map(s=>s.attempt.pair),reason:failures.map(s=>s.attempt.pair+': '+s.attempt.status+' — '+(s.attempt.reason??[]).join('; ')).join(' · ')||undefined,warnings:packets.filter(p=>!p.news.items.length).map(p=>p.pair+': no reliably relevant news supplied; news analysis coverage unverified')};
 }catch(error){const reason=error instanceof Error?error.message:'Scenario preparation failed';if(!held)await recordBlocked?.(reason);await query("update fx_tracker_cache set payload=payload||jsonb_build_object('reason',$3::text) where key=$1 and payload->>'jobId'=$2",[SCENARIO_REFRESH_PERMISSION,jobId,reason]);return {status:'blocked',blockedPairs:[...REFRESH_SCENARIO_PAIRS],reason};}
 finally{await held?.close();}
}
