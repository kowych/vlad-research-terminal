import {dailyEvidenceIssues,type DailyEvidenceIssue} from './daily-ai-evidence';
import {decodeDailyAiResult} from './daily-ai-contract';
import {dailyRuFields,type DailyRuFields} from './daily-ai-text-check';
import {dailyOptionalReferences,dailyLevelReference,type DailyZoneReference} from './daily-ai-references';
import {scenarioPredicates,scenarioObservation,type DailyScenario} from './daily-ai-scenario';
import {entryText,textPredicates,type DailyAiText,type DailyTranslation} from './daily-ai-language';
import {priceContextFactData} from './daily-ai-price-context';
import {deriveDailyZones,dailyZoneLocation,assessShortRoom,type ShortRoomAssessment,DAILY_ZONES_VERSION,type ZoneLevel,type ZoneContext,type ZoneHistory} from './daily-ai-zones';
import {DAILY_INSTRUMENTS,DAILY_INSTRUMENT_IDS} from '../fx-tracker/daily-scope';
import {validSmaFrame,expectedSmaClose,type DailySmaBoard} from '../fx-tracker/daily-sma';
import type {DailyAttempt} from '../fx-tracker/daily-publication';
import type {Fact,PilotPacket} from './ai-context-pilot';
import {pilotModelPacket,relativePilotRates} from './ai-context-pilot-projection';
export const DAILY_AI_VERSION='daily-ai-v1';
export const dailyCurrencies=[...new Set(DAILY_INSTRUMENTS.flatMap(i=>[i.baseCurrency,i.quoteCurrency].filter((c):c is string=>!!c&&i.assetClass==='fx')))];
export const dailyExposures=DAILY_INSTRUMENTS.map(i=>i.assetClass==='fx'?[i.baseCurrency!,i.quoteCurrency!]:['USD']);
export function dailyAiDay(at:string){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(at));return ['year','month','day'].map(k=>p.find(v=>v.type===k)!.value).join('-');}
export type DailyAiRaw={zoneHistory?:ZoneHistory[];packet:PilotPacket;sma:DailySmaBoard;refresh:DailyAttempt};
export function dailyAiSnapshot(raw:DailyAiRaw,addFact:(packet:PilotPacket,input:Partial<Fact>&Pick<Fact,'type'|'data'>)=>Fact){
 const packet=structuredClone(raw.packet);packet.facts=packet.facts.filter(f=>!f.type.startsWith('price-'));packet.coverage=[];
 const instruments=Object.fromEntries(DAILY_INSTRUMENTS.map(i=>{
  const state=raw.sma[i.id],limitations:string[]=[],levels:DailyAiLevel[]=[],exposure=i.assetClass==='fx'?[i.baseCurrency!,i.quoteCurrency!]:['USD'];
  const price=Object.fromEntries((['H4','D1'] as const).map(tf=>{const frame=state?.attempt[tf];let current=false;try{current=!!frame&&state.attempt.jobId===raw.refresh.jobId&&validSmaFrame(frame,tf)&&Date.parse(frame.closeAt!)===Date.parse(expectedSmaClose(tf,packet.localCutoff,frame.session,frame.calendar));}catch{/* unavailable */}
   if(!current)limitations.push(tf+': '+(frame?.reason??'No current verified closed-candle result for this Refresh'));
   if(!frame)return [tf,null];const fact=addFact(packet,{type:'price-'+tf,currencies:exposure,publisher:'Saved native candle archive',url:'https://twelvedata.com',availableAt:frame.bars.map(b=>b.availableAt).sort().at(-1)??null,referencePeriod:{closeAt:frame.closeAt},status:current?'current':'unavailable',data:{pair:i.id,timeframe:tf,close:frame.close,sma20:frame.sma,bias:current?frame.bias:null,cross:current?frame.cross:null,session:frame.session,reason:frame.reason,bars:frame.bars,readerVersion:state.version}});
   if(current){const bar=frame.bars.at(-1);for(const [kind,value]of [['SMA20',frame.sma],...(tf==='D1'?[['last-high',bar?.high],['last-low',bar?.low]]:[])] as [string,number|undefined|null][])if(typeof value==='number'&&Number.isFinite(value))levels.push({id:i.id+':'+tf+':'+kind,kind,value,unit:i.unit,timeframe:tf,closedAt:frame.closeAt!,session:frame.session,factId:fact.id,barId:bar?.id??null});}
   return [tf,{factId:fact.id,status:current?'current':'unavailable',close:frame.close,sma20:frame.sma,bias:current?frame.bias:null,closedAt:frame.closeAt,session:frame.session,availableAt:fact.availableAt}];}));
  if(state?.attempt.sourceErrors?.length)limitations.push(...state.attempt.sourceErrors);
  const nearest=packet.facts.filter(f=>f.type==='calendar-upcoming'&&f.currencies.some(c=>exposure.includes(c))&&Date.parse(String((f.referencePeriod as {sourceListedAt?:string})?.sourceListedAt))>Date.parse(packet.localCutoff)).sort((a,b)=>String((a.referencePeriod as {sourceListedAt:string}).sourceListedAt).localeCompare(String((b.referencePeriod as {sourceListedAt:string}).sourceListedAt)))[0];
  return [i.id,{label:i.label,assetClass:i.assetClass,unit:i.unit,baseCurrency:i.assetClass==='fx'?i.baseCurrency:null,quoteCurrency:i.quoteCurrency,exposureCurrencies:exposure,dataEligibility:price.H4?.status==='current'?(limitations.length?'limited':'eligible'):'excluded',limitations,price,relativeRates:i.assetClass==='fx'?relativePilotRates(packet,i.id,[i.baseCurrency!,i.quoteCurrency!]):null,assetContext:i.assetClass==='fx'?null:'USD context only; no own central-bank policy rate or asset-specific fundamentals collected. H4/D1 are one price channel.',zoneContext:undefined as ZoneContext|undefined,priceContext:undefined as import('./daily-ai-price-context').PriceContext|undefined,nearestHigh:nearest?{factId:nearest.id,title:nearest.data.title,sourceListedAt:(nearest.referencePeriod as {sourceListedAt:string}).sourceListedAt,timingPrecision:'unverified',limitation:'Partial known schedule; not proof of event absence.'}:null,levels}];
 }));
 if(raw.zoneHistory){const ids=new Set<string>();for(const [id,host] of Object.entries(instruments)){
  const history=raw.zoneHistory.find(r=>r.instrumentId===id)??{instrumentId:id,kind:host.assetClass==='fx'?'fx':id==='xau-usd'?'metal':'crypto',H4:[],D1:[],error:'Saved zone history unavailable'};
  let derived:ReturnType<typeof deriveDailyZones>;try{derived=deriveDailyZones(history,host.price,packet.localCutoff);}catch{derived=deriveDailyZones({...history,H4:[],D1:[],error:'Zone history validation failed'},host.price,packet.localCutoff);}
  const used=[...derived.history.H4,...derived.history.D1],availableAt=derived.availableAt;
  const fact=addFact(packet,{type:'daily-zone-context',currencies:host.exposureCurrencies,publisher:'Saved native candle archive',url:'https://twelvedata.com',availableAt,observedAt:host.price.H4?.closedAt??null,referencePeriod:{H4:{from:derived.history.H4[0]?.start??null,through:derived.history.H4.at(-1)?.end??null,count:derived.history.H4.length},D1:{from:derived.history.D1[0]?.start??null,through:derived.history.D1.at(-1)?.end??null,count:derived.history.D1.length}},status:used.length?'calculated':'unavailable',data:{version:DAILY_ZONES_VERSION,pair:id,session:derived.session,calculatedAt:new Date().toISOString(),structures:{H4:derived.context.H4.structure,D1:derived.context.D1.structure},zones:derived.zones}});
  const priceFact=addFact(packet,{type:'daily-price-context',currencies:host.exposureCurrencies,publisher:'Saved native candle archive',url:'https://twelvedata.com',availableAt:derived.priceAvailableAt,observedAt:derived.priceContext.fvg.observedThrough,referencePeriod:{H4:derived.priceContext.supportBelow.window.H4,D1:derived.priceContext.supportBelow.window.D1,knowledgeCutoff:packet.localCutoff},status:derived.priceContext.fvg.status==='available'?'calculated':'limited',data:priceContextFactData(derived.priceContext,derived.fvgZones)});host.priceContext={...derived.priceContext,factId:priceFact.id,availableAt:derived.priceAvailableAt};
  host.zoneContext=derived.context;host.levels=derived.zones.map(z=>{if(ids.has(z.id))throw Error('daily-zone-id-collision');ids.add(z.id);return {id:z.id,kind:z.kind,timeframe:z.timeframe,low:z.low,high:z.high,role:z.role,state:z.state,confirmedAt:z.confirmedAt,...(z.brokenAt?{brokenAt:z.brokenAt}:{}),...(z.retestedAt?{retestedAt:z.retestedAt}:{}),location:z.location,factId:fact.id};});
  host.levels.push(...derived.fvgZones.map(z=>({id:z.id,kind:z.kind,timeframe:z.timeframe,low:z.low,high:z.high,role:z.role,state:z.state,confirmedAt:z.confirmedAt,location:dailyZoneLocation(z.low,z.high,host.price.H4?.close??null,derived.context.meanTR14H4),factId:priceFact.id,fvg:z.fvg})));
 }}
 const common=pilotModelPacket(packet,dailyCurrencies);
 return {packet,snapshot:{version:DAILY_AI_VERSION,asOf:common.asOf,day:dailyAiDay(packet.localCutoff),refresh:{jobId:raw.refresh.jobId,startedAt:raw.refresh.startedAt,dataSavedAt:raw.refresh.finishedAt,status:raw.refresh.status,stages:raw.refresh.stages},currencies:common.currencies,instruments,events:common.events,news:common.news,sources:common.sources,limitations:common.limitations,omissions:common.omissions}};
}
export type DailyAiLevel=ZoneLevel|{id:string;kind:string;value:number;unit:string;timeframe:string;closedAt:string;session:string;factId:string;barId:string|null};
export type DailyAiSnapshot=ReturnType<typeof dailyAiSnapshot>['snapshot'];
export type DailyAiEntry={shortRoom?:ShortRoomAssessment;evidenceIssues?:DailyEvidenceIssue[];ruFields?:DailyRuFields;resolvedReferences?:DailyZoneReference[];scenario?:DailyScenario|null;scenarioNote?:string;ru?:DailyAiText;instrumentId:string;direction:'up'|'down'|'unclear';disposition:'interesting'|'watch'|'insufficient';thesis:string;reasons:string[];contradictions:string[];risks:string[];reconsider:string[];factIds:string[];poi:{levelId:string;explanation:string}[];change:{status:'first'|'maintained'|'revised'|'unavailable';reason:string;previousFactIds:string[]}};
export type DailyAiResult={bilingualVersion?:'daily-ai-bilingual-v1'|'daily-ai-bilingual-v2';summaryRu?:string;summary:string;highlights:string[];instruments:DailyAiEntry[]};
export type DailyAiHighlightNormalization={originalHighlights:string[];removed:{instrumentId:string;reason:'highlight-short-room-unknown'|'highlight-requires-interesting-and-direction'|'highlight-requires-valid-card'|'highlight-requires-current-closed-h4'|'highlight-requires-valid-primary-scenario'|'highlight-requires-valid-scenario-source'|'highlight-scenario-unavailable'|'highlight-scenario-invalidated'|'highlight-primary-rationale-contradicts-data';predicates?:string[]}[]};
export type DailyAiCardIssue={instrumentId:string;predicates:string[];originalCard?:unknown};
export type DailyAiComparisonIssue={instrumentId:string;predicates:string[];originalChange?:unknown};
// Comparison is optional evidence. Preserve its rejected block for audit; never
// repair its IDs/status/prose or let it invalidate a checked current card.
export function dailyAiComparisonIssues(result:DailyAiResult,previous:DailyAiPrior|null):DailyAiComparisonIssue[]{
 const priorIds=new Set(previous?.facts.map(f=>f.id)??[]),issues:DailyAiComparisonIssue[]=[];
 for(const entry of result.instruments){
  const change=entry.change,old=previous?.instruments.find(p=>p.instrumentId===entry.instrumentId),predicates:string[]=[];
  if(!change||typeof change!=='object'||Array.isArray(change))predicates.push('missing-or-invalid-change');
  else{
   if(typeof change.reason!=='string'||!change.reason.trim()||change.reason.length>900)predicates.push('invalid-change-reason');
   if(!Array.isArray(change.previousFactIds)||change.previousFactIds.length>6)predicates.push('invalid-previous-fact-ids');
   else if(change.previousFactIds.some(id=>typeof id!=='string'||!priorIds.has(id)))predicates.push('unknown-previous-fact-ids');
   if(!['first','maintained','revised'].includes(change.status))predicates.push('invalid-change-status');
   else if(!old&&change.status!=='first')predicates.push('no-prior-requires-first');
   else if(old&&change.status==='first')predicates.push('prior-exists-not-first');
   else if(old&&change.status==='maintained'&&(old.direction!==entry.direction||old.disposition!==entry.disposition))predicates.push('maintained-mismatch-with-prior');
  }
  if(predicates.length)issues.push({instrumentId:entry.instrumentId,predicates,originalChange:change??null});
 }
 return issues;
}
// Admission uses only the accepted card and frozen snapshot, never today's clock.
// Readers/renderers deliberately do not call this: saved selections stay saved.
export function dailyAiHighlightFailure(entry:DailyAiEntry|undefined,snapshot:DailyAiSnapshot):DailyAiHighlightNormalization['removed'][number]['reason']|null{
 if(!entry)return 'highlight-requires-valid-card';
 if(entry.shortRoom?.downgraded)return 'highlight-short-room-unknown';
 if(entry.disposition!=='interesting'||!['up','down'].includes(entry.direction))return 'highlight-requires-interesting-and-direction';
 const host=snapshot.instruments[entry.instrumentId],h4=host?.price.H4,cutoff=Date.parse(snapshot.asOf.localFacts);
 if(!host||host.dataEligibility==='excluded'||h4?.status!=='current'||!Number.isFinite(h4.close)||!Number.isFinite(h4.sma20)||!h4.closedAt||!h4.availableAt||![cutoff,Date.parse(h4.closedAt),Date.parse(h4.availableAt)].every(Number.isFinite)||Date.parse(h4.closedAt)>cutoff||Date.parse(h4.availableAt)>cutoff||!snapshot.sources[h4.factId])return 'highlight-requires-current-closed-h4';
 if(!entry.scenario||scenarioPredicates(entry.scenario,entry,host).length)return 'highlight-requires-valid-primary-scenario';
 const zone=dailyLevelReference(entry.scenario.zoneId,host);if(!zone||!snapshot.sources[zone.factId])return 'highlight-requires-valid-scenario-source';
 const observation=scenarioObservation(entry.scenario,entry,host);
 if(observation==='unavailable')return 'highlight-scenario-unavailable';
 if(observation==='invalidated')return 'highlight-scenario-invalidated';
 if(entry.evidenceIssues?.some(i=>i.path==='thesis'||i.path==='scenarioNote'||i.path.startsWith('reasons.')||i.path==='poi.'+entry.scenario!.zoneId))return 'highlight-primary-rationale-contradicts-data';
 return null;
}
export function dailyAiHighlightNormalization(original:unknown,result:DailyAiResult,snapshot?:DailyAiSnapshot,scenarioIssues:DailyAiCardIssue[]=[]):DailyAiHighlightNormalization|undefined{
 const highlights=(original as DailyAiResult).highlights,removed=highlights.filter(id=>!result.highlights.includes(id));
 return removed.length?{originalHighlights:[...highlights],removed:removed.map(instrumentId=>{const issue=scenarioIssues.find(i=>i.instrumentId===instrumentId);return {instrumentId,reason:snapshot?dailyAiHighlightFailure(result.instruments.find(e=>e.instrumentId===instrumentId),snapshot)??'highlight-requires-interesting-and-direction':'highlight-requires-interesting-and-direction',...(issue?{predicates:issue.predicates}:{} )};})}:undefined;
}
export type DailyAiPrior={basis?:Record<string,{price:DailyAiSnapshot['instruments'][string]['price'];relativeRates:DailyAiSnapshot['instruments'][string]['relativeRates']}>;highlights?:string[];runId:string;day:string;cutoff:string;completedAt:string;instruments:{instrumentId:string;direction:DailyAiEntry['direction'];disposition:DailyAiEntry['disposition'];thesis:string;reasons:string[];reconsider:string[];factIds:string[];zoneIds?:string[];scenario?:DailyScenario|null;scenarioNote?:string}[];facts:Fact[]};
export type DailyAiRevalidation={id:string;at:string;reason:string;validatorBuild:string;originalTerminalId:string;originalFinishedAt:string;responseContextId:string;responseHash:string;snapshotHash:string};
export type DailyAiState={poiIssues?:DailyAiCardIssue[];translation?:DailyTranslation;scenarioIssues?:DailyAiCardIssue[];languageIssues?:DailyAiCardIssue[];hypothesisChanges?:Record<string,{directionChanged:boolean|null;dispositionChanged:boolean|null;highlightChanged:boolean|null}>;cardIssues?:DailyAiCardIssue[];availability?:{accepted:number;total:number};comparisonIssues?:DailyAiComparisonIssue[];highlightNormalization?:DailyAiHighlightNormalization;revalidation?:DailyAiRevalidation;id:string;rootId:string;jobId:string;day:string;language:'ru'|'en';startedAt:string;finishedAt:string|null;status:'running'|'completed'|'partial'|'unavailable'|'failed'|'data-blocked';error:string|null;dataStatus:string;packet:PilotPacket|null;snapshot:DailyAiSnapshot|null;previous:DailyAiPrior|null;result:DailyAiResult|null;costMicrousd:number;unknownCalls:number;trace:unknown[]};
function priorFactIds(e:DailyAiEntry,state:DailyAiState){const host=state.snapshot!.instruments[e.instrumentId],zoneFact=e.resolvedReferences?.[0]?.factId??e.poi.map(p=>host.levels.find(l=>l.id===p.levelId)).find(l=>l&&'low'in l)?.factId;const ids=zoneFact?[zoneFact,...e.factIds.filter(id=>id!==zoneFact).slice(0,5)]:e.factIds.slice(0,6);return [...new Set([...ids,...(host.priceContext?.factId?[host.priceContext.factId]:[])])];}
export function dailyAiPrior(state:DailyAiState):DailyAiPrior{
 const entries=state.result!.instruments.filter(e=>!state.cardIssues?.some(i=>i.instrumentId===e.instrumentId)).map(e=>({instrumentId:e.instrumentId,direction:e.direction,disposition:e.disposition,thesis:e.thesis,...(e.scenario!==undefined?{scenario:e.scenario,scenarioNote:e.scenarioNote}:{}),reasons:e.reasons.slice(0,3),reconsider:e.reconsider.slice(0,3),factIds:priorFactIds(e,state),...(state.snapshot!.instruments[e.instrumentId].zoneContext?{zoneIds:[...new Set([...e.poi.map(p=>p.levelId),...(e.scenario?[e.scenario.zoneId]:[])])]}:{})})),ids=new Set(entries.flatMap(e=>e.factIds));
 return {basis:Object.fromEntries(entries.filter(e=>state.snapshot?.instruments[e.instrumentId]).map(e=>[e.instrumentId,{price:state.snapshot!.instruments[e.instrumentId].price,relativeRates:state.snapshot!.instruments[e.instrumentId].relativeRates}])),highlights:state.result!.highlights.filter(id=>entries.some(e=>e.instrumentId===id)),runId:state.id,day:state.day,cutoff:state.snapshot!.asOf.localFacts,completedAt:state.revalidation?.originalFinishedAt??state.finishedAt!,instruments:entries,facts:state.packet!.facts.filter(f=>ids.has(f.id)).map(f=>['daily-zone-context','daily-price-context'].includes(f.type)?f:({...f,data:Object.fromEntries(Object.entries(f.data).filter(([k])=>['pair','timeframe','close','sma20','bias','field','value','unit','concept','title','currency','forecast','actual','forwardPercent','methodVersion','changes','note'].includes(k)))}))};
}
export function dailyAiCardIssues(value:DailyAiResult,snapshot:DailyAiSnapshot):DailyAiCardIssue[]{
 const text=(v:unknown,max=900)=>typeof v==='string'&&!!v.trim()&&v.length<=max,list=(v:unknown)=>Array.isArray(v)&&v.length<=4&&v.every(t=>text(t)),ids=new Set(Object.keys(snapshot.sources));
 return value.instruments.flatMap(e=>{
  const host=snapshot.instruments[e.instrumentId],p:string[]=[];
  if(!host)p.push('unknown-host-instrument');
  if(!['up','down','unclear'].includes(e.direction))p.push('invalid-direction');
  if(!['interesting','watch','insufficient'].includes(e.disposition))p.push('invalid-disposition');
  if(!text(e.thesis,500))p.push('invalid-thesis');
  for(const k of ['reasons','contradictions','risks','reconsider'] as const)if(!list(e[k])||(['reasons','reconsider'].includes(k)&&!e[k]?.length))p.push('invalid-'+k);
  if(!Array.isArray(e.factIds)||e.factIds.length>10||e.factIds.some(id=>typeof id!=='string'||!ids.has(id)))p.push('invalid-current-fact-ids');
  if(host?.dataEligibility==='excluded'&&(e.direction!=='unclear'||e.disposition!=='insufficient'))p.push('excluded-data-direction');
  if(e.disposition==='insufficient'&&e.direction!=='unclear')p.push('insufficient-requires-unclear');
  if(e.disposition==='interesting'&&e.direction==='unclear')p.push('interesting-requires-direction');
  if(e.direction!=='unclear'&&(!host?.price.H4||!Array.isArray(e.factIds)||!e.factIds.includes(host.price.H4.factId)))p.push('missing-current-h4-reference');
  return p.length?[{instrumentId:e.instrumentId,predicates:p,originalCard:e}]:[];
 });
}
export function acceptDailyAiResult(value:unknown,snapshot:DailyAiSnapshot,previous:DailyAiPrior|null){
 const r=decodeDailyAiResult(value) as DailyAiResult;
 if(!r||typeof r.summary!=='string'||!r.summary.trim()||r.summary.length>1800||!Array.isArray(r.highlights)||r.highlights.length>5||new Set(r.highlights).size!==r.highlights.length||r.highlights.some(id=>typeof id!=='string'||!DAILY_INSTRUMENT_IDS.includes(id))||!Array.isArray(r.instruments)||r.instruments.length!==DAILY_INSTRUMENT_IDS.length||r.instruments.some(e=>!e||typeof e!=='object'||!DAILY_INSTRUMENT_IDS.includes(e.instrumentId))||new Set(r.instruments.map(e=>e.instrumentId)).size!==DAILY_INSTRUMENT_IDS.length)throw Error('invalid-daily-ai-result');
 const cardIssues=dailyAiCardIssues(r,snapshot),rejected=new Set(cardIssues.map(i=>i.instrumentId)),checked={...r,instruments:r.instruments.filter(e=>!rejected.has(e.instrumentId))},comparisonIssues=dailyAiComparisonIssues(checked,previous),unavailable=new Set(comparisonIssues.map(i=>i.instrumentId));
 let result={...checked,summary:cardIssues.length?(checked.instruments.length?'Analysis partially available: '+checked.instruments.length+'/'+DAILY_INSTRUMENT_IDS.length+' current conclusions.':'Current AI conclusions unavailable: no card passed validation.'):checked.summary,highlights:[...r.highlights],instruments:checked.instruments.map(e=>unavailable.has(e.instrumentId)?{...e,change:{status:'unavailable' as const,reason:'Comparison unavailable: validation failed.',previousFactIds:[]}}:e)};
 const scenarioIssues:DailyAiCardIssue[]=[],languageIssues:DailyAiCardIssue[]=[],poiIssues:DailyAiCardIssue[]=[];
 result={...result,instruments:result.instruments.map(entry=>{
  const optional=dailyOptionalReferences(entry,snapshot);if(optional.predicates.length)poiIssues.push({instrumentId:entry.instrumentId,predicates:optional.predicates,originalCard:{poi:entry.poi,ru:entry.ru}});
  let e={...entry,poi:optional.poi,resolvedReferences:optional.refs};if(Object.hasOwn(e,'scenario')||['daily-ai-bilingual-v1','daily-ai-bilingual-v2'].includes(r.bilingualVersion??'')){const predicates=scenarioPredicates(e.scenario,e,snapshot.instruments[e.instrumentId]);const z=e.scenario&&dailyLevelReference(e.scenario.zoneId,snapshot.instruments[e.instrumentId]);if(z&&!snapshot.sources[z.factId])predicates.push('unknown-scenario-source');if(typeof e.scenarioNote!=='string'||!e.scenarioNote.trim()||e.scenarioNote.length>500)predicates.push('invalid-scenario-note');if(predicates.length){scenarioIssues.push({instrumentId:e.instrumentId,predicates,originalCard:{scenario:e.scenario,scenarioNote:e.scenarioNote}});e={...e,scenario:null};}else if(z)e.resolvedReferences.push({levelId:z.id,factId:z.factId,via:'scenario'});}
  if(['daily-ai-bilingual-v1','daily-ai-bilingual-v2'].includes(r.bilingualVersion??'')){
   const original=r.instruments.find(original=>original.instrumentId===entry.instrumentId)!,fields=dailyRuFields(original,original.ru);e={...e,ruFields:fields};
   if(fields.unavailable.length)languageIssues.push({instrumentId:e.instrumentId,predicates:fields.unavailable.map(i=>i.path+':'+i.reasons.join(',')),originalCard:original.ru});
   const strict=textPredicates(original.ru,entryText(original));if(strict.length)e={...e,ru:undefined};
  }
  const evidenceIssues=dailyEvidenceIssues(e,snapshot.instruments[e.instrumentId]),room=assessShortRoom({...e,evidenceIssues},snapshot.instruments[e.instrumentId],snapshot.sources,snapshot.asOf.localFacts);
  return {...e,...(room?{shortRoom:room,disposition:room.effectiveDisposition as DailyAiEntry['disposition']}:{}),evidenceIssues};
 })};
 // A host-owned downgrade can invalidate a previously maintained comparison;
 // isolate it rather than rewriting the model's status/reason to revised.
 const policyComparisons=dailyAiComparisonIssues(result,previous).filter(i=>!unavailable.has(i.instrumentId));
 if(policyComparisons.length){comparisonIssues.push(...policyComparisons);const ids=new Set(policyComparisons.map(i=>i.instrumentId));result={...result,instruments:result.instruments.map(e=>ids.has(e.instrumentId)?{...e,change:{status:'unavailable' as const,reason:'Comparison unavailable: effective disposition changed during admission.',previousFactIds:[]}}:e)};}
 // Optional scenario/evidence failures remove only the model-proposed dot, with no autofill.
 result={...result,highlights:r.highlights.filter(id=>!dailyAiHighlightFailure(result.instruments.find(e=>e.instrumentId===id),snapshot))};
 return {result,cardIssues,comparisonIssues,scenarioIssues,languageIssues,poiIssues};
}
export function validateDailyAiResult(value:unknown,snapshot:DailyAiSnapshot,previous:DailyAiPrior|null):DailyAiResult{return acceptDailyAiResult(value,snapshot,previous).result;}
