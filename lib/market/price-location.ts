import {FX_DAILY_SESSION,fxSessionLabel,fxSessionWindow,nextFxSessionLabel,sessionWeekday,shiftSessionLabel} from './fx-session-clock.mjs';
import type {SetupStructure} from './daily-bias';
import policy from '../../data/price-location.json';
export const POI_RULES=policy.version;
export const POI_SCOPE=policy.instruments;
export const POI_NEAR_ATR=policy.nearAtrH4;
export const POI_MAX_AGE_MINUTES=policy.snapshotMaxAgeMinutes;
export type PoiBar={sessionId?:string;sessionDate?:string;id:string;inputId:string;start:string;end:string;open:number;high:number;low:number;close:number;availableAt:string;collectedAt?:string};
export type PoiPoint={id:string;kind:'swing-high'|'swing-low'|'fvg-up'|'fvg-down';timeframe:'D1'|'H4'|'W1';low:number;high:number;formedAt:string;confirmedAt:string;knownAt:string;inputIds:string[];touchAt:string|null;lifecycleCoverage?:'complete'|'gap';fill:number;retired:boolean;distance:number|null;distanceAtr:number|null;location:'inside'|'near'|'far'|'unknown'};
export type PoiSeries={H4:PoiBar[];D1:PoiBar[];h4CheckedAt:string|null;d1CheckedAt:string|null};
export type PoiNews={title:string;currency:string;at:string;id:string}|null;
export type PoiRow={instrumentId:string;symbol:string;marketState?:string;state:'current'|'stale'|'missing'|'partial';price:number|null;priceAt:string|null;nextCheckAt:string|null;atrH4:number|null;points:PoiPoint[];nearest:PoiPoint|null;activeCount:number;retiredCount:number;unverifiedCount?:number;news:PoiNews;newsStatus:string;coverage:{h4From:string|null;d1From:string|null;h4Bars:number;d1Bars:number;weeks:number};issues:string[]};
export type PriceLocation={rules:string;asOf:string;nearAtr:number;rows:PoiRow[];structures?:Record<string,SetupStructure>};
const ms=(t:string)=>Date.parse(t),DAY=86400000,H4=14400000;
export function validPoiBar(b:PoiBar){return !!b&&Number.isFinite(ms(b.start))&&Number.isFinite(ms(b.end))&&[b.open,b.high,b.low,b.close].every(v=>Number.isFinite(v)&&v>0)&&b.high>=Math.max(b.open,b.low,b.close)&&b.low<=Math.min(b.open,b.high,b.close);}
function weekday(t:number){return ![0,6].includes(new Date(t).getUTCDay());}
export function eligiblePoiBar(b:PoiBar,tf:string){
 if(tf==='D1'&&b.sessionId===FX_DAILY_SESSION&&b.sessionDate){try{const w=fxSessionWindow(b.sessionDate);return validPoiBar(b)&&![0,6].includes(sessionWeekday(b.sessionDate))&&ms(b.start)===w.start&&ms(b.end)===w.end;}catch{return false;}}
 if(!validPoiBar(b)||!['D1','H4'].includes(tf)||ms(b.end)-ms(b.start)!==(tf==='H4'?H4:DAY))return false;
 const d=new Date(b.start),wd=d.getUTCDay();
 if(d.getUTCMinutes()||d.getUTCSeconds()||d.getUTCMilliseconds())return false;
 return tf==='D1'?!d.getUTCHours()&&wd!==0&&wd!==6:wd!==6&&(wd!==0||d.getUTCHours()>=20);
}
// Time passing cannot finalize an OHLC snapshot acquired while its candle was forming.
export function closedPoiBar(b:PoiBar,tf:'D1'|'H4',asOf:string){
 const at=ms(asOf),collected=ms(b.collectedAt??b.availableAt);
 return eligiblePoiBar(b,tf)&&ms(b.end)<=collected&&collected<=at&&ms(b.availableAt)<=at;
}
function nextBusiness(t:number){do{t+=DAY;}while(!weekday(t));return t;}
function contiguous(a:PoiBar,b:PoiBar,tf:string){if(a.sessionId===FX_DAILY_SESSION&&b.sessionId===FX_DAILY_SESSION&&a.sessionDate&&b.sessionDate){return b.sessionDate===(tf==='W1'?shiftSessionLabel(a.sessionDate,7):nextFxSessionLabel(a.sessionDate));}return ms(b.start)===(tf==='H4'?ms(a.start)+H4:tf==='W1'?ms(a.start)+7*DAY:nextBusiness(ms(a.start)));}
const known=(bars:PoiBar[])=>new Date(Math.max(...bars.map(b=>ms(b.availableAt)))).toISOString();
export function weeklyBars(d1:PoiBar[],asOf:string):PoiBar[]{
 const groups=new Map<number,PoiBar[]>();for(const b of d1){if(!closedPoiBar(b,'D1',asOf))continue;const t=ms(b.start),wd=b.sessionDate?sessionWeekday(b.sessionDate):new Date(t).getUTCDay();if([0,6].includes(wd))continue;const monday=t-(wd-1)*DAY;const rows=groups.get(monday)??[];rows.push(b);groups.set(monday,rows);}
 const result:PoiBar[]=[];for(const [t,bars] of groups){bars.sort((a,b)=>a.start.localeCompare(b.start));const label=bars[0]?.sessionDate,custom=bars[0]?.sessionId===FX_DAILY_SESSION;const end=custom&&label?fxSessionWindow(shiftSessionLabel(label,7)).start:t+7*DAY;if(bars.length!==5||bars.some((b,i)=>ms(b.start)!==t+i*DAY)||end>ms(asOf))continue;
  result.push({sessionId:custom?FX_DAILY_SESSION:undefined,sessionDate:label,id:bars.map(b=>b.id).join(','),inputId:[...new Set(bars.flatMap(b=>b.inputId.split(',')))].join(','),start:new Date(t).toISOString(),end:new Date(end).toISOString(),open:bars[0].open,high:Math.max(...bars.map(b=>b.high)),low:Math.min(...bars.map(b=>b.low)),close:bars[4].close,availableAt:known(bars)});
 }return result.sort((a,b)=>a.start.localeCompare(b.start));
}
type Interval=[number,number];
function mergedCoverage(bars:PoiBar[],at:number):Interval[]{
 const result:Interval[]=[];
 const intervals=bars.map(b=>[ms(b.start),Math.min(ms(b.end),ms(b.collectedAt??b.availableAt),ms(b.availableAt),at)] as Interval).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 for(const [start,end] of intervals){const last=result.at(-1);if(last&&start<=last[1])last[1]=Math.max(last[1],end);else result.push([start,end]);}
 return result;
}
function businessGap(start:number,end:number,session=false){
 if(session){for(let t=start;t<end;){const label=fxSessionLabel(t);if(![0,6].includes(sessionWeekday(label)))return true;t=Math.min(end,fxSessionWindow(label).end);}return false;}
 for(let t=start;t<end;){if(weekday(t))return true;t=Math.min(end,Math.floor(t/DAY)*DAY+DAY);}
 return false;
}
function covered(start:number,end:number,intervals:Interval[],session=false,alwaysOpen=false){
 let cursor=start;
 for(const [a,b] of intervals){if(b<=cursor)continue;if(a>=end)break;if(a>cursor&&(alwaysOpen||businessGap(cursor,Math.min(a,end),session)))return false;cursor=Math.max(cursor,b);if(cursor>=end)return true;}
 return cursor>=end||!alwaysOpen&&!businessGap(cursor,end,session);
}
// Daily AI reuses this exact geometry/lifecycle with explicit H4 calendar; legacy callers keep their defaults.
export function detectPoi(h4:PoiBar[],d1:PoiBar[],asOf:string,options?:{calendar:'fx'|'crypto'}):PoiPoint[]{
 const eligible=(b:PoiBar,tf:'D1'|'H4')=>options?.calendar==='crypto'?validPoiBar(b)&&ms(b.start)%(tf==='H4'?H4:DAY)===0&&ms(b.end)-ms(b.start)===(tf==='H4'?H4:DAY):eligiblePoiBar(b,tf);
 const at=ms(asOf),closed=(rows:PoiBar[],tf:'D1'|'H4')=>rows.filter(b=>options?eligible(b,tf)&&ms(b.end)<=ms(b.collectedAt??b.availableAt)&&Math.max(ms(b.availableAt),ms(b.collectedAt??b.availableAt))<=at:closedPoiBar(b,tf,asOf)).sort((a,b)=>a.start.localeCompare(b.start));
 const d=closed(d1,'D1'),h=closed(h4,'H4'),w=weeklyBars(d,asOf),points:PoiPoint[]=[];
 const make=(bars:PoiBar[],tf:PoiPoint['timeframe'],kind:PoiPoint['kind'],low:number,high:number):PoiPoint=>({id:[POI_RULES,tf,kind,bars[1].start].join(':'),kind,timeframe:tf,low,high,formedAt:bars[1].start,confirmedAt:bars[2].end,knownAt:new Date(Math.max(ms(known(bars)),ms(bars[2].end))).toISOString(),inputIds:[...new Set(bars.flatMap(b=>b.inputId.split(',')))],touchAt:null,fill:0,retired:false,distance:null,distanceAtr:null,location:'unknown'});
 for(let i=1;i<d.length-1;i++){const rows=d.slice(i-1,i+2);if(!contiguous(rows[0],rows[1],'D1')||!contiguous(rows[1],rows[2],'D1'))continue;
  if(rows[1].high>rows[0].high&&rows[1].high>rows[2].high)points.push(make(rows,'D1','swing-high',rows[1].high,rows[1].high));
  if(rows[1].low<rows[0].low&&rows[1].low<rows[2].low)points.push(make(rows,'D1','swing-low',rows[1].low,rows[1].low));
 }
 for(const [tf,bars] of [['H4',h],['D1',d],['W1',w]] as const)for(let i=2;i<bars.length;i++){const rows=bars.slice(i-2,i+1);if(!contiguous(rows[0],rows[1],tf)||!contiguous(rows[1],rows[2],tf))continue;
  if(rows[0].high<rows[2].low)points.push(make(rows,tf,'fvg-up',rows[0].high,rows[2].low));
  if(rows[0].low>rows[2].high)points.push(make(rows,tf,'fvg-down',rows[2].high,rows[0].low));
 }
 // Forming H4 ranges can consume an existing point; they never create one.
 const observed=h4.filter(b=>eligible(b,'H4')&&ms(b.availableAt)<=at&&(!options||ms(b.collectedAt??b.availableAt)<=at)&&ms(b.start)<=at).sort((a,b)=>a.start.localeCompare(b.start));
 // D1 ranges also reject older touches outside the three-year H4 window.
 const lifecycle=[...observed,...d].sort((a,b)=>a.start.localeCompare(b.start));
 const starts=lifecycle.map(b=>ms(b.start));
 for(const p of points){let lo=0,hi=lifecycle.length;const confirmed=ms(p.confirmedAt);while(lo<hi){const middle=(lo+hi)>>1;if(starts[middle]<confirmed)lo=middle+1;else hi=middle;}
  for(let index=lo;index<lifecycle.length;index++){const b=lifecycle[index];
   const touched=b.high>=p.low&&b.low<=p.high;
   if(touched&&!p.touchAt)p.touchAt=b.start;
   if(p.kind==='swing-high'&&b.high>p.high||p.kind==='swing-low'&&b.low<p.low){p.retired=true;p.fill=1;break;}
   if(p.kind==='fvg-up')p.fill=Math.max(p.fill,Math.min(1,Math.max(0,(p.high-b.low)/(p.high-p.low))));
   if(p.kind==='fvg-down')p.fill=Math.max(p.fill,Math.min(1,Math.max(0,(b.high-p.low)/(p.high-p.low))));
   if(p.fill>=1||touched){p.retired=true;break;}
  }
 }
 // A missing weekday interval cannot establish that a point stayed untouched.
 // D1 ranges cover older lifecycle gaps. For an intraday formation, its own
 // day's D1 range also contains pre-formation prices: require H4 evidence there.
 const h4Coverage=mergedCoverage(observed,at),allCoverage=mergedCoverage(lifecycle,at);
 const through=allCoverage.at(-1)?.[1]??at,session=options?.calendar==='fx'||d.some(b=>b.sessionId===FX_DAILY_SESSION);
 for(const p of points){
  if(p.retired)continue;
  const start=ms(p.confirmedAt),window=session?fxSessionWindow(fxSessionLabel(start)):{start:Math.floor(start/DAY)*DAY,end:Math.floor(start/DAY)*DAY+DAY};
  const initial=p.timeframe==='H4'&&start!==window.start?Math.min(window.end,through):start;
  p.lifecycleCoverage=covered(start,initial,h4Coverage,session,options?.calendar==='crypto')&&covered(initial,through,allCoverage,session,options?.calendar==='crypto')?'complete':'gap';
 }
 return points;
}
export function poiAtr(bars:PoiBar[],asOf:string){const rows=bars.filter(b=>closedPoiBar(b,'H4',asOf)).sort((a,b)=>a.start.localeCompare(b.start));if(rows.length<15)return null;return rows.slice(-14).reduce((sum,b,i)=>{const pc=rows[rows.length-15+i].close;return sum+Math.max(b.high-b.low,Math.abs(b.high-pc),Math.abs(b.low-pc));},0)/14||null;}
export function assessPoi(instrumentId:string,symbol:string,series:PoiSeries,asOf:string):PoiRow{
 const at=ms(asOf),h4=series.H4.filter(b=>eligiblePoiBar(b,'H4')&&ms(b.availableAt)<=at&&ms(b.start)<=at).sort((a,b)=>a.start.localeCompare(b.start)),d1=series.D1.filter(b=>eligiblePoiBar(b,'D1')&&ms(b.availableAt)<=at).sort((a,b)=>a.start.localeCompare(b.start));
 const latest=h4.at(-1),price=latest?.close??null,priceAt=series.h4CheckedAt,age=priceAt?(at-ms(priceAt))/60000:Infinity;
 const issues:string[]=[];if(!latest||d1.length<3||h4.length<15)issues.push('missing-history');
 if(age<0||age>POI_MAX_AGE_MINUTES||!latest||ms(latest.end)<=at-H4)issues.push('price-old');
 const atrH4=poiAtr(h4,asOf),all=detectPoi(h4,d1,asOf),unverified=all.filter(p=>!p.retired&&p.lifecycleCoverage==='gap'),active=all.filter(p=>!p.retired&&p.lifecycleCoverage!=='gap');
 if(unverified.length)issues.push('poi-lifecycle-gap');
 const h4Start=new Date(at);h4Start.setUTCFullYear(h4Start.getUTCFullYear()-policy.h4Years);const d1Start=new Date(at);d1Start.setUTCFullYear(d1Start.getUTCFullYear()-policy.d1Years);
 if(!h4[0]||ms(h4[0].start)>+h4Start+4*DAY||!d1[0]||ms(d1[0].start)>+d1Start+4*DAY)issues.push('partial-history');
 if(!series.d1CheckedAt||at-ms(series.d1CheckedAt)>36*3600000)issues.push('daily-check-old');
 for(const p of active){p.distance=price===null?null:Math.max(p.low-price,price-p.high,0);p.distanceAtr=p.distance!==null&&atrH4?p.distance/atrH4:null;p.location=p.distance===0&&p.low<p.high?'inside':p.distanceAtr!==null&&p.distanceAtr<=POI_NEAR_ATR?'near':p.distanceAtr!==null?'far':'unknown';}
 active.sort((a,b)=>(a.distanceAtr??Infinity)-(b.distanceAtr??Infinity)||b.confirmedAt.localeCompare(a.confirmedAt)||a.id.localeCompare(b.id));
 return {instrumentId,symbol,state:issues.includes('missing-history')?'missing':issues.includes('price-old')?'stale':issues.length?'partial':'current',price,priceAt,nextCheckAt:latest?new Date(ms(latest.end)+120000).toISOString():null,atrH4,points:active.slice(0,5),nearest:active[0]??null,activeCount:active.length,retiredCount:all.filter(p=>p.retired).length,unverifiedCount:unverified.length,news:null,newsStatus:'missing',coverage:{h4From:h4[0]?.start??null,d1From:d1[0]?.start??null,h4Bars:h4.length,d1Bars:d1.length,weeks:weeklyBars(d1,asOf).length},issues};
}

export function screeningPoint(row:PoiRow|null|undefined,now:string):PoiPoint|null{
 if(!row||!['current','partial'].includes(row.state)||!row.priceAt)return null;
 const age=ms(now)-ms(row.priceAt),barEnd=row.nextCheckAt?ms(row.nextCheckAt)-120000:NaN;
 if(!Number.isFinite(age)||age<0||age>POI_MAX_AGE_MINUTES*60000||!Number.isFinite(barEnd)||barEnd<=ms(now)-H4)return null;
 return row.points.find(p=>!p.retired&&p.lifecycleCoverage!=='gap'&&['inside','near'].includes(p.location)&&(!p.kind.startsWith('fvg-')||!p.touchAt&&p.fill===0))??null;
}
export const poiTag=(p:PoiPoint)=>p.kind==='swing-high'?'D1 swing high':p.kind==='swing-low'?'D1 swing low':p.timeframe+' FVG';
