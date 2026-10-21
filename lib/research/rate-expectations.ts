import discountMethod from '@/data/rate-expectations-discount-v1.json';
export {discountMethod as rateExpectationsDiscountMethod};
import method from '@/data/rate-expectations-v1.json';
export {method as rateExpectationsMethod};
export type OisPoint={id:string;seriesId:string;economy:string;currency:string;source:string;external:string;date:string;value:string;unit:string;knownAt:string;vintage:string|null;publishedAt:string|null;snapshotIds:string[];metadata:Record<string,unknown>};
export type OisCheck={seriesId:string;status:string|null;checkedAt:string|null};
type Derived={percent:number;evidenceIds:string[]};
export type ExpectationsChange={steps:number;referenceDate:string;elapsedDays:number;rollingBp:number|null;sameWindowBp:number|null;rollDownBp:number|null;evidenceIds:string[];issues:string[]};
type GbpExpectations={version:string;cutoff:string;scope:string;scoreUse:true;coverage:{supported:string[];missing:string[]};gbp:{status:'calculated'|'blocked';date:string|null;forwardPercent:number|null;changes:ExpectationsChange[];evidenceIds:string[];issues:string[]};method:typeof method;historyBasis:string};
const stamp=(day:string)=>Date.parse(day+'T00:00:00Z');
const validDay=(day:string)=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(stamp(day))&&new Date(stamp(day)).toISOString().slice(0,10)===day;
const days=(a:string,b:string)=>(stamp(a)-stamp(b))/86400000;
const unique=(values:string[])=>[...new Set(values)].sort();
const eligible=(p:OisPoint,cutoff:string)=>validDay(p.date)&&p.date<=cutoff.slice(0,10)&&Number.isFinite(Date.parse(p.knownAt))&&Date.parse(p.knownAt)<=Date.parse(cutoff)&&(!p.vintage||validDay(p.vintage)&&p.vintage<=cutoff.slice(0,10))&&(!p.publishedAt||Number.isFinite(Date.parse(p.publishedAt))&&Date.parse(p.publishedAt)<=Date.parse(cutoff));
function validate(points:OisPoint[]){
 if(points.length!==method.tenorMonths.length)throw Error('incomplete-curve');
 const tenors=new Set<number>(),bundles=new Set<string>();
 for(const p of points){const m=p.metadata.tenorMonths as number;
  if(p.economy!=='gb'||p.currency!=='GBP'||p.source!=='bank-of-england'||p.external!==`BOE:OIS:SPOT:${m}M`||p.unit!==method.inputUnit||p.metadata.method!==method.sourceContract||p.metadata.benchmark!=='SONIA'||p.metadata.curve!=='OIS zero'||p.metadata.marketDate!==p.date||p.metadata.compounding!=='continuous'||p.metadata.dayCount!=='ACT/365F'||!method.tenorMonths.includes(m)||tenors.has(m)||!p.value.trim()||!Number.isFinite(Number(p.value))||Number(p.value)<-20||Number(p.value)>100||!p.id||!p.snapshotIds.length||!p.snapshotIds.every(id=>typeof id==='string'&&id.length>0)||!/^[a-f0-9]{64}$/.test(String(p.metadata.curveContentHash)))throw Error('invalid-curve-evidence');
  tenors.add(m);bundles.add(String(p.metadata.curveContentHash));
 }
 if(bundles.size!==1)throw Error('mixed-curve-revisions');
}
// -log(P(t)); interpolate this quantity, not quoted interest rates.
function discountLog(points:OisPoint[],t:number):{log:number;evidenceIds:string[]}{
 const nodes=points.map(p=>({t:Number(p.metadata.tenorMonths)/12,r:Number(p.value)/100,id:p.id})).sort((a,b)=>a.t-b.t);
 const exact=nodes.find(p=>Math.abs(p.t-t)<1e-12);
 if(exact)return {log:exact.r*exact.t,evidenceIds:[exact.id]};
 const upper=nodes.findIndex(p=>p.t>t);
 if(upper<1)throw Error('unsupported-forward-window');
 const a=nodes[upper-1],b=nodes[upper],weight=(t-a.t)/(b.t-a.t);
 return {log:a.r*a.t+(b.r*b.t-a.r*a.t)*weight,evidenceIds:[a.id,b.id]};
}
export function forwardRate(points:OisPoint[],elapsedDays=0):Derived{
 validate(points);
 if(!Number.isFinite(elapsedDays)||elapsedDays<0)throw Error('invalid-forward-window');
 const shift=elapsedDays/365,a=discountLog(points,method.startYears+shift),b=discountLog(points,method.endYears+shift);
 const percent=100*Math.expm1(b.log-a.log)/(method.endYears-method.startYears);
 if(!Number.isFinite(percent))throw Error('nonfinite-forward');
 return {percent,evidenceIds:unique([...a.evidenceIds,...b.evidenceIds])};
}
function calculateGbpExpectations(points:OisPoint[],checks:OisCheck[],cutoff:string):GbpExpectations{
 if(!Number.isFinite(Date.parse(cutoff)))throw Error('invalid-cutoff');
 const result:GbpExpectations={version:method.version,cutoff,scope:method.scope,scoreUse:true,coverage:{supported:['GBP'],missing:['USD','EUR','JPY','AUD','NZD','CAD']},gbp:{status:'blocked',date:null,forwardPercent:null,changes:[],evidenceIds:[],issues:[]},method,historyBasis:'latest-known downloaded vintage; original historical publication times unverified'};
 const g=result.gbp,groups=new Map<string,OisPoint[]>();
 for(const p of points.filter(p=>eligible(p,cutoff))){groups.set(p.date,[...(groups.get(p.date)??[]),p]);}
 const dates=[...groups.keys()].sort(),date=dates.at(-1);g.date=date??null;
 if(!date){g.issues.push('missing-curve');return result;}
 if(days(cutoff.slice(0,10),date)>method.maximumReferenceAgeDays)g.issues.push('stale-curve');
 const current=groups.get(date)!;
 for(const p of current){const check=checks.find(c=>c.seriesId===p.seriesId),time=Date.parse(check?.checkedAt??'');
  if(!check||!['updated','unchanged'].includes(check.status??'')||!Number.isFinite(time)||time>Date.parse(cutoff)||Date.parse(cutoff)-time>method.maximumCheckAgeHours*3600000){g.issues.push('source-check-due');break;}
 }
 let value:Derived;
 try{value=forwardRate(current);}catch(e){g.issues.push(e instanceof Error?e.message:'invalid-curve');return result;}
 if(g.issues.length)return result;
 g.status='calculated';g.forwardPercent=value.percent;g.evidenceIds=value.evidenceIds;
 for(const steps of method.lookbacks){const priorDate=dates.at(-1-steps);
  if(!priorDate){g.changes.push({steps,referenceDate:'',elapsedDays:0,rollingBp:null,sameWindowBp:null,rollDownBp:null,evidenceIds:[],issues:['insufficient-history']});continue;}
  const elapsedDays=days(date,priorDate),change:ExpectationsChange={steps,referenceDate:priorDate,elapsedDays,rollingBp:null,sameWindowBp:null,rollDownBp:null,evidenceIds:[],issues:[]};
  try{
   if(elapsedDays>(method.maximumLookbackSpanDays as Record<string,number>)[String(steps)])throw Error('lookback-gap');
   const prior=groups.get(priorDate)!,rolling=forwardRate(prior),fixed=forwardRate(prior,elapsedDays);
   change.rollingBp=(value.percent-rolling.percent)*100;
   change.sameWindowBp=(value.percent-fixed.percent)*100;
   change.rollDownBp=(fixed.percent-rolling.percent)*100;
   change.evidenceIds=unique([...value.evidenceIds,...rolling.evidenceIds,...fixed.evidenceIds]);
  }catch(e){change.issues.push(e instanceof Error?e.message:'invalid-history');}
  g.changes.push(change);
 }
 return result;
}

export type CurrencyExpectations=GbpExpectations['gbp']&{benchmark:string;source:string;methodVersion:string};
export type RateExpectations=GbpExpectations&{currencies:Record<string,CurrencyExpectations>;discountMethod:typeof discountMethod};
const curveDefinitions=discountMethod.curves as Record<string,{economy:string;curve:string;benchmark:string}>;
export function forwardDiscountRate(points:OisPoint[],currency:string,elapsedDays=0):Derived{
 const def=curveDefinitions[currency];
 if(!def||points.length!==discountMethod.offsetDays.length)throw Error('incomplete-curve');
 const offsets=new Set<number>(),bundles=new Set<string>(),clocks=new Set<string>(),dates=new Set<string>();
 for(const p of points){const n=Number(p.metadata.offsetDays);
  if(p.source!=='eurex-clearing'||p.currency!==currency||p.economy!==def.economy||p.external!==`EUREX:${def.curve}:S:${n}D`||p.unit!==discountMethod.inputUnit||p.metadata.method!==discountMethod.sourceContract||p.metadata.marketDate!==p.date||p.metadata.curve!==def.curve||p.metadata.benchmark!==def.benchmark||p.metadata.valueType!=='S'||!discountMethod.offsetDays.includes(n)||offsets.has(n)||!p.value.trim()||!Number.isFinite(Number(p.value))||Number(p.value)<.2||Number(p.value)>2||!p.id||!p.snapshotIds.length||!p.snapshotIds.every(id=>typeof id==='string'&&id.length>0)||!/^[a-f0-9]{64}$/.test(String(p.metadata.curveContentHash))||!/^[a-f0-9]{64}$/.test(String(p.metadata.fileSha256))||typeof p.metadata.valuationTimestamp!=='string'||!p.metadata.valuationTimestamp.startsWith(p.date+' '))throw Error('invalid-curve-evidence');
  offsets.add(n);bundles.add(String(p.metadata.curveContentHash));clocks.add(String(p.metadata.valuationTimestamp));dates.add(p.date);
 }
 if(bundles.size!==1||clocks.size!==1||dates.size!==1)throw Error('mixed-curve-revisions');
 if(!Number.isFinite(elapsedDays)||elapsedDays<0)throw Error('invalid-forward-window');
 const nodes=points.map(p=>({day:Number(p.metadata.offsetDays),log:-Math.log(Number(p.value)),id:p.id})).sort((a,b)=>a.day-b.day);
 const at=(day:number)=>{const exact=nodes.find(p=>Math.abs(p.day-day)<1e-10);if(exact)return {log:exact.log,ids:[exact.id]};const upper=nodes.findIndex(p=>p.day>day);if(upper<1)throw Error('unsupported-forward-window');const a=nodes[upper-1],b=nodes[upper],w=(day-a.day)/(b.day-a.day);return {log:a.log+(b.log-a.log)*w,ids:[a.id,b.id]};};
 const a=at(365*discountMethod.startYears+elapsedDays),b=at(365*discountMethod.endYears+elapsedDays);
 const percent=100*Math.expm1(b.log-a.log)/(discountMethod.endYears-discountMethod.startYears);
 if(!Number.isFinite(percent))throw Error('nonfinite-forward');
 return {percent,evidenceIds:unique([...a.ids,...b.ids])};
}
function calculateDiscountCurrency(points:OisPoint[],checks:OisCheck[],cutoff:string,currency:string):CurrencyExpectations{
 const def=curveDefinitions[currency],g:CurrencyExpectations={status:'blocked',date:null,forwardPercent:null,changes:[],evidenceIds:[],issues:[],benchmark:def.benchmark,source:'eurex-clearing',methodVersion:discountMethod.version};
 const groups=new Map<string,OisPoint[]>();
 for(const p of points.filter(p=>p.currency===currency&&eligible(p,cutoff)))groups.set(p.date,[...(groups.get(p.date)??[]),p]);
 const dates=[...groups.keys()].sort(),date=dates.at(-1);g.date=date??null;
 if(!date){g.issues.push('missing-curve');return g;}
 if(days(cutoff.slice(0,10),date)>method.maximumReferenceAgeDays)g.issues.push('stale-curve');
 const current=groups.get(date)!;
 if(current.some(p=>{const c=checks.find(c=>c.seriesId===p.seriesId),t=Date.parse(c?.checkedAt??'');return !c||!['updated','unchanged'].includes(c.status??'')||!Number.isFinite(t)||t>Date.parse(cutoff)||Date.parse(cutoff)-t>method.maximumCheckAgeHours*3600000;}))g.issues.push('source-check-due');
 let value:Derived;
 try{value=forwardDiscountRate(current,currency);}catch(e){g.issues.push(e instanceof Error?e.message:'invalid-curve');return g;}
 if(g.issues.length)return g;
 g.status='calculated';g.forwardPercent=value.percent;g.evidenceIds=value.evidenceIds;
 for(const steps of method.lookbacks){const priorDate=dates.at(-1-steps),change:ExpectationsChange={steps,referenceDate:priorDate??'',elapsedDays:priorDate?days(date,priorDate):0,rollingBp:null,sameWindowBp:null,rollDownBp:null,evidenceIds:[],issues:[]};
  try{if(!priorDate)throw Error('insufficient-history');if(change.elapsedDays>(method.maximumLookbackSpanDays as Record<string,number>)[String(steps)])throw Error('lookback-gap');
   const prior=groups.get(priorDate)!,rolling=forwardDiscountRate(prior,currency),fixed=forwardDiscountRate(prior,currency,change.elapsedDays);
   change.rollingBp=(value.percent-rolling.percent)*100;change.sameWindowBp=(value.percent-fixed.percent)*100;change.rollDownBp=(fixed.percent-rolling.percent)*100;change.evidenceIds=unique([...value.evidenceIds,...rolling.evidenceIds,...fixed.evidenceIds]);
  }catch(e){change.issues.push(e instanceof Error?e.message:'invalid-history');}g.changes.push(change);
 }
 return g;
}
export function calculateRateExpectations(points:OisPoint[],checks:OisCheck[],cutoff:string):RateExpectations{
 const base=calculateGbpExpectations(points.filter(p=>p.currency==='GBP'),checks,cutoff);
 const currencies:Record<string,CurrencyExpectations>={GBP:{...base.gbp,benchmark:'SONIA',source:'bank-of-england',methodVersion:method.version}};
 for(const currency of Object.keys(curveDefinitions))currencies[currency]=calculateDiscountCurrency(points,checks,cutoff,currency);
 return {...base,coverage:{supported:['GBP',...Object.keys(curveDefinitions)],missing:['AUD','NZD','CAD']},currencies,discountMethod};
}
