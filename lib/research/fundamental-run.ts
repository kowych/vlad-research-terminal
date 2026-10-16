import type {AIConfig} from './fundamental-ai';
import {budgetEnabled} from './fundamental-ai';
import type {Packet} from './currency-ranking';

const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export type AgentCommand={mode:'plan'|'connection'}|{mode:'preflight'|'run';runId:string;maxUsd:number|null};
export function parseAgentCommand(args:string[]):AgentCommand {
 if(args.length===1&&args[0]==='--plan')return {mode:'plan'};
 if(args.length===1&&args[0]==='--check-connection')return {mode:'connection'};
 if((args[0]==='--run'||args[0]==='--preflight')&&uuid.test(args[1]??'')&&(args.length===2||args.length===4&&args[2]==='--max-usd')){
  const maxUsd=args.length===4?parseAllowance(args[3]):null;
  return {mode:args[0]==='--run'?'run':'preflight',runId:args[1],maxUsd};
 }
 throw Error('Usage: fundamental:agents --plan | --check-connection | --preflight UUID [--max-usd USD] | --run UUID [--max-usd USD]');
}
export function parseAllowance(value:string){
 if(!/^(?:0\.[0-9]{1,2}|1(?:\.0{1,2})?)$/.test(value)||Number(value)<=0)throw Error('One-run allowance must be greater than zero and at most USD 1, with at most two decimal places.');
 return Number(value);
}
export function oneRunConfig(base:AIConfig,maxUsd:number):AIConfig {
 parseAllowance(String(maxUsd));
 // In-memory only. The per-run ledger never resets at midnight; other daily spend also counts.
 return {...base,enabled:true,dailyUsd:maxUsd,runUsd:maxUsd};
}
export function runPreflight(saved:Packet,current:Packet,config:AIConfig){
 const blockers:string[]=[];
 if(!budgetEnabled(config))blockers.push('ai-disabled');
 const elapsed=Date.parse(current.cutoff)-Date.parse(saved.cutoff);
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>3600000)blockers.push('run-expired');
 if(current.fingerprint!==saved.fingerprint)blockers.push('evidence-changed');
 if(!saved.universe.length||JSON.stringify(saved.universe)!==JSON.stringify(current.universe))blockers.push('universe-changed');
 const pending=saved.universe.map(economy=>({economy,issues:current.readiness[economy]??[{code:'missing-readiness',detail:'Source readiness unavailable.'}]})).filter(p=>p.issues.length);
 if(pending.length||saved.universe.some(e=>!Array.isArray(saved.readiness[e])||saved.readiness[e].length))blockers.push('source-readiness');
 return {ready:blockers.length===0,blockers:[...new Set(blockers)],cutoff:saved.cutoff,pending,maximumCalls:saved.universe.length*2,maxUsd:config.runUsd};
}
