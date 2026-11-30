import {createHash} from 'node:crypto';
import {scenarioModelInput} from './daily-scenario-model-input';
import {detectScenario,scenarioSeries,CALIBRATION_VARIANTS,knownBar,type ScenarioBar,type Timeframe,type DetectedZone} from './daily-scenario-detectors';
import {fxSessionWindow,fxSessionLabel,shiftSessionLabel,sessionWeekday,nextFxH4Boundary} from '../market/fx-session-clock.mjs';
import {SCENARIO_PAIRS,scenarioPairNews,scenarioCalendar,type ScenarioPair,type WorldContext} from './daily-scenario-context';
import type {SharedCalendar} from '../calendar/service.server';
import type {currencyMacroFacts} from './currency-research-facts';
import type {MonetaryBoard} from './monetary-support.server';
import type {MarketPrice} from '../market/prices';

export const SCENARIO_PACKET_VERSION='daily-scenario-v1-packet-bb-1';
type Macro=ReturnType<typeof currencyMacroFacts>;
export type ScenarioInputs={pair:ScenarioPair;cutoff:string;revisions:ScenarioBar[];qualityIssues?:string[];
 price:Omit<MarketPrice,'bars'>|null;world:WorldContext;calendar:SharedCalendar|null;
 macro:Record<string,Macro>;monetary:MonetaryBoard|null;sourceLimitations?:string[]};
const H4=14400000,DAY=86400000,stamp=Date.parse;
const iso=(t:number)=>new Date(t).toISOString();
export function expectedScenarioClose(tf:Timeframe,cutoff:string){
 const at=stamp(cutoff);if(!Number.isFinite(at))throw Error('Invalid packet cutoff');
 if(tf==='D1'){
  let label=fxSessionLabel(at);
  for(let i=0;i<10;i++,label=shiftSessionLabel(label,-1)!){const w=fxSessionWindow(label);if(![0,6].includes(sessionWeekday(label))&&w.end<=at)return iso(w.end);}
 }else{
  let start=nextFxH4Boundary(at-8*DAY),last:number|null=null;
  while(start!==null&&start+H4<=at){last=start+H4;start=nextFxH4Boundary(start);}
  if(last!==null)return iso(last);
 }
 throw Error('Could not establish expected closed session');
}
const compact=(b:ScenarioBar)=>({id:b.id,inputId:b.inputId,start:b.start,end:b.end,open:b.open,high:b.high,low:b.low,close:b.close,availableAt:b.availableAt,collectedAt:b.collectedAt??b.availableAt,...(b.sessionDate?{sessionDate:b.sessionDate,sessionId:b.sessionId}:{})});
// One nearest zone per side, not a quota per kind or an old nearest-five list.
// No extra distant levels are added to fill a limit. No strategy distance
// threshold has been approved: show the exact distance, never call it 'near'.
export function selectScenarioZones(zones:DetectedZone[],bars:ScenarioBar[],reference:number|null){
 if(reference===null||!bars.length)return [];
 const eligible=zones.filter(z=>z.lifecycle.state==='untouched');
 const distance=(z:DetectedZone)=>Math.min(Math.abs(z.formation.low-reference),Math.abs(z.formation.high-reference));
 const order=(a:DetectedZone,b:DetectedZone)=>distance(a)-distance(b)||stamp(b.formation.confirmedAt)-stamp(a.formation.confirmedAt)||a.formation.id.localeCompare(b.formation.id);
 return [eligible.filter(z=>z.formation.low>reference).sort(order)[0],eligible.filter(z=>z.formation.high<reference).sort(order)[0]].filter((z):z is DetectedZone=>!!z);
}
function timeframe(input:ScenarioInputs,tf:Timeframe,series:ReturnType<typeof scenarioSeries>,through:string){
 const detected=detectScenario({instrumentId:input.pair,timeframe:tf,bars:series[tf],lifecycleBars:series.H4,priceThrough:through,knowledgeCutoff:input.cutoff,variant:CALIBRATION_VARIANTS[1],qualityIssues:[...series.issues,...(input.qualityIssues??[])]});
 const bars=detected.bars.slice(-120),last=bars.at(-1),expected=expectedScenarioClose(tf,input.cutoff);
 const issues=[...detected.issues];
 if(!last||stamp(last.end)!==stamp(expected))issues.push('expected-closed-candle-missing: '+expected);
 if(bars.length<120)issues.push('history-short: '+bars.length+'/120 closed candles');
 for(let i=1;i<bars.length;i++){
  const previous=bars[i-1],b=bars[i];
  const expectedStart=tf==='H4'?nextFxH4Boundary(stamp(previous.start)+H4-1):fxSessionWindow(nextBusinessLabel(previous.sessionDate!)).start;
  if(expectedStart!==stamp(b.start)){issues.push('history-gap: '+previous.end+' → '+b.start);break;}
 }
 const usable=!!last&&stamp(last.end)===stamp(expected)&&bars.length>=120&&!issues.some(s=>/history-gap|invalid-source|conflicting-source|source-quarantine/.test(s));
 const quote=input.price,quoteKnown=quote&&quote.instrumentId===input.pair&&Number.isFinite(quote.price)&&stamp(quote.date)<=stamp(input.cutoff)&&quote.generatedAt&&stamp(quote.generatedAt)<=stamp(input.cutoff);
 // Compare to a dated saved observation, or the dated TF close. Never relabel
 // stale price as the market's current position relative to a zone.
 const reference=quoteKnown?{value:quote.price,at:quote.date,acquiredAt:quote.generatedAt,datePrecision:/^\d{4}-\d{2}-\d{2}$/.test(quote.date)?'day':'timestamp',basis:'saved-price' as const}:{value:last?.close??null,at:last?.end??null,acquiredAt:last?.collectedAt??null,datePrecision:'timestamp',basis:'timeframe-close' as const};
 const selected=selectScenarioZones(detected.zones,bars,reference.value);
 const ohlcIds=new Set(bars.map(b=>b.id));
 const anchorMap=new Map<string,ReturnType<typeof compact>>();
 const zoneRows=selected.map(z=>{
  for(const b of z.formation.evidence)if(!ohlcIds.has(b.id))anchorMap.set(b.id,compact(b));
  const f=z.formation;
  return {formation:{...f,evidence:undefined},qualification:z.qualification,lifecycle:z.lifecycle,
   side:f.low>reference.value!?'above':'below',distance:{absolute:Math.min(Math.abs(f.low-reference.value!),Math.abs(f.high-reference.value!)),atr:Math.min(Math.abs(f.low-reference.value!),Math.abs(f.high-reference.value!))/f.atr,reference},
   scope:usable&&stamp(through)>=stamp(expectedScenarioClose('H4',input.cutoff))?'as-of-saved-observation':'historical',
   lifecycleProof:{source:'retained-native-H4',from:f.kind.startsWith('swing')?f.evidence.find(b=>b.id===f.formationBarIds[1])?.end??f.confirmedAt:f.confirmedAt,through:z.lifecycle.checkedThrough,
    knownAt:input.cutoff,barCount:series.H4.filter(b=>stamp(b.start)>=stamp(f.confirmedAt)&&stamp(b.start)<stamp(through)).length,
    digest:createHash('sha256').update(JSON.stringify(series.H4.filter(b=>stamp(b.end)>=stamp(f.confirmedAt)&&stamp(b.start)<stamp(through)).map(compact))).digest('hex'),verification:'host checked complete H4 lifecycle, inclusive first touch, no unobserved crossing; raw archive retained'}};
 });
 const swingRows=detected.zones.filter(z=>z.formation.kind.startsWith('swing-')).slice(-16).map(z=>({id:z.formation.id,sourceRevision:z.formation.sourceRevision,kind:z.formation.kind,price:z.formation.low,formedAt:z.formation.formedAt,confirmedAt:z.formation.confirmedAt,knownAt:z.formation.knownAt,sourceIds:z.formation.formationBarIds,lifecycle:z.lifecycle.state}));
 // Include source proof for the last two highs AND lows, even when they fall
 // outside the raw display window. No arbitrary recent-16 truncation of state.
 const stateIds=new Set([...detected.structure.highs,...detected.structure.lows].map(s=>s.id));
 for(const z of detected.zones.filter(z=>stateIds.has(z.formation.id)||swingRows.some(s=>s.id===z.formation.id))){
  for(const b of z.formation.evidence)if(!ohlcIds.has(b.id))anchorMap.set(b.id,compact(b));
  if(!swingRows.some(s=>s.id===z.formation.id))swingRows.push({id:z.formation.id,sourceRevision:z.formation.sourceRevision,kind:z.formation.kind,price:z.formation.low,formedAt:z.formation.formedAt,confirmedAt:z.formation.confirmedAt,knownAt:z.formation.knownAt,sourceIds:z.formation.formationBarIds,lifecycle:z.lifecycle.state});
 }
 return {timeframe:tf,status:usable?'usable':'historical-or-insufficient',expectedClosedAt:expected,lastClosedAt:last?.end??null,marketThrough:through,
  session:tf==='D1'?'07:00 Australia/Sydney; six native H4 intervals; not verified against broker/TradingView D1':'native H4 / Sydney-aligned clock',
  ohlc:bars.map(compact),structure:detected.structure,swings:swingRows,zones:zoneRows,anchors:[...anchorMap.values()],issues:[...new Set(issues)],
  selection:{rule:'one nearest verified untouched zone above and below the dated reference per TF, across FVG/swing kinds; no extra levels to fill slots; max 4 per pair; distances shown, no near/far strategy threshold',swingSequence:'last 16 confirmed swings, plus any last-two highs/lows outside that list; source anchors retained',qualified:detected.zones.length,untouched:detected.zones.filter(z=>z.lifecycle.state==='untouched').length,selected:zoneRows.length},
  historyMode:'retained revisions known by cutoff; earlier formation date does not imply historical real-time availability'};
}
function nextBusinessLabel(label:string){let next=shiftSessionLabel(label,1)!;while([0,6].includes(sessionWeekday(next)))next=shiftSessionLabel(next,1)!;return next;}
function buildScenarioPacketBase(input:ScenarioInputs){
 if(!SCENARIO_PAIRS[input.pair])throw Error('Unsupported scenario pair');
 if(input.world.cutoff!==input.cutoff)throw Error('World context cutoff differs from packet');
 const series=scenarioSeries(input.revisions,input.cutoff);
 const observed=series.H4.filter(b=>knownBar(b)<=stamp(input.cutoff)).map(b=>Math.min(stamp(b.end),stamp(b.collectedAt??b.availableAt),stamp(input.cutoff))).filter(Number.isFinite);
 const through=iso(observed.length?Math.max(...observed):stamp(input.cutoff));
 const timeframes={D1:timeframe(input,'D1',series,through),H4:timeframe(input,'H4',series,through)};
 const usable=Object.values(timeframes).filter(t=>t.status==='usable').length;
 const instrument=SCENARIO_PAIRS[input.pair],currencies:readonly string[]=[instrument.base,instrument.quote];
 const price=input.price&&input.price.instrumentId===input.pair&&Number.isFinite(input.price.price)&&stamp(input.price.date)<=stamp(input.cutoff)&&!!input.price.generatedAt&&stamp(input.price.generatedAt)<=stamp(input.cutoff)?input.price:null;
 // A quote is current only when acquired inside the latest expected native H4
 // interval. Candle completeness is independently checked above.
 const lastH4=stamp(expectedScenarioClose('H4',input.cutoff));
 const priceCurrent=!!price&&stamp(price.date)>=lastH4&&stamp(price.generatedAt!)>=lastH4;
 const macro=currencies.map(currency=>({currency,...(input.macro[currency]??{facts:[],missing:['all'],stale:[]})}));
 const monetary=input.monetary?{status:input.monetary.status,cutoff:input.monetary.cutoff,method:input.monetary.method,review:input.monetary.review??null,policyChecks:input.monetary.policyChecks?.filter(c=>currencies.includes(c.currency as never))??[],rows:input.monetary.rows.filter(r=>currencies.includes(r.currency as never)),issues:input.monetary.issues}:null;
 const packet={version:SCENARIO_PACKET_VERSION,pair:input.pair,instrument,cutoff:input.cutoff,calibration:'B/B — ATR14 0.75 / body 50%; swing 0.75 ATR, 2 following closes',
  status:usable===2?'technical-ready':usable?'technical-partial':'input-blocked',timeframes,
  sourceHistory:{from:series.H4[0]?.start??null,through,h4Revisions:input.revisions.length,scope:'bounded retained archive; no claim about formations older than the loaded history; first 15 bars only warm up ATR14'},
  price:price?{...price,datePrecision:/^\d{4}-\d{2}-\d{2}$/.test(price.date)?'day':'timestamp',status:priceCurrent?'current-saved-observation':/^\d{4}-\d{2}-\d{2}$/.test(price.date)&&stamp(price.date)+DAY>lastH4&&stamp(price.generatedAt!)>=lastH4?'time-unverified':'stale',positionUse:priceCurrent?'dated observation only; no live reaction/entry':'historical distance only; not current location'}:null,
  macro,monetary,news:scenarioPairNews(input.world,input.pair),calendar:scenarioCalendar(input.calendar,input.pair,input.cutoff),
  limitations:[...(input.sourceLimitations??[]),...Object.entries(timeframes).filter(([,t])=>t.status!=='usable').map(([tf])=>tf+' not suitable at cutoff; only historical evidence available'),...(!priceCurrent?['No current saved price; all zone distances are dated historical comparisons.']:[]),...macro.flatMap(m=>m.missing.length||m.stale.length?[m.currency+' macro incomplete/stale: '+[...m.missing,...m.stale].join(', ')]:[]),...(!monetary||monetary.status==='pending'?['Monetary support unavailable; technical scope remains independent.']:[]),
   'No entry, stop, targets, reaction confirmation, numerical confidence, old claims or 20-session bias contract.']};
 return packet;
}
export type ScenarioPacketBase=ReturnType<typeof buildScenarioPacketBase>;
export function buildScenarioPacket(input:ScenarioInputs){
 const packet=buildScenarioPacketBase(input);
 const {input:modelInput,sourceIndex}=scenarioModelInput(packet);
 const serialized=JSON.stringify(modelInput),bytes=Buffer.byteLength(serialized);
 return {...packet,modelInput,sourceIndex,size:{bytes,technicalBytes:Buffer.byteLength(JSON.stringify(packet)),characters:serialized.length,estimatedTokens:Math.ceil(serialized.length/3),tokenEstimate:'conservative character estimate of compact model input only; full source IDs/lineage retained in technical packet; no request',over150KB:bytes>150000}};
}
export type ScenarioPacket=ReturnType<typeof buildScenarioPacket>;
