// Calibration only. Nothing in the production Daily imports this module.
import {createHash} from 'node:crypto';
import {closedPoiBar,eligiblePoiBar,validPoiBar,type PoiBar} from '../market/price-location';
import {FX_DAILY_SESSION,nextFxSessionLabel,nextFxH4Boundary} from '../market/fx-session-clock.mjs';
import {fxDailyBars} from '../market/utc-session';

export const DETECTOR_VERSION='daily-scenario-detectors-v1';
export const CALIBRATION_VARIANTS=[
 {id:'A',label:'1 ATR / 60%',atrPeriod:14,impulseAtr:1,bodyFraction:.6,swingAtr:1,departureBars:2},
 {id:'B',label:'0.75 ATR / 50%',atrPeriod:14,impulseAtr:.75,bodyFraction:.5,swingAtr:.75,departureBars:2},
] as const;
export type CalibrationVariant=typeof CALIBRATION_VARIANTS[number];
export type Timeframe='H4'|'D1';
export type ScenarioBar=PoiBar;
type EvidenceBar=Pick<ScenarioBar,'id'|'start'|'end'|'open'|'high'|'low'|'close'|'availableAt'|'collectedAt'|'inputId'>;
export type Formation={
 id:string;sourceRevision:string;instrumentId:string;timeframe:Timeframe;
 kind:'swing-high'|'swing-low'|'fvg-up'|'fvg-down';low:number;high:number;
 formedAt:string;confirmedAt:string;knownAt:string;atr:number;movementAtr:number;bodyFraction:number|null;
 evidence:EvidenceBar[];formationBarIds:string[];atrBarIds:string[];
};
export type DetectedZone={formation:Formation;qualification:{variant:string;reason:string};
 lifecycle:{state:'untouched'|'touched'|'unknown';checkedThrough:string;gaps:[string,string][];
 unobservedCrossing:null|{barId:string;barStart:string};
 firstObservedTouch:null|{barId:string;barStart:string;observedThrough:string;knownAt:string;earlierCoverageComplete:boolean}}};
const stamp=Date.parse,H4=14400000;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const evidence=(b:ScenarioBar):EvidenceBar=>Object.fromEntries(['id','start','end','open','high','low','close','availableAt','collectedAt','inputId'].filter(k=>b[k as keyof ScenarioBar]!==undefined).map(k=>[k,b[k as keyof ScenarioBar]])) as EvidenceBar;
export const knownBar=(b:ScenarioBar)=>Math.max(stamp(b.availableAt),stamp(b.collectedAt??b.availableAt));

// Select the actually known revision, not today's latest revision for an old cutoff.
// Ambiguous equal-time source rows fail closed. IDs remain separate from revisions.
export function selectScenarioRevisions(input:ScenarioBar[],cutoff:string){
 const groups=new Map<string,ScenarioBar[]>(),issues:string[]=[];
 for(const b of input){if(!Number.isFinite(knownBar(b))||knownBar(b)>stamp(cutoff))continue;const rows=groups.get(b.start)??[];rows.push(b);groups.set(b.start,rows);}
 const bars:ScenarioBar[]=[];
 for(const [start,rows] of groups){
  rows.sort((a,b)=>stamp(b.collectedAt??b.availableAt)-stamp(a.collectedAt??a.availableAt)||stamp(b.availableAt)-stamp(a.availableAt)||a.id.localeCompare(b.id));
  const best=rows[0],peers=rows.filter(b=>b.collectedAt===best.collectedAt&&b.availableAt===best.availableAt);
  if(!validPoiBar(best)){issues.push('invalid-source-row:'+start);continue;}
  if(peers.some(b=>['open','high','low','close','end'].some(k=>b[k as keyof ScenarioBar]!==best[k as keyof ScenarioBar]))){issues.push('conflicting-source-row:'+start);continue;}
  bars.push(best);
 }
 return {bars:bars.sort((a,b)=>stamp(a.start)-stamp(b.start)),issues};
}
export function scenarioSeries(revisions:ScenarioBar[],knowledgeCutoff:string){
 const selected=selectScenarioRevisions(revisions,knowledgeCutoff);
 return {H4:selected.bars,D1:fxDailyBars(selected.bars,knowledgeCutoff),issues:selected.issues};
}
const nextH4Cache=new Map<number,number|null>();
function nextH4(start:number){if(!nextH4Cache.has(start))nextH4Cache.set(start,nextFxH4Boundary(start+H4-1));return nextH4Cache.get(start);}
function adjacent(a:ScenarioBar,b:ScenarioBar,tf:Timeframe,formation=false){
 if(tf==='D1')return a.sessionId===FX_DAILY_SESSION&&b.sessionId===FX_DAILY_SESSION&&!!a.sessionDate&&b.sessionDate===nextFxSessionLabel(a.sessionDate);
 return stamp(b.start)===(formation?stamp(a.start)+H4:nextH4(stamp(a.start)));
}
export function precedingAtr(bars:ScenarioBar[],pivot:number,tf:Timeframe,period=14){
 if(pivot<period+1)return null;
 const inputs=bars.slice(pivot-period-1,pivot);
 if(inputs.some((b,i)=>i>0&&!adjacent(inputs[i-1],b,tf)))return null;
 const value=inputs.slice(1).reduce((n,b,i)=>n+Math.max(b.high-b.low,Math.abs(b.high-inputs[i].close),Math.abs(b.low-inputs[i].close)),0)/period;
 return value>0?{value,inputs}:null;
}
// A gap is harmless only if it contains no scheduled native H4 trading interval.
function tradingGap(start:number,end:number){
 if(end<=start)return false;
 const candidate=nextFxH4Boundary(start-H4);
 return candidate!==null&&candidate<end&&candidate+H4>start;
}
function lifecycleCoverage(input:ScenarioBar[],through:string,knowledgeCutoff:string){
 const end=stamp(through),observed:{bar:ScenarioBar;from:number;to:number}[]=[];
 for(const b of input){
  if(!eligiblePoiBar(b,'H4')||knownBar(b)>stamp(knowledgeCutoff)||stamp(b.start)>=end)continue;
  const collected=stamp(b.collectedAt??b.availableAt),closed=stamp(b.end)<=collected;
  // A final range from a later acquisition cannot reveal a partial earlier candle.
  if(stamp(b.end)>end&&collected>end)continue;
  const to=Math.min(stamp(b.end),collected,end);
  if(to>stamp(b.start)&&(closed||collected<=end))observed.push({bar:b,from:stamp(b.start),to});
 }
 observed.sort((a,b)=>a.from-b.from);
 const merged:[number,number][]=[];
 for(const b of observed){const last=merged.at(-1);if(last&&b.from<=last[1])last[1]=Math.max(last[1],b.to);else merged.push([b.from,b.to]);}
 const gaps:[number,number][]=[];
 for(let i=0;i<merged.length;i++){const finish=merged[i+1]?.[0]??end;if(tradingGap(merged[i][1],finish))gaps.push([merged[i][1],finish]);}
 const uncovered=(from:number,to:number)=>{
  const result=gaps.filter(([a,b])=>b>from&&a<to).map(([a,b])=>[Math.max(a,from),Math.min(b,to)] as [number,number]);
  if(!merged.length||from<merged[0][0]){const finish=Math.min(to,merged[0]?.[0]??to);if(tradingGap(from,finish))result.unshift([from,finish]);}
  return result;
 };
 return {observed,uncovered};
}
export function structuralState(zones:DetectedZone[]){
 const ordered=zones.map(z=>z.formation).filter(p=>p.kind.startsWith('swing-')).sort((a,b)=>stamp(a.formedAt)-stamp(b.formedAt)||a.id.localeCompare(b.id));
 const highs=ordered.filter(p=>p.kind==='swing-high').slice(-2),lows=ordered.filter(p=>p.kind==='swing-low').slice(-2);
 const state=highs.length<2||lows.length<2?'insufficient':highs[1].high>highs[0].high&&lows[1].low>lows[0].low?'up':highs[1].high<highs[0].high&&lows[1].low<lows[0].low?'down':'mixed';
 return {state,highs:highs.map(p=>({id:p.id,price:p.high,formedAt:p.formedAt})),lows:lows.map(p=>({id:p.id,price:p.low,formedAt:p.formedAt}))};
}
export function detectScenario(input:{instrumentId:string;timeframe:Timeframe;bars:ScenarioBar[];lifecycleBars:ScenarioBar[];priceThrough:string;knowledgeCutoff:string;variant:CalibrationVariant;qualityIssues?:string[]}){
 const {instrumentId,timeframe:tf,priceThrough,knowledgeCutoff,variant:v}=input;
 if(!Number.isFinite(stamp(priceThrough))||!Number.isFinite(stamp(knowledgeCutoff)))throw Error('Invalid detector cutoff');
 const selected=selectScenarioRevisions(input.bars,knowledgeCutoff),issues=[...selected.issues,...(input.qualityIssues??[])];
 const bars=selected.bars.filter(b=>closedPoiBar(b,tf,knowledgeCutoff)&&stamp(b.end)<=stamp(priceThrough));
 if(selected.issues.some(s=>s.startsWith('invalid-source-row:')))issues.push('invalid-source-bars');
 const ineligible=selected.bars.filter(b=>!eligiblePoiBar(b,tf)).length;
 if(ineligible)issues.push('excluded-ineligible-bars:'+ineligible);
 const lifecycle=selectScenarioRevisions(input.lifecycleBars,knowledgeCutoff),coverage=lifecycleCoverage(lifecycle.bars,priceThrough,knowledgeCutoff);
 issues.push(...lifecycle.issues);
 const zones:DetectedZone[]=[];
 const add=(i:number,kind:Formation['kind'],low:number,high:number,formationBars:ScenarioBar[],atr:NonNullable<ReturnType<typeof precedingAtr>>,movementAtr:number,bodyFraction:number|null)=>{
  const all=[...new Map([...atr.inputs,...formationBars].map(b=>[b.id,b])).values()];
  const confirmedAt=new Date(stamp(formationBars.at(-1)!.end)).toISOString(),formedAt=new Date(stamp(bars[i].start)).toISOString();
  const f:Formation={id:[DETECTOR_VERSION,instrumentId,tf,kind,formedAt].join(':'),sourceRevision:hash(all.map(evidence)),instrumentId,timeframe:tf,kind,low,high,formedAt,confirmedAt,knownAt:new Date(Math.max(stamp(confirmedAt),...all.map(knownBar))).toISOString(),atr:atr.value,movementAtr,bodyFraction,evidence:all.map(evidence),formationBarIds:formationBars.map(b=>b.id),atrBarIds:atr.inputs.map(b=>b.id)};
  // A swing may already be touched in its fixed confirmation window. Preserve
  // the formation but never introduce it as a new untouched level afterwards.
  const start=kind.startsWith('swing-')?stamp(bars[i].end):stamp(confirmedAt);
  const touch=coverage.observed.find(b=>b.from>=start&&b.bar.high>=low&&b.bar.low<=high);
  const crossed=coverage.observed.find(b=>b.from>=start&&(['fvg-up','swing-low'].includes(kind)?b.bar.high<low:b.bar.low>high));
  const gaps=coverage.uncovered(start,stamp(priceThrough));
  zones.push({formation:f,qualification:{variant:v.id,reason:kind.startsWith('fvg-')?'strict 3-candle wick gap; middle body in gap direction; prior ATR and body/range pass':'strict 1-left/1-right pivot; one of next 2 closes departs from extreme; no opposite-swing break required'},lifecycle:{state:touch?'touched':gaps.length||crossed||input.qualityIssues?.length?'unknown':'untouched',checkedThrough:priceThrough,gaps:gaps.map(([a,b])=>[new Date(a).toISOString(),new Date(b).toISOString()]),unobservedCrossing:crossed?{barId:crossed.bar.id,barStart:crossed.bar.start}:null,firstObservedTouch:touch?{barId:touch.bar.id,barStart:touch.bar.start,observedThrough:new Date(touch.to).toISOString(),knownAt:new Date(knownBar(touch.bar)).toISOString(),earlierCoverageComplete:!input.qualityIssues?.length&&coverage.uncovered(start,touch.from).length===0&&(!crossed||crossed.from>=touch.from)}:null}});
 };
 for(let i=1;i<bars.length;i++){
  const b=bars[i],atr=precedingAtr(bars,i,tf,v.atrPeriod);if(!atr)continue;
  if(i+1<bars.length&&adjacent(bars[i-1],b,tf,true)&&adjacent(b,bars[i+1],tf,true)){
   const a=bars[i-1],c=bars[i+1],body=Math.abs(b.close-b.open),fraction=b.high>b.low?body/(b.high-b.low):0,ratio=body/atr.value;
   if(ratio>=v.impulseAtr&&fraction>=v.bodyFraction){
    if(a.high<c.low&&b.close>b.open)add(i,'fvg-up',a.high,c.low,[a,b,c],atr,ratio,fraction);
    if(a.low>c.high&&b.close<b.open)add(i,'fvg-down',c.high,a.low,[a,b,c],atr,ratio,fraction);
   }
  }
  if(i+2>=bars.length||!adjacent(bars[i-1],b,tf,true)||!adjacent(b,bars[i+1],tf,true)||!adjacent(bars[i+1],bars[i+2],tf,true))continue;
  const right=bars.slice(i+1,i+3),window=bars.slice(i-1,i+3);
  const down=(b.high-Math.min(...right.map(x=>x.close)))/atr.value,up=(Math.max(...right.map(x=>x.close))-b.low)/atr.value;
  if(b.high>bars[i-1].high&&b.high>right[0].high&&down>=v.swingAtr)add(i,'swing-high',b.high,b.high,window,atr,down,null);
  if(b.low<bars[i-1].low&&b.low<right[0].low&&up>=v.swingAtr)add(i,'swing-low',b.low,b.low,window,atr,up,null);
 }
 return {version:DETECTOR_VERSION,variant:v,timeframe:tf,priceThrough,knowledgeCutoff,bars,zones,structure:structuralState(zones),issues};
}
