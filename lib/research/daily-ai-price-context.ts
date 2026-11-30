// Closed-H4 arithmetic and legacy untouched FVG, not a trading engine.
import {createHash} from 'node:crypto';
import {detectPoi,POI_RULES,validPoiBar,eligiblePoiBar,type PoiBar} from '../market/price-location';
import type {Zone} from './daily-ai-zones';
export const DAILY_PRICE_CONTEXT_VERSION='daily-price-context-v1';
const ms=Date.parse,hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,24);
export type FibAnchor={price:number;barId:string;inputId:string;start:string;end:string;confirmedAt?:string;developing?:true};
export type FibRange={status:'available';direction:'down'|'up';ratio:0.5;value:number;A:FibAnchor;B:FibAnchor;observedThrough:string;knowledgeCutoff:string}|{status:'unavailable';direction:'down'|'up';reason:string};
export type FvgInfo={policy:string;legacyId:string;direction:'bullish'|'bearish';coverage:'complete';observedThrough:string;knowledgeCutoff:string;knownAt:string};
export type FvgZone=Zone&{fvg:FvgInfo;formation:PoiBar[]};
export type SupportBelow={status:'found'|'not-found-in-window'|'history-unavailable';zone:Zone|null;overlapping:Zone|null;window:{H4:{from:string|null;through:string|null;bars:number};D1:{from:string|null;through:string|null;bars:number}}};
// observed contains only additional known forming H4 ranges; closed rows are already in H4.
export type PriceEvidence={H4:PoiBar[];D1:PoiBar[];observed:PoiBar[]};
export type PriceContext={version:typeof DAILY_PRICE_CONTEXT_VERSION;instrumentId:string;kind:string;session:string;knowledgeCutoff:string;factId?:string;availableAt?:string|null;fibonacci:{down:FibRange;up:FibRange};fvg:{status:'available'|'unavailable';reason:string|null;observedThrough:string|null;knowledgeCutoff:string};supportBelow:SupportBelow;confluence:{status:'confirmed'|'not-confirmed';midpoint:number|null;fvgId:string|null;resistanceIds:string[]};evidence:PriceEvidence};
// Decimal integer arithmetic preserves half a native quoted increment. It does
// not round to instrument display precision or introduce a proximity tolerance.
function decimal(v:number){const [mantissa,exponent='0']=String(v).toLowerCase().split('e'),[whole,fraction='']=mantissa.split('.'),places=fraction.length-Number(exponent);return places>=0?{n:BigInt(whole+fraction),places}:{n:BigInt(whole+fraction)*BigInt(10)**BigInt(-places),places:0};}
export function fibMidpoint(a:number,b:number){const x=decimal(a),y=decimal(b),places=Math.max(x.places,y.places),sum=x.n*BigInt(10)**BigInt(places-x.places)+y.n*BigInt(10)**BigInt(places-y.places),half=sum%BigInt(2)?sum*BigInt(5):sum/BigInt(2),scale=sum%BigInt(2)?places+1:places,digits=half.toString().padStart(scale+1,'0');return Number(scale?digits.slice(0,-scale)+'.'+digits.slice(-scale):digits);}
export function fibonacci50(bars:PoiBar[],direction:'down'|'up',cutoff:string):FibRange{
 const unavailable=(reason:string):FibRange=>({status:'unavailable',direction,reason});bars=bars.filter(b=>Math.max(ms(b.availableAt),ms(b.collectedAt??b.availableAt))<=ms(cutoff)&&ms(b.end)<=ms(b.collectedAt??b.availableAt)&&ms(b.end)<=ms(cutoff));if(bars.some(b=>!validPoiBar(b)))return unavailable('Invalid closed candle');if(bars.length<3)return unavailable('Need three contiguous closed H4 candles');
 const high=(i:number)=>bars[i].high>bars[i-1].high&&bars[i].high>bars[i+1].high,low=(i:number)=>bars[i].low<bars[i-1].low&&bars[i].low<bars[i+1].low;
 let index=-1;for(let i=1;i+1<bars.length;i++)if((direction==='down'?high(i):low(i))&&!(high(i)&&low(i)))index=i;
 if(index<0)return unavailable('No unambiguous confirmed strict1L/1R pivot');
 const a=bars[index],after=bars.slice(index+1),start=direction==='down'?a.high:a.low;
 if(after.some(b=>direction==='down'?b.high>start:b.low<start))return unavailable('Confirmed origin was crossed by a subsequent closed candle');
 const end=after.reduce((x,b)=>direction==='down'?(b.low<=x.low?b:x):(b.high>=x.high?b:x)),price=direction==='down'?end.low:end.high;if(!(direction==='down'?price<start:price>start))return unavailable('No nonzero subsequent closed-candle range');
 const anchor=(b:PoiBar,price:number):FibAnchor=>({price,barId:b.id,inputId:b.inputId,start:b.start,end:b.end});
 return {status:'available',direction,ratio:.5,value:fibMidpoint(start,price),A:{...anchor(a,start),confirmedAt:bars[index+1].end},B:{...anchor(end,price),developing:true},observedThrough:bars.at(-1)!.end,knowledgeCutoff:cutoff};
}
export function untouchedH4Fvg(instrumentId:string,kind:string,session:string,closed:PoiBar[],observed:PoiBar[],cutoff:string,price:number){
 const known=(b:PoiBar)=>validPoiBar(b)&&(!b.sessionId||b.sessionId===session)&&Math.max(ms(b.availableAt),ms(b.collectedAt??b.availableAt))<=ms(cutoff)&&ms(b.start)<=ms(cutoff)&&(kind==='crypto'?ms(b.start)%14400000===0&&ms(b.end)-ms(b.start)===14400000:eligiblePoiBar(b,'H4'));
 observed=observed.filter(known);closed=closed.filter(b=>known(b)&&ms(b.end)<=ms(b.collectedAt??b.availableAt)&&ms(b.end)<=ms(cutoff));
 const through=observed.length?new Date(Math.max(...observed.map(b=>Math.min(ms(b.end),ms(b.availableAt),ms(b.collectedAt??b.availableAt),ms(cutoff))))).toISOString():null;
 if(closed.length<3||!through)return {zones:[] as FvgZone[],status:'unavailable' as const,reason:'H4 formation/lifecycle evidence unavailable',observedThrough:through,knowledgeCutoff:cutoff};
 const earliest=ms(closed[0].start),all=detectPoi(observed.filter(b=>ms(b.start)>=earliest),[],cutoff,{calendar:kind==='crypto'?'crypto':'fx'}).filter(p=>p.timeframe==='H4'&&p.kind.startsWith('fvg-')),unknown=all.some(p=>!p.retired&&p.lifecycleCoverage==='gap'),points=all.filter(p=>!p.retired&&!p.touchAt&&p.fill===0&&p.lifecycleCoverage==='complete'&&ms(p.confirmedAt)<=ms(closed.at(-1)!.end));
 const byDistance=(a:typeof points[number],b:typeof points[number])=>Math.max(a.low-price,price-a.high,0)-Math.max(b.low-price,price-b.high,0)||b.confirmedAt.localeCompare(a.confirmedAt)||a.id.localeCompare(b.id);
 const zones=(['fvg-up','fvg-down'] as const).flatMap(kind=>points.filter(p=>p.kind===kind).sort(byDistance).slice(0,1)).map(p=>{
  const middle=closed.findIndex(b=>p.id.endsWith(b.start)),formation=closed.slice(middle-1,middle+2);if(middle<1||formation.length!==3)throw Error('FVG formation source binding unavailable');
  return {id:'zone-'+hash([DAILY_PRICE_CONTEXT_VERSION,instrumentId,session,p.id,p.low,p.high]),kind:p.kind,timeframe:'H4' as const,low:p.low,high:p.high,role:p.kind==='fvg-up'?'support' as const:'resistance' as const,state:'untouched',originAt:formation[1].start,confirmedAt:p.confirmedAt,provenance:{origin:formation[1],confirmation:formation[2]},formation,fvg:{policy:POI_RULES,legacyId:p.id,direction:p.kind==='fvg-up'?'bullish' as const:'bearish' as const,coverage:'complete' as const,observedThrough:through,knowledgeCutoff:cutoff,knownAt:formation.map(b=>b.availableAt).sort((a,b)=>ms(a)-ms(b)||((a.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0')).localeCompare((b.match(/\.(\d+)/)?.[1]??'').padEnd(6,'0'))).at(-1)!}};
 });return {zones,status:unknown&&!zones.length?'unavailable' as const:'available' as const,reason:unknown?'Incomplete lifecycle coverage for FVG candidates':null,observedThrough:through,knowledgeCutoff:cutoff};
}
export function buildPriceContext(args:{instrumentId:string;kind:string;session:string;cutoff:string;evidence:PriceEvidence;zones:Zone[];price:number|null}){
 const {instrumentId,kind,session,cutoff,evidence,zones,price}=args;
 const window=Object.fromEntries((['H4','D1'] as const).map(tf=>[tf,{from:evidence[tf][0]?.start??null,through:evidence[tf].at(-1)?.end??null,bars:evidence[tf].length}])) as SupportBelow['window'];
 const stable=(a:Zone,b:Zone)=>(a.timeframe===b.timeframe?0:a.timeframe==='D1'?-1:1)||b.confirmedAt.localeCompare(a.confirmedAt)||a.id.localeCompare(b.id),supports=zones.filter(z=>z.kind.startsWith('sr-')&&z.role==='support'),below=price===null?[]:supports.filter(z=>z.high<price).sort((a,b)=>b.high-a.high||stable(a,b)),overlapping=price===null?[]:supports.filter(z=>z.low<=price&&z.high>=price).sort(stable);
 const supportBelow:SupportBelow={status:price===null||Math.max(evidence.H4.length,evidence.D1.length)<20?'history-unavailable':below.length?'found':'not-found-in-window',zone:below[0]??null,overlapping:overlapping[0]??null,window};
 const unavailable=(direction:'down'|'up'):FibRange=>({status:'unavailable',direction,reason:'Optional Fibonacci calculation unavailable'}),safeFib=(direction:'down'|'up')=>{try{return fibonacci50(evidence.H4,direction,cutoff);}catch{return unavailable(direction);}},fibonacci={down:safeFib('down'),up:safeFib('up')};
 let fvg:ReturnType<typeof untouchedH4Fvg>;try{fvg=untouchedH4Fvg(instrumentId,kind,session,evidence.H4,[...evidence.H4,...evidence.observed],cutoff,price??0);}catch{fvg={zones:[],status:'unavailable',reason:'Optional FVG calculation/source binding unavailable',observedThrough:null,knowledgeCutoff:cutoff};}
 const mid=fibonacci.down.status==='available'?fibonacci.down.value:null,bearish=fvg.zones.find(z=>z.kind==='fvg-down'&&mid!==null&&z.low<=mid&&mid<=z.high),resistances=mid===null?[]:zones.filter(z=>z.kind.startsWith('sr-')&&z.role==='resistance'&&z.low<=mid&&mid<=z.high).sort(stable);
 const context:PriceContext={version:DAILY_PRICE_CONTEXT_VERSION,instrumentId,kind,session,knowledgeCutoff:cutoff,fibonacci,fvg:{status:fvg.status,reason:fvg.reason,observedThrough:fvg.observedThrough,knowledgeCutoff:cutoff},supportBelow,confluence:{status:bearish&&resistances.length?'confirmed':'not-confirmed',midpoint:mid,fvgId:bearish?.id??null,resistanceIds:bearish?resistances.map(z=>z.id):[]},evidence};
 return {context,fvgZones:fvg.zones};
}

export function canonicalPriceEvidence<T>(value:T):T{if(Array.isArray(value))return value.map(canonicalPriceEvidence) as T;if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonicalPriceEvidence(v)])) as T;return value;}
export function priceContextFactData(ctx:PriceContext,fvgZones:FvgZone[]){const {factId,availableAt,...calculation}=ctx;void factId;void availableAt;return canonicalPriceEvidence({pair:ctx.instrumentId,...calculation,fvgZones});}
export function priceContextSourceId(ctx:PriceContext,fvgZones:FvgZone[],availableAt:string|null){return 'fact-'+hash(['daily-price-context',priceContextFactData(ctx,fvgZones),availableAt]);}
