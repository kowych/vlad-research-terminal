import {nextFxH4Boundary} from '../../lib/market/fx-session-clock.mjs';
export function smaBars(closes,cutoff='2026-10-29T20:00:01Z'){
 let t=nextFxH4Boundary(Date.parse(cutoff)-100*86400000),starts=[];while(t+14400000<=Date.parse(cutoff)){starts.push(t);t=nextFxH4Boundary(t);}return starts.slice(-closes.length).map((t,i)=>({id:'bar-'+t,inputId:'revision-'+t,start:new Date(t).toISOString(),end:new Date(t+14400000).toISOString(),availableAt:new Date(t+14400001).toISOString(),collectedAt:new Date(t+14400001).toISOString(),open:closes[i],close:closes[i],high:closes[i]+.1,low:Math.max(.000001,closes[i]-.1)}));
}
