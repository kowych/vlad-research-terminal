import {readFileSync} from 'node:fs';
import path from 'node:path';
import {calculateTracker} from '../fx-tracker/calculations.js';
import {weekday,sha256,shiftDay,warsawInstant} from './bias-data.mjs';
import {periodFor} from './bias-replay.mjs';
// A separate event-time study: latest native D1 is closed; execution starts at the next retained bar.
export function runNativeD1(vault,config){
 const rows=[],sources=[],skips={};
 for(const pair of ['XAU/USD','GBP/USD','AUD/USD']){
  const file=path.join(vault,'morning-digest/backtest_data',pair.replace('/','')+'.json'),raw=readFileSync(file),source=JSON.parse(raw);
  const dates=new Set(),bars=source.map(r=>{
   if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||new Date(r.date+'T12:00:00Z').toISOString().slice(0,10)!==r.date||dates.has(r.date))throw Error('Invalid native D1 identity');dates.add(r.date);
   const b={datetime:r.date,open:r.o,high:r.h,low:r.l,close:r.c};const valid=[b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0)&&b.high>=Math.max(b.open,b.low,b.close)&&b.low<=Math.min(b.open,b.high,b.close);return {...b,valid};
  }).filter(b=>weekday(b.datetime)).sort((a,b)=>a.datetime.localeCompare(b.datetime));
  sources.push({pair,path:file,sha256:sha256(raw),rawRows:source.length,weekdayRows:bars.length,invalid:bars.filter(b=>!b.valid).length});
  for(let i=config.warmupSessions-1;i<bars.length-1;i++){
   const window=bars.slice(i-config.warmupSessions+1,i+1);if(window.some(b=>!b.valid)){skips['invalid-input-window']=(skips['invalid-input-window']??0)+1;continue;}
   // now is only used to mark all input bars closed; it is not claimed as provider session availability.
   const date=bars[i].datetime,input={pairs:{[pair]:window.map(({valid,...b})=>{void valid;return b;}).reverse()},todayEvents:[],weekEvents:[],context:null};
   const card=calculateTracker(input,warsawInstant(shiftDay(date,1),'14:02')).cards.find(c=>c.pair===pair),two=card.closeBias.sig==='long'?1:card.closeBias.sig==='short'?-1:0;
   const previous=Math.sign(bars[i].close-bars[i].open),ma20=Math.sign(card.metrics.ma20Dist??0);if(!(card.atr14>0))continue;
   for(const horizon of config.horizons){const entry=bars[i+1],exit=bars[i+horizon];if(!exit){skips['incomplete-horizon']=(skips['incomplete-horizon']??0)+1;continue;}const future=bars.slice(i+1,i+horizon+1);if(future.some(b=>!b.valid)){skips['invalid-outcome-window']=(skips['invalid-outcome-window']??0)+1;continue;}
    const period=periodFor(date,exit.datetime,config);if(period==='boundary-purged')continue;
    const atr=card.atr14,moveAtr=(exit.close-entry.open)/atr,highAtr=(Math.max(...future.map(b=>b.high))-entry.open)/atr,lowAtr=(Math.min(...future.map(b=>b.low))-entry.open)/atr;
    for(const [method,direction] of Object.entries({'two-candle':two,'always-long':1,'always-short':-1,'previous-candle':previous,'ma20':ma20}))rows.push({pair,date,horizon,period,method,direction,atr,entryAt:entry.datetime+' native open',exitAt:exit.datetime+' native close',entry:entry.open,exit:exit.close,moveAtr,grossAtr:direction*moveAtr,maeAtr:direction===1?-lowAtr:direction===-1?highAtr:0,mfeAtr:direction===1?highAtr:direction===-1?-lowAtr:0,mode:'native-closed-d1'});
   }
  }
 }return {rows,sources,skips};
}
