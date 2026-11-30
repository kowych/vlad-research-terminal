import sources from '../../data/daily-sma-sources.json';
import {hasSmaCrossHistory,type DailySmaBoard,type SmaTf} from './daily-sma';
import {inDailyScope} from './daily-scope';
export const SMA_SOURCES=sources.instruments.filter(source=>inDailyScope(source.id));
export const SMA_DEFERRED_INPUTS:Readonly<Record<string,string>>=sources.deferredInputs;
export function smaInputKeys(){return SMA_SOURCES.flatMap(source=>Object.keys(source.series).map(tf=>source.id+':'+tf)).filter(key=>!Object.hasOwn(SMA_DEFERRED_INPUTS,key));}
export type SmaInputResult={instrumentId:string;timeframe:SmaTf;status:'received'|'failed';finishedAt?:string;reason?:string;receiptKey?:string};
export function smaSource(id:string){return SMA_SOURCES.find(s=>s.id===id);}
export function smaSourceBlocker(id:string){return sources.preparedSources.find(s=>s.id===id)?.blocker??'Native interval archive not configured for this instrument';}
// Plan only missing current windows. FX D1 and H4 share ONE native H4 request.
export function smaFetchInputs(board:DailySmaBoard){
 return SMA_SOURCES.flatMap(source=>Object.keys(source.series).filter(tf=>{
  if(Object.hasOwn(SMA_DEFERRED_INPUTS,source.id+':'+tf))return false;
  const state=board[source.id],frame=state?.attempt[tf as SmaTf];
  if(!frame||frame.status!=='available')return true;
  if(tf==='H4'){
   if(!hasSmaCrossHistory(frame))return true;
   if(source.kind==='fx'&&state.attempt.D1.status!=='available')return true;
  }
  return false;
 }).map(tf=>source.id+':'+tf));
}
