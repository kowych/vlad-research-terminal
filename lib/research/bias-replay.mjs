import {calculateTracker} from '../fx-tracker/calculations.js';
import {snapshotBars,dailyBar,nextSession,previousSessions,warsawInstant} from './bias-data.mjs';
const sign=x=>x>0?1:x<0?-1:0;
export function biasDirection(card){const x=card.verdict.split('\n')[0];if(x==='Bias - Long')return 1;if(x==='Bias - Short')return -1;if(x==='Bias - Sideways')return 0;throw Error('Unexpected Bias output');}
export function signalsForDate(history,date,config){
 const pairs={},eligible={};
 for(const pair of config.instruments){const bars=snapshotBars(history[pair],date,config.warmupSessions,config);if(bars){pairs[pair]=bars;eligible[pair]=true;}}
 let goldDependencies=true;
 for(const pair of config.dxyDependencies){if(!pairs[pair]){const bars=snapshotBars(history[pair],date,5,config);if(bars)pairs[pair]=bars;else goldDependencies=false;}}
 if(!Object.keys(eligible).length)return [];
 const now=warsawInstant(date,config.decision),input={pairs,todayEvents:[],weekEvents:[],context:null};
 const original=calculateTracker(input,now),ablated=calculateTracker(input,now,{excludeTwoCandle:true});
 return original.cards.filter(c=>eligible[c.pair]&&(c.pair!=='XAU/USD'||goldDependencies)).map(card=>{
  const two=card.closeBias.sig==='long'?1:card.closeBias.sig==='short'?-1:0;
  const a=ablated.cards.find(c=>c.pair===card.pair),bias=card.pair==='XAU/USD'?biasDirection(card):null;
  return {pair:card.pair,date,decisionAt:now,inputMaxBarEnd:`${date} 14:00:00`,atr:card.atr14,previous:sign(pairs[card.pair][1].close-pairs[card.pair][1].open),ma20:sign(card.metrics.ma20Dist??0),two,bias,ablated:bias===null?null:biasDirection(a),input:structuredClone(input)};
 });
}
export function outcome(series,date,horizon,atr,config){
 if(!(atr>0&&Number.isFinite(atr)))return {skip:'invalid-atr'};
 const exitDate=nextSession(date,horizon),entry=series.days.get(date)?.get(config.entryHour),exit=series.days.get(exitDate)?.get(config.entryHour);
 if(!entry||!exit)return {skip:'missing-entry-or-exit'};
 const dates=[date,...Array.from({length:horizon},(_,i)=>nextSession(date,i+1))];
 if(dates.some(d=>!dailyBar(series,d,config.minimumDailyHours)))return {skip:'invalid-outcome-session'};
 const path=[];for(const d of dates){for(const [hour,row] of series.days.get(d)){if((d!==date||hour>=config.entryHour)&&(d!==exitDate||hour<config.entryHour))path.push(row);}}
 if(!path.length)return {skip:'empty-outcome'};
 // Exclude the exit bar's high/low/close: the exit is at its OPEN.
 return {entryAt:`${date} ${config.entryHour}:00:00`,exitAt:`${exitDate} ${config.entryHour}:00:00`,entry:entry[1],exit:exit[1],moveAtr:(exit[1]-entry[1])/atr,highAtr:(Math.max(exit[1],...path.map(r=>r[2]))-entry[1])/atr,lowAtr:(Math.min(exit[1],...path.map(r=>r[3]))-entry[1])/atr,observedHours:path.length,exitDate};
}
export function periodFor(date,exitDate,config){
 const period=d=>d<=config.periods.developmentEnd?'development':d<=config.periods.validationEnd?'validation':'chronological-test';
 return period(date)===period(exitDate)?period(date):'boundary-purged';
}
export function methodDirections(signal){
 const out={'two-candle':signal.two,'always-long':1,'always-short':-1,'previous-candle':signal.previous,'ma20':signal.ma20};
 if(signal.bias!==null){out['price-bias']=signal.bias;out['price-bias-no-two']=signal.ablated;out['agreement-only']=signal.bias!==0&&signal.bias===signal.two?signal.bias:0;out['disagreement-only']=signal.bias!==0&&signal.bias!==signal.two?signal.bias:0;}
 return out;
}
export function runReplay(history,config,{onProgress=()=>{}}={}){
 const dates=[...new Set(config.instruments.flatMap(p=>[...history[p].days.keys()]))].sort(),rows=[],signals=[],skips={};
 const count=k=>skips[k]=(skips[k]??0)+1;
 for(const [index,date] of dates.entries()){
  const day=signalsForDate(history,date,config);if(index%100===0)onProgress(index,dates.length);
  for(const pair of config.instruments)if(!day.some(s=>s.pair===pair))count(pair+':insufficient-input-window');
  for(const signal of day){signals.push({...signal,input:undefined});
   for(const horizon of config.horizons){const target=outcome(history[signal.pair],date,horizon,signal.atr,config);if(target.skip){count(signal.pair+':h'+horizon+':'+target.skip);continue;}
    const period=periodFor(date,target.exitDate,config);if(period==='boundary-purged'){count(signal.pair+':h'+horizon+':boundary-purged');continue;}
    for(const [method,direction] of Object.entries(methodDirections(signal)))rows.push({pair:signal.pair,date,decisionAt:signal.decisionAt,horizon,period,method,direction,atr:signal.atr,...target,grossAtr:direction*target.moveAtr,maeAtr:direction===1?-target.lowAtr:direction===-1?target.highAtr:0,mfeAtr:direction===1?target.highAtr:direction===-1?-target.lowAtr:0});
   }
  }
 }return {rows,signals,skips,candidateDates:dates.length};
}
export function savedAvailability(row){return new Date(Math.max(Date.parse(row.asOf),Date.parse(row.publishedAt),...row.inputs.map(x=>Date.parse(x.availableAt)))).toISOString();}
export {previousSessions};
