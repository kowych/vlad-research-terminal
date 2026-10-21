import {MACRO_FIELDS} from './currency-research-facts';
import type {Fact,PairPacket,PairInput} from './pair-research';
export const PAIR_DATA_STANDARD='fx-pair-data-v2';
const data=(f:Fact|undefined)=>(f?.data??{}) as Record<string,unknown>;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
// Every currency has the same slots. Null is missing, never a zero observation.
export function currencyEvidenceSlots(currency:string,cutoff:string,facts:Fact[]):Fact[]{
 const out=facts.map(f=>({...f,data:{...data(f)}}));
 const put=(id:string,kind:string,missing:Record<string,unknown>)=>{
  const existing=out.find(f=>f.id===id);
  if(existing)existing.data={status:'available',...data(existing)};
  else out.push({id,kind,knownAt:cutoff,sourceIds:[],data:{currency,status:'missing',...missing}});
 };
 put('rates:'+currency,'monetary',{scope:'calculated-monetary-only',score:null,unroundedScore:null,policyRate:null,change6m:null,policyPeriod:null,forward:null});
 put('expectations:'+currency,'expectations',{date:null,benchmark:null,source:null,forwardPercent:null,changes:null,scope:'forward-period-rate-not-policy-forecast'});
 for(const field of MACRO_FIELDS)put('macro:'+currency+':'+field,'macro',{field,value:null,unit:null,period:null,periodEnd:null,frequency:null,freshness:'missing',latestReleaseVerified:false});
 return out;
}
export type PairDataCoverage={status:'ready'|'partial';missing:string[];stale:string[];optionalMissing:string[]};
export function pairDataCoverage(pair:PairInput,facts:Fact[],cutoff:string):PairDataCoverage{
 const missing:string[]=[],stale:string[]=[],optionalMissing:string[]=[],get=(id:string)=>facts.find(f=>f.id===id&&pair.evidenceIds.includes(id)&&Number.isFinite(Date.parse(f.knownAt))&&Date.parse(f.knownAt)<=Date.parse(cutoff));
 const [base,quote]=pair.symbol.split('/');
 if(!pair.marketCurrent)stale.push('native-price-or-closed-bars');
 const technicalFact=get('structure:'+pair.id),technical=data(technicalFact),window=technical.ma20Window as {period?:number;timeframe?:string;type?:string;barIds?:string[];from?:string;through?:string;lastClose?:number}|undefined;
 const validTime=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=Date.parse(cutoff);
 const lineage=technicalFact?.sourceIds??[];
 if(!validTime(cutoff))missing.push('cutoff');
 if(technical.status!=='current'||!finite(technical.ma20)||technical.ma20<=0||!finite(technical.maSlope)||!finite(technical.efficiency)||technical.efficiency<0||technical.efficiency>1||window?.period!==20||window.timeframe!=='D1'||window.type!=='SMA'||!finite(window.lastClose)||window.lastClose<=0||!validTime(window.from)||!validTime(window.through)||Date.parse(window.from!)>=Date.parse(window.through!)||window.barIds?.length!==20||new Set(window.barIds).size!==20||window.barIds.some(id=>typeof id!=='string'||!id||!lineage.includes(id)))missing.push('closed-D1-state');
 const candle=technical.candle as {end?:string;id?:string}|undefined;
 if(!validTime(candle?.end)||!candle?.id||!lineage.includes(candle.id))missing.push('closed-H4-candle');
 const priceFact=get('price:'+pair.id),price=data(priceFact);
 if(!priceFact?.sourceIds.length||!finite(price.price)||price.price<=0||!validTime(price.acquiredAt))missing.push('native-price');
 else if(Date.parse(cutoff)-Date.parse(price.acquiredAt as string)>3600000)stale.push('native-price-or-closed-bars');
 for(const currency of [base,quote]){
  const rates=data(get('rates:'+currency));if(rates.currency!==currency||!get('rates:'+currency)?.sourceIds.length||!finite(rates.score)||!finite(rates.unroundedScore)||rates.score<0||rates.score>10||rates.unroundedScore<0||rates.unroundedScore>10)missing.push('score:'+currency);
  for(const field of MACRO_FIELDS){const f=data(get('macro:'+currency+':'+field));if(f.currency!==currency||f.field!==field||!get('macro:'+currency+':'+field)?.sourceIds.length||!finite(f.value))missing.push('macro:'+currency+':'+field);else if(f.freshness!=='current')stale.push('macro:'+currency+':'+field);}
  if(!finite(data(get('expectations:'+currency)).forwardPercent))optionalMissing.push('forwards:'+currency);
  if(data(get('policy-coverage:'+currency)).status!=='retained-excerpts')optionalMissing.push('policy-news:'+currency);
 }
 return {status:missing.length||stale.length?'partial':'ready',missing:[...new Set(missing)],stale:[...new Set(stale)],optionalMissing};
}
export function pairDataMatrix(packet:PairPacket){
 return {version:PAIR_DATA_STANDARD,cutoff:packet.cutoff,pairs:packet.pairs.map(pair=>({id:pair.id,...pairDataCoverage(pair,packet.facts,packet.cutoff)}))};
}
