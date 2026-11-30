// Daily-only closed-candle observations. No providers, trades or legacy engine.
import {createHash} from 'node:crypto';
import type {DailyAiLevel} from './daily-ai';
import type {PoiBar} from '../market/price-location';
import {buildPriceContext,priceContextSourceId,canonicalPriceEvidence,type PriceContext,type FvgInfo} from './daily-ai-price-context';
import {scenarioPredicates,scenarioObservation,type DailyScenario} from './daily-ai-scenario';
import {closedPoiBar,validPoiBar,eligiblePoiBar} from '../market/price-location';
import {smaRevisions,CRYPTO_SMA_SESSION} from '../fx-tracker/daily-sma';
import {fxDailyBars,FX_DAILY_SESSION} from '../market/utc-session';
import {nextFxH4Boundary,nextFxSessionLabel} from '../market/fx-session-clock.mjs';
export const DAILY_ZONES_VERSION='daily-ai-zones-v1';
type Tf='H4'|'D1';type Role='support'|'resistance';
export type Zone={id:string;kind:string;timeframe:Tf;low:number;high:number;role:Role;state:string;originAt:string;confirmedAt:string;brokenAt?:string;retestedAt?:string;provenance:{origin:PoiBar;confirmation:PoiBar;break?:PoiBar;retest?:PoiBar}};
export type ZoneLevel=Pick<Zone,'id'|'kind'|'timeframe'|'low'|'high'|'role'|'state'|'confirmedAt'|'brokenAt'|'retestedAt'>&{location:string;factId:string;fvg?:FvgInfo};
export type ZoneContext={version:string;meanTR14H4:number|null;H4:ZoneFrameContext;D1:ZoneFrameContext};
type ZoneFrameContext={structure:string;bars:number;from:string|null;recentBreaks:{direction:string;at:string;level:number}[];status:string;reason:string|null};
export type ZoneHistory={instrumentId:string;kind:string;H4:PoiBar[];D1:PoiBar[];error?:string};
const ms=Date.parse,overlap=(a:{low:number;high:number},b:{low:number;high:number})=>a.low<=b.high&&b.low<=a.high;
// Daily AI only: one H4 mean-TR scale for every supplied range. No legacy POI change.
export function dailyZoneLocation(low:number,high:number,close:number|null,scale:number|null):'inside'|'near'|'far'|'unknown'{
 if(typeof close!=='number'||![low,high,close].every(Number.isFinite)||low>high)return 'unknown';
 const distance=Math.max(low-close,close-high,0);if(distance===0)return 'inside';
 return typeof scale!=='number'||!Number.isFinite(scale)||scale<=0?'unknown':distance<=scale?'near':'far';
}
export function meanTR14(bars:PoiBar[],before=bars.length):number|null{if(before<15)return null;let total=0;for(let i=before-14;i<before;i++)total+=Math.max(bars[i].high-bars[i].low,Math.abs(bars[i].high-bars[i-1].close),Math.abs(bars[i].low-bars[i-1].close));return total>0?total/14:null;}
export function frameZones(instrumentId:string,timeframe:Tf,bars:PoiBar[],session:string){
 const highs:number[]=[],lows:number[]=[],zones:Zone[]=[],breaks:ZoneFrameContext['recentBreaks']=[];
 if(bars.length<20)return {zones,structure:'unknown',recentBreaks:breaks,bars:bars.length};
 for(let i=1;i+1<bars.length;i++){if(bars[i].high>bars[i-1].high&&bars[i].high>bars[i+1].high)highs.push(i);if(bars[i].low<bars[i-1].low&&bars[i].low<bars[i+1].low)lows.push(i);}
 function add(origin:number,confirmation:number,kind:string,low:number,high:number,role:Role){if(!(low<high))return;const id='zone-'+createHash('sha256').update(JSON.stringify([DAILY_ZONES_VERSION,instrumentId,timeframe,session,kind,bars[origin].start,low,high])).digest('hex').slice(0,24);zones.push({id,kind,timeframe,low,high,role,state:kind.startsWith('sr-')?'unbroken':'fresh',originAt:bars[origin].start,confirmedAt:bars[confirmation].end,provenance:{origin:bars[origin],confirmation:bars[confirmation],...(kind.endsWith('-ob')?{break:bars[confirmation]}:{})}});}
 for(const i of lows)add(i,i+1,'sr-support',bars[i].low,Math.min(bars[i].open,bars[i].close),'support');
 for(const i of highs)add(i,i+1,'sr-resistance',Math.max(bars[i].open,bars[i].close),bars[i].high,'resistance');
 for(let j=2;j<bars.length;j++)for(const direction of ['up','down']){
  const pivot=(direction==='up'?highs:lows).filter(i=>i+1<j).at(-1);if(pivot===undefined)continue;
  const b=bars[j],previous=bars[j-1],level=direction==='up'?bars[pivot].high:bars[pivot].low;
  if(!(direction==='up'?previous.close<=level&&b.close>level:previous.close>=level&&b.close<level))continue;
  breaks.push({direction,at:b.end,level});const tr=meanTR14(bars,j);if(!tr||Math.abs(b.close-b.open)<tr||(direction==='up'?b.close<=b.open:b.close>=b.open))continue;
  const origin=[j-1,j-2,j-3].filter(i=>i>=0).find(i=>direction==='up'?bars[i].close<bars[i].open:bars[i].close>bars[i].open);if(origin!==undefined)add(origin,j,direction==='up'?'bullish-ob':'bearish-ob',bars[origin].low,bars[origin].high,direction==='up'?'support':'resistance');
 }
 const surviving=zones.filter(z=>{const confirmation=bars.findIndex(b=>b.end===z.confirmedAt);let broken=false;
  for(let j=confirmation+1;j<bars.length;j++){const b=bars[j];if(!z.kind.startsWith('sr-')){if(z.role==='support'?b.close<z.low:b.close>z.high)return false;if(overlap(z,b)){z.state='tested';z.provenance.retest??=b;}}
   else if(!broken){if(z.role==='support'?b.close<z.low:b.close>z.high){broken=true;z.role=z.role==='support'?'resistance':'support';z.state='broken-awaiting-retest';z.brokenAt=b.end;z.provenance.break=b;}}
   else{if(z.role==='support'?b.close<z.low:b.close>z.high)return false;if(overlap(z,b)&&(z.role==='support'?b.close>z.high:b.close<z.low)){z.state='retest-observed';if(!z.retestedAt){z.retestedAt=b.end;z.provenance.retest=b;}}}
  }return true;
 });
 let structure='unknown';if(highs.length>=2&&lows.length>=2){const [a,b]=highs.slice(-2),[c,d]=lows.slice(-2);structure=bars[b].high>bars[a].high&&bars[d].low>bars[c].low?'up':bars[b].high<bars[a].high&&bars[d].low<bars[c].low?'down':'mixed';}
 return {zones:surviving,structure,recentBreaks:breaks.filter(b=>ms(b.at)>=ms(bars[Math.max(0,bars.length-5)].end)),bars:bars.length};
}
// Select revisions first; a conflicting or forming interval creates a gap, never
// a synthetic replacement. Only the latest contiguous segment is usable.
export function zoneWindow(rows:PoiBar[],tf:Tf,cutoff:string,session:string,current:{status:string;closedAt:string|null;close:number|null;session?:string}|null,max:number){
 if(current?.status!=='current'||!current.closedAt||current.session&&current.session!==session)return [];
 const crypto=session===CRYPTO_SMA_SESSION,interval=tf==='H4'?14400000:86400000;
 const selected=smaRevisions(rows,cutoff).filter(b=>{if(b.sessionId&&b.sessionId!==session)return false;if(crypto)return validPoiBar(b)&&ms(b.start)%interval===0&&ms(b.end)-ms(b.start)===interval&&ms(b.end)<=ms(b.collectedAt??b.availableAt)&&ms(b.end)<=ms(cutoff);return closedPoiBar(b,tf,cutoff)&&(tf!=='H4'||nextFxH4Boundary(ms(b.start)-1)===ms(b.start));});
 if(!selected.length||ms(selected.at(-1)!.end)!==ms(current.closedAt)||selected.at(-1)!.close!==current.close)return [];
 let first=selected.length-1;while(first>0){const a=selected[first-1],b=selected[first],adjacent=crypto?ms(a.end)===ms(b.start):tf==='H4'?nextFxH4Boundary(ms(a.start)+14399999)===ms(b.start):!!a.sessionDate&&b.sessionDate===nextFxSessionLabel(a.sessionDate);if(!adjacent)break;first--;}
 return selected.slice(Math.max(first,selected.length-max));
}
export function deriveDailyZones(record:ZoneHistory,price:Record<string,{status:string;closedAt:string|null;close:number|null;session:string}|null>,cutoff:string){
 const crypto=record.kind==='crypto',session=crypto?CRYPTO_SMA_SESSION:FX_DAILY_SESSION,native=smaRevisions(record.H4,cutoff).filter(b=>!b.sessionId||b.sessionId===session);
 const history={H4:zoneWindow(record.H4,'H4',cutoff,session,price.H4,120),D1:record.instrumentId==='xau-usd'?[]:zoneWindow(crypto?record.D1:fxDailyBars(native,cutoff),'D1',cutoff,session,price.D1,60)};
 const frames={H4:frameZones(record.instrumentId,'H4',history.H4,session),D1:frameZones(record.instrumentId,'D1',history.D1,session)},scale=meanTR14(history.H4),P=price.H4?.status==='current'?price.H4.close:null;
 const candidates=P===null?[]:[...frames.D1.zones,...frames.H4.zones].map(z=>{const distance=Math.max(z.low-P,P-z.high,0);return {...z,distanceTR:scale?distance/scale:null,location:dailyZoneLocation(z.low,z.high,P,scale)};}).filter(z=>z.location==='inside'||z.distanceTR!==null&&z.distanceTR<=3);
 const compare=(a:typeof candidates[number],b:typeof candidates[number])=>(a.distanceTR??Infinity)-(b.distanceTR??Infinity)||(a.timeframe===b.timeframe?0:a.timeframe==='D1'?-1:1)||Number(!a.kind.endsWith('-ob'))-Number(!b.kind.endsWith('-ob'))||b.confirmedAt.localeCompare(a.confirmedAt)||a.id.localeCompare(b.id);
 const selected=(['support','resistance'] as const).flatMap(role=>candidates.filter(z=>z.role===role).sort(compare).slice(0,1)).sort(compare),context:ZoneContext={version:DAILY_ZONES_VERSION,meanTR14H4:scale,H4:{} as ZoneFrameContext,D1:{} as ZoneFrameContext};
 for(const tf of ['H4','D1'] as const){const bars=history[tf],status=bars.length<20?'unavailable':bars.length<(tf==='H4'?120:60)?'limited':'available';context[tf]={structure:frames[tf].structure,bars:bars.length,from:bars[0]?.start??null,recentBreaks:frames[tf].recentBreaks,status,reason:status==='unavailable'?(record.instrumentId==='xau-usd'&&tf==='D1'?'Gold D1 deferred':record.error??'Need20 contiguous current closed candles; available '+bars.length):status==='limited'?'Limited actual history window':null};}
 const participating=[...history.H4,...history.D1,...(crypto?[]:native.filter(b=>history.D1.some(d=>ms(b.start)>=ms(d.start)&&ms(b.end)<=ms(d.end))))];
 const availableAt=participating.length?participating.map(b=>b.availableAt).sort((a,b)=>ms(a)-ms(b)||((a.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0')).localeCompare((b.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0'))).at(-1)!:null;
 const observed=native.filter(b=>history.H4.length&&ms(b.start)>=ms(history.H4.at(-1)!.end)&&ms(b.end)>ms(b.collectedAt??b.availableAt)&&ms(b.start)<=ms(cutoff)&&(crypto?ms(b.start)%14400000===0&&ms(b.end)-ms(b.start)===14400000:eligiblePoiBar(b,'H4')&&nextFxH4Boundary(ms(b.start)-1)===ms(b.start)));
 const additional=buildPriceContext({instrumentId:record.instrumentId,kind:record.kind,session,cutoff,evidence:{...history,observed},zones:[...frames.D1.zones,...frames.H4.zones],price:P});
 const priceAvailableAt=[...participating,...observed].map(b=>b.availableAt).sort((a,b)=>ms(a)-ms(b)||((a.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0')).localeCompare((b.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0'))).at(-1)??null;
 return {context,zones:selected,history,session,availableAt,priceContext:additional.context,fvgZones:additional.fvgZones,priceAvailableAt};
}

export type ShortRoomAssessment={status:'found'|'not-found-in-window'|'history-unavailable';factId:string|null;exception:boolean;originalDisposition:string;effectiveDisposition:string;downgraded:boolean;reason:string};
// Recompute from the saved source candles, not a model claim or cached boolean.
// This is invoked only when accepting a NEW response, never by history/GET.
export function assessShortRoom(entry:{instrumentId:string;direction:string;disposition:string;scenario?:DailyScenario|null;evidenceIssues?:{path:string}[]},host:{priceContext?:PriceContext;price:Record<string,{status:string;closedAt:string|null;close:number|null;session:string}|null>;levels:DailyAiLevel[];dataEligibility:string},sources:Record<string,unknown>,cutoff:string):ShortRoomAssessment|undefined{
 if(entry.direction!=='down')return;
 const ctx=host.priceContext;let status:ShortRoomAssessment['status']='history-unavailable',exception=false;
 if(ctx&&ctx.instrumentId===entry.instrumentId&&ctx.knowledgeCutoff===cutoff&&ctx.factId&&sources[ctx.factId])try{
  const session=ctx.kind==='crypto'?CRYPTO_SMA_SESSION:FX_DAILY_SESSION,e=ctx.evidence,H4=zoneWindow(e.H4,'H4',cutoff,session,host.price.H4,120),D1=zoneWindow(e.D1,'D1',cutoff,session,host.price.D1,60);
  if(ctx.session!==session||JSON.stringify(H4)!==JSON.stringify(e.H4)||JSON.stringify(D1)!==JSON.stringify(e.D1))throw Error('Unverified context window');
  const crypto=ctx.kind==='crypto',observed=smaRevisions(e.observed,cutoff).filter(b=>(!b.sessionId||b.sessionId===session)&&!!H4.length&&ms(b.start)>=ms(H4.at(-1)!.end)&&ms(b.end)>ms(b.collectedAt??b.availableAt)&&ms(b.start)<=ms(cutoff)&&(crypto?ms(b.start)%14400000===0&&ms(b.end)-ms(b.start)===14400000:eligiblePoiBar(b,'H4')&&nextFxH4Boundary(ms(b.start)-1)===ms(b.start)));
  if(JSON.stringify(observed)!==JSON.stringify(e.observed))throw Error('Unverified lifecycle observations');
  const all=[...frameZones(entry.instrumentId,'H4',H4,session).zones,...frameZones(entry.instrumentId,'D1',D1,session).zones],rebuilt=buildPriceContext({instrumentId:entry.instrumentId,kind:ctx.kind,session,cutoff,evidence:{H4,D1,observed},zones:all,price:host.price.H4?.close??null}),same=(a:unknown,b:unknown)=>JSON.stringify(canonicalPriceEvidence(a))===JSON.stringify(canonicalPriceEvidence(b));
  if(ctx.factId!==priceContextSourceId(rebuilt.context,rebuilt.fvgZones,ctx.availableAt??null))throw Error('Foreign/unbound price context source');
  if(!same(ctx.supportBelow,rebuilt.context.supportBelow))throw Error('Support evidence mismatch');status=ctx.supportBelow.status;
  const primary=host.levels.find(z=>z.id===entry.scenario?.zoneId),resistance=all.find(z=>z.id===entry.scenario?.zoneId),primaryMatches=!!primary&&'low'in primary&&!!resistance&&['low','high','role','kind','timeframe','confirmedAt'].every(k=>primary[k as keyof typeof primary]===resistance[k as keyof Zone]);
  const c=rebuilt.context.confluence,fvg=rebuilt.fvgZones.find(z=>z.id===c.fvgId),saved=fvg&&host.levels.find(z=>z.id===fvg.id);
  exception=!entry.evidenceIssues?.some(i=>i.path==='thesis'||i.path==='scenarioNote'||i.path.startsWith('reasons.')||i.path==='poi.'+entry.scenario?.zoneId)&&status!=='found'&&c.status==='confirmed'&&same(ctx.fibonacci.down,rebuilt.context.fibonacci.down)&&same(ctx.confluence,c)&&same(ctx.fvg,rebuilt.context.fvg)&&!!saved&&'low'in saved&&saved.kind==='fvg-down'&&saved.role==='resistance'&&saved.timeframe==='H4'&&saved.confirmedAt===fvg!.confirmedAt&&saved.state==='untouched'&&saved.low===fvg!.low&&saved.high===fvg!.high&&same(saved.fvg,fvg!.fvg)&&saved.factId===ctx.factId&&!!entry.scenario&&(entry.scenario.zoneId===c.fvgId||c.resistanceIds.includes(entry.scenario.zoneId)&&primaryMatches)&&host.dataEligibility!=='excluded'&&scenarioPredicates(entry.scenario,{direction:'down'},host).length===0&&!['unavailable','invalidated'].includes(scenarioObservation(entry.scenario,{direction:'down'},host));
 }catch{/* An invalid optional calculation never manufactures room or a confluence. */}
 const downgraded=entry.disposition==='interesting'&&status!=='found'&&!exception;
 return {status,factId:ctx?.factId&&sources[ctx.factId]?ctx.factId:null,exception,originalDisposition:entry.disposition,effectiveDisposition:downgraded?'watch':entry.disposition,downgraded,reason:status==='found'?'historical-sr-support-found':exception?'unknown-short-room-confirmed-sr-fvg-fib50-confluence':'unknown-short-room-no-confirmed-confluence'};
}
