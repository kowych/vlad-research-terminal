import type {ScenarioPacketBase} from './daily-scenario-packet';
import {SCENARIO_PAIRS} from './daily-scenario-context';
type InputFrame={usable:boolean;coverageFactId:string;ohlc:string[];structureFactId:string|null;zoneIds:string[];session?:string;swings:{id:string;kind:string;price:number;formedAt:string;confirmedAt:string;knownAt:string;sourceIds:string[]}[]};
// Short references resolve INSIDE the input. Full archive IDs remain host-side.
function fullModelInput(packet:ScenarioPacketBase){
 const sourceIndex:Record<string,string>={},barIds=new Map<string,string>();
 const rows:[string,string,string,number,number,number,number,string][]=[];
 const bar=(b:ScenarioPacketBase['timeframes']['D1']['ohlc'][number])=>{
  let id=barIds.get(b.id);if(id)return id;
  id='b'+rows.length;barIds.set(b.id,id);sourceIndex[id]=b.id;
  rows.push([id,b.start,b.end,b.open,b.high,b.low,b.close,new Date(Math.max(Date.parse(b.end),Date.parse(b.availableAt),Date.parse(b.collectedAt))).toISOString()]);return id;
 };
 const sources:{id:string;name:string;url:string|null}[]=[];
 const sourceRef=(name:string,url:string|null=null)=>{let row=sources.find(s=>s.name===name&&s.url===url);if(!row){row={id:'src'+sources.length,name,url};sources.push(row);}return row.id;};
 const facts:{id:string;kind:string;data:unknown}[]=[],zones:{id:string;data:unknown}[]=[];
 const fact=(id:string,kind:string,data:unknown)=>{facts.push({id,kind,data});return id;};
 const frames=Object.fromEntries(Object.entries(packet.timeframes).map(([tf,v])=>{
  const usable=v.status==='usable';
  const coverage=fact('coverage:'+tf,'coverage',{usable,lastClosedAt:v.lastClosedAt,expectedClosedAt:v.expectedClosedAt,issues:v.issues});
  if(!usable)return [tf,{usable:false,coverageFactId:coverage,ohlc:[],swings:[],structureFactId:null,zoneIds:[]}];
  const ohlc=v.ohlc.map(bar);v.anchors.forEach(bar);
  if(v.ohlc.length)fact('close:'+tf,'close',{timeframe:tf,value:v.ohlc.at(-1)!.close,at:v.ohlc.at(-1)!.end,barId:ohlc.at(-1)});
  const source=(id:string)=>{const ref=barIds.get(id);if(!ref)throw Error('Scenario source content missing: '+id);return ref;};
  const swings=v.swings.map((s,i)=>{const id=tf+':s'+i;sourceIndex[id]=s.id;return {id,kind:s.kind,price:s.price,formedAt:s.formedAt,confirmedAt:s.confirmedAt,knownAt:s.knownAt,sourceIds:s.sourceIds.map(source)};});
  const swingId=(id:string)=>{const row=swings.find(s=>sourceIndex[s.id]===id);if(!row)throw Error('Structural swing content missing');return row.id;};
  const structure=fact('structure:'+tf,'structure',{timeframe:tf,state:v.structure.state,highs:v.structure.highs.map(s=>({swingId:swingId(s.id),price:s.price})),lows:v.structure.lows.map(s=>({swingId:swingId(s.id),price:s.price}))});
  const zoneIds=v.zones.map((z,i)=>{
   const id=tf+':z'+i,f=z.formation;sourceIndex[id]=f.id;
   zones.push({id,data:{timeframe:tf,kind:f.kind,low:f.low,high:f.high,formedAt:f.formedAt,confirmedAt:f.confirmedAt,knownAt:f.knownAt,
    atr:f.atr,movementAtr:f.movementAtr,bodyFraction:f.bodyFraction,formationBarIds:f.formationBarIds.map(source),atrBarIds:f.atrBarIds.map(source),selectionSide:z.side,scope:z.scope,distance:{absolute:z.distance.absolute,atr:z.distance.atr,referenceFactId:z.distance.reference.basis==='saved-price'?'price':'close:'+tf},
    lifecycle:{state:z.lifecycle.state,checkedThrough:z.lifecycle.checkedThrough,gaps:z.lifecycle.gaps,
     verification:'host-certificate'}}});return id;
  });
  return [tf,{usable:true,coverageFactId:coverage,structureFactId:structure,session:v.session,ohlc,swings,zoneIds}];
 })) as Record<string,InputFrame>;
 fact('coverage:news','coverage',{missingLegs:packet.news.missingLegs,omitted:packet.news.omittedByLimit,limitations:packet.news.limitations,archiveSelectionGaps:packet.news.archiveSelectionGaps});
 fact('coverage:calendar','coverage',{riskKnown:packet.calendar.riskKnown,from:packet.calendar.from,to:packet.calendar.to,zone:packet.calendar.zone,omitted:packet.calendar.omittedByLimit,limitations:packet.calendar.limitations,checkedAt:packet.calendar.coverage?.lastSuccessfulCheckAt??null});
 fact('price','price',packet.price?{value:packet.price.price,date:packet.price.date,datePrecision:packet.price.datePrecision,acquiredAt:packet.price.generatedAt,status:packet.price.status}:null);
 for(const m of packet.macro)for(const f of m.facts)fact('macro:'+m.currency+':'+f.field,'macro',{currency:m.currency,field:f.field,value:f.value,unit:f.unit,period:f.period,knownAt:f.knownAt,checkedAt:f.checkedAt,validUntil:f.validUntil,freshness:f.freshness,releaseStatus:f.releaseStatus,
  sourceRef:sourceRef(f.source,f.sourceUrl),transform:f.transform,inputs:f.inputs.map(p=>({period:p.period,value:p.value,knownAt:p.knownAt,unit:p.unit}))});
 fact('coverage:macro','coverage',packet.macro.map(m=>({currency:m.currency,missing:m.missing,stale:m.stale})));
 fact('coverage:monetary','coverage',{status:packet.monetary?.status??'missing',review:packet.monetary?.review?{status:packet.monetary.review.status,publishedAt:packet.monetary.review.publishedAt,validUntil:packet.monetary.review.validUntil}:null,issues:packet.monetary?.issues??[],policyChecks:packet.monetary?.policyChecks??[],
  method:packet.monetary?.method.version??null,peerUniverse:packet.monetary?.method.universe??[],scope:'Code-computed monetary support, not a reviewed directional conclusion. Peer arithmetic is host-checked; omitted peers cannot be independently reconstructed.'});
 for(const m of packet.monetary?.rows??[])fact('monetary:'+m.currency,'monetary',{currency:m.currency,rate:m.rate,change6m:m.change,score:m.score,unroundedScore:m.unroundedScore,period:m.period,unit:'percent per annum / score',sourceRef:sourceRef(m.source,m.sourceUrl),evidence:m.evidence.map(p=>({date:p.date,value:p.value,knownAt:p.knownAt,publishedAt:p.publishedAt}))});
 for(const [i,n] of packet.news.items.entries()){
  const id='news:'+i;sourceIndex[id]=n.id;fact(id,'news',{title:n.title,excerpt:n.excerpt,publishedAt:n.publishedAt,knownAt:n.knownAt,eventDay:n.eventDay,currencies:n.currencies,relevance:n.relevance,basis:n.basis,eventIdentity:n.eventIdentity,continuation:n.continuation,
   sources:n.sources.map(s=>({sourceRef:sourceRef(s.name,s.url),publishedAt:s.publishedAt,knownAt:s.knownAt})),causalityEstablished:false});
 }
 for(const [i,e] of packet.calendar.events.entries()){
  const id='calendar:'+i;sourceIndex[id]=e.occurrenceId;fact(id,'calendar',[e.title,e.currency,e.impact,e.providerTimestamp,e.timingPrecision,e.actual,e.forecast,e.previous,e.availableAt,sourceRef('Forex Factory saved calendar','https://www.forexfactory.com/calendar')]);
 }
 const instrument=packet.instrument??SCENARIO_PAIRS[packet.pair];
 if(!instrument||!instrument.base||!instrument.quote||!Number.isInteger(instrument.priceDecimals)||instrument.priceDecimals<0||instrument.priceDecimals>12)throw Error('Scenario instrument configuration missing/invalid');
 const {base,quote,priceDecimals}=instrument;
 const input={version:'daily-scenario-input-v2',pair:packet.pair,base,quote,priceDecimals,cutoff:packet.cutoff,status:packet.status,
  definitions:{session:'D1: 07:00 Australia/Sydney; not broker/TradingView equivalence. H4 native Sydney-aligned',calibration:'B/B: FVG middle body >=0.75 prior ATR14 and >=50% range; swing close departure >=0.75 prior ATR14 in next two candles; first inclusive touch consumes zone',
   hostChecks:'Lifecycle certificates are host-computed; full lifecycle candles are not provided for independent model inspection. Source URLs are attribution; only supplied excerpts/values were provided, not full articles.',
   calendarColumns:['title','currency','impact','scheduledAt','timingPrecision','actual','forecast','previous','knownAt','sourceRef'],
   bars:['id','start','end','open','high','low','close','knownAt'],positions:'Zone positions are host-computed: close:* = dated closed candle; price = timestamp-verified current quote only. No price position means current location unknown. Selection side/distances may be historical.',scope:'TFs independent; optional gaps limit scope, not usable technical data. No entry, stop, targets, reaction confirmation or confidence score.'},
  timeframes:frames,bars:rows,sources,facts,zones,limitations:packet.limitations.filter(s=>/not suitable at cutoff|No current saved price|macro incomplete\/stale|Monetary support unavailable/.test(s))};
 return {input,sourceIndex};
}
// Full detection, lifecycle and source arithmetic remain host-side. Keep only
// the short display window plus every dependency of selected structure/zones.
export function scenarioModelInput(packet:ScenarioPacketBase,contextValidAt=packet.cutoff){
 const {input,sourceIndex}=fullModelInput(packet);
 input.version='daily-scenario-input-v5-code-positions';
 // Comparisons are facts computed here, never an analyst-supplied service field.
 for(const z of input.zones){const d=z.data as {low:number;high:number;positions:Record<string,string>};d.positions={};for(const f of input.facts){const v=f.data as {value?:number;at?:string;date?:string;status?:string;datePrecision?:string}|null;if(!v||!Number.isFinite(v.value))continue;const eligible=f.kind==='close'&&Date.parse(v.at??'')<=Date.parse(input.cutoff)||f.kind==='price'&&v.status==='current-saved-observation'&&v.datePrecision==='timestamp'&&Date.parse(v.date??'')<=Date.parse(input.cutoff);if(eligible)d.positions[f.id]=v.value!>d.high?'above':v.value!<d.low?'below':'inside';}}
 const price=input.facts.find(f=>f.id==='price');if(price?.data)price.data={...price.data as object,locationUse:packet.price?.status==='current-saved-observation'?'current dated quote':'historical reference only; current location unknown'};
 const usedBars=new Set<string>();
 for(const [tf,frame] of Object.entries(input.timeframes)){
  frame.ohlc=frame.ohlc.slice(tf==='D1'?-12:-18);frame.ohlc.forEach(id=>usedBars.add(id));
  const structure=input.facts.find(f=>f.id==='structure:'+tf)?.data as {highs:{swingId:string}[];lows:{swingId:string}[]}|undefined;
  const ids=new Set([...(structure?.highs??[]),...(structure?.lows??[])].map(s=>s.swingId));
  frame.swings=frame.swings.filter(s=>ids.has(s.id));
  frame.swings.forEach(s=>s.sourceIds.forEach(id=>usedBars.add(id)));
 }
 for(const z of input.zones){const d=z.data as {formationBarIds:string[];atrBarIds:string[]};[...d.formationBarIds,...d.atrBarIds].forEach(id=>usedBars.add(id));}
 input.bars=input.bars.filter(b=>usedBars.has(b[0]));
 const selectedNews=input.facts.filter(f=>f.kind==='news').slice(0,2);
 const selectedCalendar=input.facts.filter(f=>f.kind==='calendar'&&Array.isArray(f.data)&&f.data[2]==='High'&&Date.parse(String(f.data[3]))>=Date.parse(packet.cutoff)).sort((a,b)=>Date.parse(String((a.data as unknown[])[3]))-Date.parse(String((b.data as unknown[])[3]))).slice(0,1);
 const monetaryUsable=!!packet.monetary&&packet.monetary.status!=='pending'&&packet.monetary.policyChecks.every(c=>!c.validUntil||Date.parse(c.validUntil)>Date.parse(contextValidAt));
 input.facts=input.facts.filter(f=>f.kind==='monetary'?monetaryUsable:!['macro','news','calendar'].includes(f.kind)||selectedNews.includes(f)||selectedCalendar.includes(f)||f.kind==='macro'&&['inflation-yoy','gdp-qoq'].includes((f.data as {field:string}).field)&&(f.data as {freshness:string}).freshness==='current'&&(!(f.data as {validUntil?:string}).validUntil||Date.parse((f.data as {validUntil:string}).validUntil)>Date.parse(contextValidAt)));
 for(const f of input.facts){
  if(f.kind==='macro'){const d=f.data as Record<string,unknown>;f.data=Object.fromEntries(['currency','field','value','unit','period','knownAt','validUntil','freshness','sourceRef'].map(k=>[k,d[k]]));}
  if(f.kind==='news'){const d=f.data as {title:string;excerpt:string;publishedAt:string;knownAt:string;currencies:string[];relevance:unknown;continuation:unknown;sources:unknown[]};f.data={title:d.title,excerpt:d.excerpt.slice(0,320),truncated:d.excerpt.length>320,publishedAt:d.publishedAt,knownAt:d.knownAt,currencies:d.currencies,relevance:d.relevance,continuation:d.continuation,sources:d.sources,causalityEstablished:false};}
  if(f.id==='coverage:news')f.data={selected:selectedNews.length,missingLegs:[input.base,input.quote].filter(c=>!selectedNews.some(n=>(n.data as {currencies:string[]}).currencies.includes(c))),limit:2,absenceIsNotNoEvents:true};
  if(f.id==='coverage:calendar'){const riskKnown=packet.calendar.riskKnown&&Date.parse(packet.calendar.coverage?.lastSuccessfulCheckAt??'')+6*3600000>Date.parse(contextValidAt);f.data={riskKnown,checkedAt:packet.calendar.coverage?.lastSuccessfulCheckAt??null,nearestNominalHighEvent:selectedCalendar[0]?.id??null,timing:riskKnown?'source-limited':'unknown'};}
  if(f.id==='coverage:macro')f.data={currencies:packet.macro.map(m=>({currency:m.currency,missing:m.missing,stale:m.stale})),omittedExpired:packet.macro.flatMap(m=>m.facts.filter(v=>v.validUntil&&Date.parse(v.validUntil)<=Date.parse(contextValidAt)).map(v=>m.currency+':'+v.field))};
  if(f.id==='coverage:monetary')f.data={status:monetaryUsable?packet.monetary!.status:'unavailable',method:packet.monetary?.method.version??null,review:packet.monetary?.review?.status??'missing',scope:'host-computed relative context; no directional forecast'};
 }
 const sourceIds=new Set<string>();const refs=(v:unknown)=>{if(Array.isArray(v))v.forEach(refs);else if(v&&typeof v==='object')for(const [k,x]of Object.entries(v)){if(k==='sourceRef'&&typeof x==='string')sourceIds.add(x);else refs(x);}};
 input.facts.forEach(f=>{refs(f.data);if(f.kind==='calendar')sourceIds.add(String((f.data as unknown[])[9]));});
 input.sources=input.sources.filter(s=>sourceIds.has(s.id));
 input.definitions.hostChecks='Host certifies full-history lifecycle and macro/monetary arithmetic; only supplied anchors are independently inspectable. URLs are attribution, not retrieved content. Omitted facts are not proof of absence.';
 input.definitions.scope='Independent TFs; optional gaps limit scope. No execution advice/reaction confirmation/confidence.';
 const ids=new Set([...input.bars.map(b=>b[0]),...input.zones.map(z=>z.id),...Object.values(input.timeframes).flatMap(t=>t.swings.map(s=>s.id)),...input.facts.map(f=>f.id)]);
 return {input,sourceIndex:Object.fromEntries(Object.entries(sourceIndex).filter(([id])=>ids.has(id)))};
}
export type ScenarioModelInput=ReturnType<typeof scenarioModelInput>['input'];
