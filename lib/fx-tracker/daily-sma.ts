import {XAU_D1_SESSION,xauDay,xauDayWindow} from '../market/xau-session';
import {closedPoiBar,validPoiBar,type PoiBar} from '../market/price-location';
import {fxDailyBars,FX_DAILY_SESSION} from '../market/utc-session';
import {nextFxH4Boundary,fxSessionLabel,fxSessionWindow,shiftSessionLabel,sessionWeekday,nextFxSessionLabel} from '../market/fx-session-clock.mjs';
import {calendarSlots,calendarIdentity,expectedCalendarClose,type SmaCalendar} from './sma-calendar';
export const DAILY_SMA_VERSION='daily-sma20-v1';
export const CRYPTO_SMA_SESSION='crypto-utc-24x7-v1';
export type SmaTf='H4'|'D1';
export type SmaBias='Long'|'Short'|'Sideways';
export type SmaCross={direction:'up'|'down';closedAt:string;previousClose:number;previousSma:number};
export type SmaFrame={timeframe:SmaTf;cutoff:string;calculatedAt:string;session:string;calendar?:SmaCalendar;status:'available'|'unavailable';reason:string|null;bars:PoiBar[];closeAt:string|null;close:number|null;sma:number|null;bias:SmaBias|null;cross:SmaCross|null};
export type SmaDataStatus='updated'|'partial'|'retained'|'unconfigured';
export type DailySmaState={version:typeof DAILY_SMA_VERSION;instrumentId:string;attempt:{cutoff:string;calculatedAt:string;finishedAt?:string|null;jobId?:string;dataStatus?:SmaDataStatus;sourceErrors?:string[];H4:SmaFrame;D1:SmaFrame};accepted:Partial<Record<SmaTf,SmaFrame>>};
export type DailySmaBoard=Record<string,DailySmaState>;
const H4=14400000,DAY=86400000,ms=Date.parse,iso=(v:number)=>new Date(v).toISOString();
export function expectedSmaClose(tf:SmaTf,at:string,session=FX_DAILY_SESSION,calendar?:SmaCalendar):string{
 const t=ms(at);if(!Number.isFinite(t))throw Error('Invalid SMA cutoff');
 if(session===XAU_D1_SESSION){if(tf!=='D1')throw Error('XAU D1 session only');return iso(xauDayWindow(xauDay(t)).start);}
 if(session.startsWith('calendar:')){if(!calendar||session!=='calendar:'+calendar.id)throw Error('Session calendar binding missing');const close=expectedCalendarClose(calendar,tf,at);if(!close)throw Error('Expected session close unavailable');return close;}
 if(session===CRYPTO_SMA_SESSION)return iso(Math.floor(t/(tf==='H4'?H4:DAY))*(tf==='H4'?H4:DAY));
 if(tf==='H4'){let start=nextFxH4Boundary(t-8*DAY),last:number|null=null;while(start!==null&&start+H4<=t){last=start+H4;start=nextFxH4Boundary(start);}if(last!==null)return iso(last);}
 else if(session===FX_DAILY_SESSION){let label=fxSessionLabel(t);for(let i=0;i<10;i++,label=shiftSessionLabel(label,-1)!){const w=fxSessionWindow(label);if(![0,6].includes(sessionWeekday(label))&&w.end<=t)return iso(w.end);}}
 else {let end=Math.floor(t/DAY)*DAY;while([0,6].includes(new Date(end-DAY).getUTCDay()))end-=DAY;return iso(end);}
 throw Error('Expected SMA close unavailable');
}
// Latest revision known by cutoff; a forming snapshot never becomes final merely
// because time passed. Ambiguous equal-time revisions remove that source interval.
export function smaRevisions(rows:PoiBar[],cutoff:string){
 const groups=new Map<string,PoiBar[]>();for(const b of rows){if(!Number.isFinite(ms(b.availableAt))||!Number.isFinite(ms(b.collectedAt??b.availableAt))||Math.max(ms(b.availableAt),ms(b.collectedAt??b.availableAt))>ms(cutoff))continue;const group=groups.get(b.start)??[];group.push(b);groups.set(b.start,group);}
 return [...groups.values()].flatMap(group=>{group.sort((a,b)=>ms(b.collectedAt??b.availableAt)-ms(a.collectedAt??a.availableAt)||ms(b.availableAt)-ms(a.availableAt)||a.id.localeCompare(b.id));const b=group[0],peers=group.filter(p=>ms(p.collectedAt??p.availableAt)===ms(b.collectedAt??b.availableAt)&&ms(p.availableAt)===ms(b.availableAt));return validPoiBar(b)&&!peers.some(p=>['open','high','low','close','end'].some(k=>p[k as keyof PoiBar]!==b[k as keyof PoiBar]))?[b]:[];}).sort((a,b)=>ms(a.start)-ms(b.start));
}
function adjacent(a:PoiBar,b:PoiBar,tf:SmaTf,session:string,calendar?:SmaCalendar,at=b.availableAt){
 if(session.startsWith('calendar:')){if(!calendar)return false;const slots=calendarSlots(calendar,tf,at),index=slots.findIndex(s=>s.start===a.start&&s.end===a.end);return index>=0&&slots[index+1]?.start===b.start&&slots[index+1]?.end===b.end;}
 if(session===XAU_D1_SESSION)return ms(b.start)===ms(a.end);
 if(session===CRYPTO_SMA_SESSION)return ms(b.start)===ms(a.end);
 if(tf==='H4')return ms(b.start)===nextFxH4Boundary(ms(a.start)+H4-1);
 if(session===FX_DAILY_SESSION)return !!a.sessionDate&&b.sessionDate===nextFxSessionLabel(a.sessionDate);
 let next=ms(a.start)+DAY;while([0,6].includes(new Date(next).getUTCDay()))next+=DAY;return ms(b.start)===next;
}
const mean=(bars:PoiBar[])=>{let sum=0,correction=0;for(const b of bars){const value=b.close-correction,next=sum+value;correction=(next-sum)-value;sum=next;}return sum/20;};
export function hasSmaCrossHistory(frame:SmaFrame){return frame.status==='available'&&frame.bars.length===21&&frame.bars.every((b,i)=>i===0||adjacent(frame.bars[i-1],b,'H4',frame.session,frame.calendar,frame.cutoff));}
export function calculateSmaFrame(rows:PoiBar[],timeframe:SmaTf,cutoff:string,calculatedAt=cutoff,session=FX_DAILY_SESSION,calendar?:SmaCalendar):SmaFrame{
 let slots:ReturnType<typeof calendarSlots>|undefined,calendarError:string|undefined;
 if(session.startsWith('calendar:')){try{if(!calendar||session!=='calendar:'+calendar.id)throw Error('Session calendar binding missing');slots=calendarSlots(calendar,timeframe,cutoff);}catch(e){calendarError=e instanceof Error?e.message:'Session calendar unavailable';}}
 const selected=smaRevisions(rows,cutoff).filter(b=>session===XAU_D1_SESSION?
  timeframe==='D1'&&b.sessionId===XAU_D1_SESSION&&(()=>{const w=xauDayWindow(xauDay(ms(b.start)));return ms(b.start)===w.start&&ms(b.end)===w.end&&ms(b.end)<=ms(b.collectedAt??b.availableAt)&&ms(b.end)<=ms(cutoff);})():session.startsWith('calendar:')?
  !!slots?.some(s=>s.start===b.start&&s.end===b.end)&&ms(b.end)<=ms(b.collectedAt??b.availableAt):session===CRYPTO_SMA_SESSION?
  validPoiBar(b)&&ms(b.start)%(timeframe==='H4'?H4:DAY)===0&&ms(b.end)-ms(b.start)===(timeframe==='H4'?H4:DAY)&&ms(b.end)<=ms(b.collectedAt??b.availableAt)&&ms(b.end)<=ms(cutoff):
  closedPoiBar(b,timeframe,cutoff)&&ms(b.end)<=ms(cutoff)&&(timeframe!=='H4'||nextFxH4Boundary(ms(b.start)-1)===ms(b.start))).slice(-21);
 const frame:SmaFrame={timeframe,cutoff,calculatedAt,session,...(calendar?{calendar}:{}),status:'unavailable',reason:null,bars:selected,closeAt:selected.at(-1)?.end??null,close:selected.at(-1)?.close??null,sma:null,bias:null,cross:null};
 if(calendarError){frame.reason=calendarError;return frame;}
 const window=selected.slice(-20);if(window.length<20){frame.reason='Need 20 closed candles; available '+window.length;return frame;}
 if(ms(frame.closeAt!)!==ms(expectedSmaClose(timeframe,cutoff,session,calendar))){frame.reason='Latest expected closed candle missing';return frame;}
 if(window.some((b,i)=>i>0&&!adjacent(window[i-1],b,timeframe,session,calendar,cutoff))){frame.reason='Gap in the 20-candle window';return frame;}
 frame.status='available';frame.sma=mean(window);frame.bias=frame.close!>frame.sma?'Long':frame.close!<frame.sma?'Short':'Sideways';
 if(timeframe==='H4'&&selected.length===21&&adjacent(selected[0],selected[1],timeframe,session,calendar,cutoff)){
  const previous=selected.slice(0,20),previousSma=mean(previous),previousClose=previous.at(-1)!.close;
  const direction=previousClose<previousSma&&frame.close!>frame.sma?'up':previousClose>previousSma&&frame.close!<frame.sma?'down':null;
  if(direction)frame.cross={direction,closedAt:frame.closeAt!,previousClose,previousSma};
 }
 return frame;
}
export function calculateDailySma(instrumentId:string,h4:PoiBar[],d1:PoiBar[],isFx:boolean,cutoff:string,calculatedAt=cutoff,isCrypto=false):DailySmaState{
 const selected=smaRevisions(h4,cutoff),session=isCrypto?CRYPTO_SMA_SESSION:isFx?FX_DAILY_SESSION:instrumentId==='xau-usd'?XAU_D1_SESSION:'provider-utc-business-day';
 const H4Frame=calculateSmaFrame(selected,'H4',cutoff,calculatedAt,isCrypto?CRYPTO_SMA_SESSION:FX_DAILY_SESSION),D1Frame=calculateSmaFrame(isFx?fxDailyBars(selected,cutoff):d1,'D1',cutoff,calculatedAt,session);
 return {version:DAILY_SMA_VERSION,instrumentId,attempt:{cutoff,calculatedAt,H4:H4Frame,D1:D1Frame},accepted:Object.fromEntries([H4Frame,D1Frame].filter(f=>f.status==='available').map(f=>[f.timeframe,f]))};
}
export function validSmaFrame(frame:SmaFrame|undefined,tf:SmaTf){
 if(!frame||frame.status!=='available'||frame.timeframe!==tf)return false;
 try{const next=calculateSmaFrame(frame.bars,tf,frame.cutoff,frame.calculatedAt,frame.session,frame.calendar);return next.status==='available'&&['closeAt','close','sma','bias','cross'].every(k=>k==='cross'?['direction','closedAt','previousClose','previousSma'].every(key=>next.cross?.[key as keyof SmaCross]===frame.cross?.[key as keyof SmaCross]):next[k as keyof SmaFrame]===frame[k as keyof SmaFrame]);}catch{return false;}
}
export function visibleSmaFrame(state:DailySmaState|undefined,tf:SmaTf){const f=state?.version===DAILY_SMA_VERSION?state.accepted?.[tf]:undefined;return (!f?.calendar||f.calendar.instrumentId===state?.instrumentId)&&validSmaFrame(f,tf)?f!:null;}
export function currentSmaCross(state:DailySmaState|undefined,now:string){const f=visibleSmaFrame(state,'H4');try{return f?.cross&&ms(f.closeAt!)===ms(expectedSmaClose('H4',now,f.session,f.calendar))&&ms(f.cutoff)<=ms(now)?f.cross:null;}catch{return null;}}
export const smaNumber=(value:number)=>value.toLocaleString('en-GB',{useGrouping:false,maximumFractionDigits:3});
const exactWindow=(f:SmaFrame)=>JSON.stringify([f.session,f.calendar?calendarIdentity(f.calendar):null,f.bars.map(b=>[b.id,b.inputId,b.start,b.end,b.open,b.high,b.low,b.close,b.availableAt,b.collectedAt,b.sessionId,b.sessionDate])]);
export function retainDailySma(previous:DailySmaState|undefined,next:DailySmaState){
 const accepted:DailySmaState['accepted']={};for(const tf of ['H4','D1'] as const){const old=visibleSmaFrame(previous,tf),candidate=visibleSmaFrame(next,tf);const chosen=candidate&&(!old||ms(candidate.closeAt!)>=ms(old.closeAt!)&&ms(candidate.cutoff)>=ms(old.cutoff)&&exactWindow(candidate)!==exactWindow(old))?candidate:old;if(chosen)accepted[tf]=chosen;}return {...next,accepted};
}
