import {isDailyPairPaused} from '../research/daily-universe';
import type {DailyAttempt,DailyStageName,DailyStageResult} from './daily-publication';
export const DAILY_STAGES:DailyStageName[]=['prices','sma','news','policy','calendar','macro','monetary','scenario','pairs','publication'];
export const scenarioNotRun=():DailyStageResult=>({status:'skipped',reason:'Scenario not run: no active owner authorization'});
// Older workers wrote a no-op as complete. Project its actual execution state
// from the producing run, without rewriting the saved job or attempt.
export function savedScenarioStage(stage:DailyStageResult,hasRefreshRun:boolean):DailyStageResult{
 return stage.status==='complete'&&!hasRefreshRun?scenarioNotRun():stage;
}
// News/forwards are optional in fx-pair-data-v2. A completed acquisition →
// classification → publication can have a feed failure without removing the
// independently ready core. Unknown/failed operations still block all pairs.
export function pairRefreshInputs(pairs:{id:string;symbol:string;marketCurrent:boolean;monetary:string;dataCoverage?:{status:string;missing:string[];stale:string[]}}[],attempt:DailyAttempt,monetaryCurrent:boolean,priceFailures:string[]){
 pairs=pairs.filter(p=>!isDailyPairPaused(p.id));
 const news=attempt.stages.news,partialNews=news?.status==='partial'&&news.pipelineCompleted===true;
 const dependencies=['news','policy','calendar'].filter(s=>attempt.stages[s as DailyStageName]?.status!=='complete'&&!(s==='news'&&partialNews));
 if(attempt.stages.prices?.status==='failed')dependencies.unshift('prices');
 const reason=!monetaryCurrent?'Current monetary publication unavailable'+(attempt.stages.monetary?.reason?' — '+attempt.stages.monetary.reason:''):dependencies.length?'Inputs incomplete: '+dependencies.map(s=>s+(attempt.stages[s as DailyStageName]?.reason?' — '+attempt.stages[s as DailyStageName]!.reason:'')).join('; '):'';
 const missingCore=pairs.filter(p=>partialNews&&(p.dataCoverage?.status!=='ready'||p.dataCoverage.missing.length>0||p.dataCoverage.stale.length>0));
 const details=missingCore.map(p=>p.id+': '+[...(p.dataCoverage?.missing??[]),...(p.dataCoverage?.stale??[])].join(', ')).map(s=>s.endsWith(': ')?s+'required core coverage not verified':s).join('; ');
 const blocked=pairs.filter(p=>reason||missingCore.includes(p)||!p.marketCurrent||p.monetary==='unknown'||priceFailures.some(s=>s==='All price inputs'||s.includes(p.symbol))).map(p=>p.id);
 return {reason,details,partialNews,blocked,ready:pairs.map(p=>p.id).filter(id=>!blocked.includes(id))};
}
// Explain the original dependency in already-saved attempts without rewriting
// their status, source evidence or historical failure reason in storage.
export function dailyStageReason(attempt:DailyAttempt,name:DailyStageName){
 const reason=attempt.stages[name]?.reason;
 if(name==='pairs'&&reason==='Current monetary publication unavailable'&&attempt.stages.monetary?.reason)return reason+' — '+attempt.stages.monetary.reason;
 if(name!=='pairs'||!reason?.startsWith('Inputs incomplete: '))return reason;
 const names=reason.slice('Inputs incomplete: '.length).split(', ');
 if(names.some(s=>!DAILY_STAGES.includes(s as DailyStageName)))return reason;
 return 'Inputs incomplete: '+names.map(s=>s+(attempt.stages[s as DailyStageName]?.reason?' — '+attempt.stages[s as DailyStageName]!.reason:'')).join('; ');
}
export async function executeDailyRefresh(attempt:DailyAttempt,stage:(name:DailyStageName,attempt:DailyAttempt)=>Promise<DailyStageResult>,save:(attempt:DailyAttempt)=>Promise<void>,now=()=>new Date().toISOString()){
 for(const name of DAILY_STAGES){
  await save(attempt);
  try{attempt.stages[name]=await stage(name,attempt);}
  catch{attempt.stages[name]={status:'failed',reason:name+' unavailable; saved results retained'};}
  await save(attempt);
 }
 const complete=Object.entries(attempt.stages).every(([name,r])=>r&&(['complete','rejected'].includes(r.status)||['monetary','scenario','pairs','publication'].includes(name)&&r.status==='skipped'));
 attempt.status=complete?'succeeded':'partial';attempt.finishedAt=now();
 await save(attempt);return attempt;
}
