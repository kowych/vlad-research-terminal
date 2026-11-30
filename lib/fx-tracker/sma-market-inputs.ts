import {validPoiBar,type PoiBar} from '../market/price-location';
import {calendarSlots,type SmaCalendar} from './sma-calendar';
import {calculateSmaFrame,DAILY_SMA_VERSION,type DailySmaState} from './daily-sma';
import {MARKET_CATALOG} from '../market/catalog';
export type HourlySource={instrumentId:string;symbol:string;instrumentType:'INDEX'|'FUTURE';timeZone:string;calendar:SmaCalendar;acquiredAt:string;inputId:string;contractId?:string;bars:PoiBar[]};
const ms=Date.parse,HOUR=3600000;
// Reviewable acquisition plan only: this function never performs HTTP and is not
// wired into the active owner worker before source/calendar control is approved.
export function prepareYahooSmaRequest(instrumentId:string,at:string,calendar:SmaCalendar,contractId?:string){
 const supported=['sp500','nas100','ger40','eu50','wti-crude'];
 if(!supported.includes(instrumentId))throw Error('Instrument identity decision required before preparing acquisition');
 const series=MARKET_CATALOG.series.find(s=>s.instrumentId===instrumentId&&s.providerId==='yahoo'&&s.selectionPolicy==='tracker-legacy-v1');
 if(!series?.providerSymbol||calendar.instrumentId!==instrumentId||calendar.symbol!==series.providerSymbol)throw Error('Existing Yahoo series/calendar identity mismatch');
 const slots=calendarSlots(calendar,'D1',at).filter(s=>ms(s.end)<=ms(at));
 if(slots.length<20||ms(slots.at(-20)!.start)<ms(at)-45*86400000)throw Error('Bounded complete session calendar insufficient for D1');
 if(series.kind==='futures-proxy'&&!contractId)throw Error('Futures contract/roll identity unresolved');
 return {provider:'yahoo' as const,symbol:series.providerSymbol,period1:Math.floor((ms(at)-45*86400000)/1000),period2:Math.floor(ms(at)/1000),interval:'1h' as const,includePrePost:false,maxRows:1200,contractId};
}
// Pure preparation adapter: no source request or write. A complete independently
// evidenced calendar is required; missing price rows never imply a market holiday.
export function sessionSmaBars(source:HourlySource,tf:'H4'|'D1',cutoff:string):PoiBar[]{
 const {calendar}=source;
 const definition=MARKET_CATALOG.series.find(s=>s.instrumentId===source.instrumentId&&s.providerId==='yahoo'&&s.selectionPolicy==='tracker-legacy-v1');
 if(!definition||definition.providerSymbol!==source.symbol||(definition.kind==='cash-index'?'INDEX':definition.kind==='futures-proxy'?'FUTURE':null)!==source.instrumentType)throw Error('Existing market instrument identity mismatch');
 if(calendar.instrumentId!==source.instrumentId||calendar.symbol!==source.symbol||calendar.timeZone!==source.timeZone||!source.inputId||!Number.isFinite(ms(source.acquiredAt))||ms(source.acquiredAt)>ms(cutoff))throw Error('Market source/calendar binding invalid');
 if(source.instrumentType==='FUTURE'&&!source.contractId)throw Error('Futures contract/roll identity unresolved');
 if(source.bars.length>1200)throw Error('Bounded hourly window exceeded');
 const groups=new Map<string,PoiBar[]>();for(const b of source.bars){if(!validPoiBar(b)||b.inputId!==source.inputId||!b.id||!Number.isFinite(ms(b.availableAt))||!Number.isFinite(ms(b.collectedAt??b.availableAt))||ms(b.availableAt)>ms(cutoff)||ms(b.collectedAt??b.availableAt)>ms(source.acquiredAt)||ms(b.start)>=ms(source.acquiredAt)||ms(b.end)>ms(b.collectedAt??b.availableAt))continue;const group=groups.get(b.start)??[];group.push(b);groups.set(b.start,group);}
 const slots=calendarSlots(calendar,tf,cutoff),out:PoiBar[]=[];
 for(const slot of slots){if(ms(slot.end)>ms(source.acquiredAt)||ms(slot.end)>ms(cutoff))continue;
  // D1 may contain multiple explicitly scheduled trading segments separated by
  // maintenance/lunch. Aggregate only their exact one-hour (or final short) bins.
  const segments=calendar.days.flatMap(d=>d.segments).filter(s=>ms(s.start)>=ms(slot.start)&&ms(s.end)<=ms(slot.end));
  const spans=tf==='D1'?segments:[slot];const rows:PoiBar[]=[];let complete=true;
  for(const span of spans)for(let at=ms(span.start);at<ms(span.end);at+=HOUR){const start=new Date(at).toISOString(),end=new Date(Math.min(at+HOUR,ms(span.end))).toISOString(),peers=groups.get(start)??[];const b=peers[0];if(!b||peers.some(p=>['end','open','high','low','close'].some(k=>p[k as keyof PoiBar]!==b[k as keyof PoiBar]))||b.end!==end){complete=false;break;}rows.push(b);}
  if(!complete||!rows.length)continue;
  out.push({id:'session:'+tf+':'+rows.map(b=>b.id).join(','),inputId:source.inputId,start:slot.start,end:slot.end,open:rows[0].open,high:Math.max(...rows.map(b=>b.high)),low:Math.min(...rows.map(b=>b.low)),close:rows.at(-1)!.close,availableAt:source.acquiredAt,collectedAt:source.acquiredAt});
 }
 return out.slice(-21);
}
export function calculateSessionSma(source:HourlySource,cutoff:string):DailySmaState{
 const session='calendar:'+source.calendar.id,H4=calculateSmaFrame(sessionSmaBars(source,'H4',cutoff),'H4',cutoff,cutoff,session,source.calendar),D1=calculateSmaFrame(sessionSmaBars(source,'D1',cutoff),'D1',cutoff,cutoff,session,source.calendar);
 return {version:DAILY_SMA_VERSION,instrumentId:source.instrumentId,attempt:{cutoff,calculatedAt:cutoff,finishedAt:source.acquiredAt,dataStatus:H4.status==='available'&&D1.status==='available'?'updated':H4.status==='available'||D1.status==='available'?'partial':'retained',H4,D1},accepted:Object.fromEntries([H4,D1].filter(f=>f.status==='available').map(f=>[f.timeframe,f]))};
}
// Yahoo's currently configured D1 helper discards raw UTC intervals/metadata. This
// preparation parser keeps them and refuses ETF, symbol, timezone or grid swaps.
export function yahooHourlySource(payload:unknown,identity:{instrumentId:string;symbol:string;instrumentType:'INDEX'|'FUTURE';timeZone:string;contractId?:string},calendar:SmaCalendar,acquiredAt:string,inputId:string):HourlySource{
 const body=payload as {chart?:{error?:unknown;result?:{meta?:{symbol?:string;instrumentType?:string;exchangeTimezoneName?:string;dataGranularity?:string;contractSymbol?:string};timestamp?:number[];indicators?:{quote?:{open:number[];high:number[];low:number[];close:number[]}[]}}[]}};
 if(body?.chart?.error||body?.chart?.result?.length!==1)throw Error('Yahoo source response unavailable');
 const raw=body.chart.result[0],meta=raw.meta;
 if(meta?.symbol!==identity.symbol||meta.instrumentType!==identity.instrumentType||meta.exchangeTimezoneName!==identity.timeZone||meta.dataGranularity!=='1h')throw Error('Yahoo source identity/interval mismatch');
 if(identity.instrumentType==='FUTURE'&&(!identity.contractId||meta.contractSymbol!==identity.contractId))throw Error('Yahoo futures contract identity unavailable');
 if(!raw.timestamp||raw.timestamp.length>1200)throw Error('Bounded hourly source window missing');
 const quote=raw.indicators?.quote?.[0];if(!quote)throw Error('Yahoo hourly OHLC missing');
 const spans=calendar.days.flatMap(d=>d.segments),bars:PoiBar[]=[];
 raw.timestamp.forEach((stamp,i)=>{if(!Number.isFinite(stamp))return;const at=stamp*1000,span=spans.find(s=>at>=ms(s.start)&&at<ms(s.end));if(!span||(at-ms(span.start))%HOUR!==0)return;const b:PoiBar={id:inputId+':'+stamp,inputId,start:new Date(at).toISOString(),end:new Date(Math.min(at+HOUR,ms(span.end))).toISOString(),availableAt:acquiredAt,collectedAt:acquiredAt,open:quote.open[i],high:quote.high[i],low:quote.low[i],close:quote.close[i]};if(validPoiBar(b))bars.push(b);});
 return {...identity,calendar,acquiredAt,inputId,bars};
}
