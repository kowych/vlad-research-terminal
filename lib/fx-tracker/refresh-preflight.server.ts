import 'server-only';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
const execute=promisify(execFile);
// Read only. No grant, reservation, provider, AI, job or saved-attempt mutation.
export async function manualRefreshBlockers(){
 const reasons:string[]=[];
 try{
  const {stdout}=await execute(process.env.FX_TRACKER_PYTHON||path.resolve('.venv/bin/python'),['-B','ingestion/provider_quota.py','status'],{cwd:process.cwd(),env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},timeout:10000,maxBuffer:65536});
  const state=JSON.parse(stdout),budget=state.manualAllowance??state.accountBudget;
  if(!state.configurationReady)reasons.push('TD: server credential is unavailable');
  if(state.collectionBlocked||!budget?.manualRefresh)reasons.push(budget?.standing?'TD: approved UTC-day allowance exhausted; resets '+new Date(budget.validUntil*1000).toISOString():'TD: owner allowance is missing, expired or exhausted');
  else if(budget.jobId)reasons.push('TD: allowance is already claimed by another job');
  else if(budget.standing&&budget.remaining<41)reasons.push('TD: fewer than 41 local credits remain for a bounded Refresh today');
 }catch{reasons.push('TD: local quota state is unavailable');}
 return reasons;
}
