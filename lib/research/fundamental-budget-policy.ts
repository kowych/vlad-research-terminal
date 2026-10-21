export const PAIR_BUDGET_FEATURE='pair-research-v3';
export type DailyAllowance={version:1;date:string;standingDailyUsd:number;ceilingUsd:number;authorizedAt:string;feature:string};
// A dated owner grant cannot enable AI, alter run limits or outlive its UTC day.
export function dailyBudgetPolicy(base:number,feature:string,now:string,grant:unknown){
 const fallback={dailyUsd:base,authorization:null as DailyAllowance|null};
 if(!grant||typeof grant!=='object'||Array.isArray(grant)||!Number.isFinite(Date.parse(now)))return fallback;
 const g=grant as DailyAllowance;
 if(g.version!==1||g.feature!==PAIR_BUDGET_FEATURE||feature!==g.feature||g.standingDailyUsd!==base||typeof g.date!=='string'||g.date!==new Date(now).toISOString().slice(0,10)||!Number.isFinite(g.ceilingUsd)||g.ceilingUsd<=base||g.ceilingUsd>1||!Number.isSafeInteger(g.ceilingUsd*1e6)||typeof g.authorizedAt!=='string'||!Number.isFinite(Date.parse(g.authorizedAt))||Date.parse(g.authorizedAt)>Date.parse(now))return fallback;
 return {dailyUsd:g.ceilingUsd,authorization:g};
}
