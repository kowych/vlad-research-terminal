import {PositionError} from './errors';
export const VIOLATIONS=['none','fomo','revenge','risk','time','setup','other'] as const;
export type Reflection={onPlan:boolean|null;violation:typeof VIOLATIONS[number]|null;nextTime:string;resultR:number|null};
export type SessionPlan={lossLimitR:number|null;maxTrades:number|null;lastEntryTime:string|null};
export type SavedSessionPlan={day:string;version:number;content:SessionPlan;updatedAt:string|null};
export function planInput(value:unknown):SessionPlan{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new PositionError(400,'Invalid session plan');
 const v=value as Record<string,unknown>;
 if(Object.keys(v).some(k=>!['lossLimitR','maxTrades','lastEntryTime'].includes(k)))throw new PositionError(400,'Invalid session plan');
 const loss=v.lossLimitR??null,max=v.maxTrades??null,time=v.lastEntryTime??null;
 if(loss!==null&&(typeof loss!=='number'||!Number.isFinite(loss)||loss<=0||loss>1000))throw new PositionError(400,'Loss limit must be positive R');
 if(max!==null&&(typeof max!=='number'||!Number.isInteger(max)||max<1||max>1000))throw new PositionError(400,'Trade limit must be a positive integer');
 if(time!==null&&(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))throw new PositionError(400,'Use Warsaw time HH:MM');
 return {lossLimitR:loss as number|null,maxTrades:max as number|null,lastEntryTime:time as string|null};
}
export function reflectionInput(value:unknown):Reflection{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new PositionError(400,'Invalid process review');
 const v=value as Record<string,unknown>,onPlan=v.onPlan??null,violation=v.violation??null,resultR=v.resultR??null,nextTime=v.nextTime??'';
 if(Object.keys(v).some(k=>!['onPlan','violation','resultR','nextTime'].includes(k))||onPlan!==null&&typeof onPlan!=='boolean'||violation!==null&&!VIOLATIONS.includes(violation as never)||typeof nextTime!=='string'||nextTime.length>500||resultR!==null&&(typeof resultR!=='number'||!Number.isFinite(resultR)||Math.abs(resultR)>10000))throw new PositionError(400,'Invalid process review');
 if(onPlan===true&&violation!==null&&violation!=='none')throw new PositionError(400,'An on-plan trade cannot have a rule violation');
 if(onPlan===false&&(!violation||violation==='none'||!nextTime.trim()))throw new PositionError(400,'Name the broken rule and next action');
 return {onPlan:onPlan as boolean|null,violation:onPlan===true?'none':violation as Reflection['violation'],nextTime:nextTime.trim(),resultR:resultR as number|null};
}
export function processTotals(rows:{reflection?:Reflection}[]){
 const reviews=rows.flatMap(r=>r.reflection?[r.reflection]:[]),reported=reviews.filter(r=>typeof r.resultR==='number'&&Number.isFinite(r.resultR));
 return {completed:rows.length,reviewed:reviews.filter(r=>r.onPlan!==null).length,offPlan:reviews.filter(r=>r.onPlan===false).length,reported:reported.length,netR:reported.length?Math.round(reported.reduce((n,r)=>n+r.resultR!,0)*100)/100:null,violations:VIOLATIONS.filter(v=>v!=='none').map(violation=>({violation,count:reviews.filter(r=>r.onPlan===false&&r.violation===violation).length})).filter(r=>r.count)};
}
