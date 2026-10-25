import type {DailyAttempt,DailyStageName,DailyStageResult} from './daily-publication';
export const DAILY_STAGES:DailyStageName[]=['prices','news','policy','calendar','macro','monetary','pairs','publication'];
export function pairRefreshInputs(pairs:{id:string;symbol:string;marketCurrent:boolean;monetary:string}[],attempt:DailyAttempt,monetaryCurrent:boolean,priceFailures:string[]){
 const dependencies=['news','policy','calendar'].filter(s=>attempt.stages[s as DailyStageName]?.status!=='complete');
 const reason=!monetaryCurrent?'Current monetary publication unavailable':dependencies.length?'Inputs incomplete: '+dependencies.join(', '):'';
 const blocked=pairs.filter(p=>reason||!p.marketCurrent||p.monetary==='unknown'||priceFailures.some(s=>s==='All price inputs'||s.includes(p.symbol))).map(p=>p.id);
 return {reason,blocked,ready:pairs.map(p=>p.id).filter(id=>!blocked.includes(id))};
}
export async function executeDailyRefresh(attempt:DailyAttempt,stage:(name:DailyStageName,attempt:DailyAttempt)=>Promise<DailyStageResult>,save:(attempt:DailyAttempt)=>Promise<void>,now=()=>new Date().toISOString()){
 for(const name of DAILY_STAGES){
  await save(attempt);
  try{attempt.stages[name]=await stage(name,attempt);}
  catch{attempt.stages[name]={status:'failed',reason:name+' unavailable; saved results retained'};}
  await save(attempt);
 }
 const complete=Object.values(attempt.stages).every(r=>r&&['complete','rejected'].includes(r.status));
 attempt.status=complete?'succeeded':'partial';attempt.finishedAt=now();
 await save(attempt);return attempt;
}
