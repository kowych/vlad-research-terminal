import {closedPoiBar,validPoiBar,type PoiBar} from './price-location';
import {FX_DAILY_SESSION,fxSessionLabel,fxSessionWindow,sessionWeekday} from './fx-session-clock.mjs';
export {FX_DAILY_SESSION};
const H4=14400000,stamp=Date.parse;
// Outputs UTC timestamps; day labels and07:00 boundaries use Australia/Sydney with DST.
// Six confirmed native intervals define each research day; provider D1 remains archived.
export function fxDailyBars(h4:PoiBar[],asOf:string,includeForming=false):PoiBar[]{
 const at=stamp(asOf),groups=new Map<string,PoiBar[]>();if(!Number.isFinite(at))return [];
 for(const b of h4){
  const start=stamp(b.start);if(!validPoiBar(b)||stamp(b.end)-start!==H4||stamp(b.availableAt)>at||stamp(b.collectedAt??b.availableAt)>at||start>at)continue;
  const label=fxSessionLabel(start);if([0,6].includes(sessionWeekday(label)))continue;
  if(!closedPoiBar(b,'H4',asOf)&&!(includeForming&&label===fxSessionLabel(at)))continue;
  const rows=groups.get(label)??[];rows.push(b);groups.set(label,rows);
 }
 const out:PoiBar[]=[];
 for(const [label,rows] of groups){
  const window=fxSessionWindow(label);rows.sort((a,b)=>stamp(a.start)-stamp(b.start));const closedDay=window.end<=at;
  if(!rows.length||rows.length>6||rows.some((b,i)=>stamp(b.start)!==window.start+i*H4)||new Set(rows.map(b=>b.start)).size!==rows.length||closedDay&&rows.length!==6||!closedDay&&!includeForming||window.end-window.start!==6*H4)continue;
  if(closedDay&&rows.some(b=>!closedPoiBar(b,'H4',asOf)))continue;
  out.push({sessionId:FX_DAILY_SESSION,sessionDate:label,id:FX_DAILY_SESSION+':'+rows.map(b=>b.id).join(','),inputId:[...new Set(rows.flatMap(b=>b.inputId.split(',')))].join(','),start:new Date(window.start).toISOString(),end:new Date(window.end).toISOString(),open:rows[0].open,high:Math.max(...rows.map(b=>b.high)),low:Math.min(...rows.map(b=>b.low)),close:rows.at(-1)!.close,availableAt:new Date(Math.max(...rows.map(b=>stamp(b.availableAt)))).toISOString(),collectedAt:new Date(Math.max(...rows.map(b=>stamp(b.collectedAt??b.availableAt)))).toISOString()});
 }
 return out.sort((a,b)=>stamp(a.start)-stamp(b.start));
}
