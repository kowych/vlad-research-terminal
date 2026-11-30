import {PILOT_PAIRS,type Fact,type PilotPacket,type PilotPair} from './ai-context-pilot';
import gbpForward from '../../data/rate-expectations-v1.json';
import discountForward from '../../data/rate-expectations-discount-v1.json';
type Fields=Record<string,unknown>;
const record=(value:unknown):Fields=>value&&typeof value==='object'&&!Array.isArray(value)?value as Fields:{};
const rows=(value:unknown):Fields[]=>Array.isArray(value)?value.map(record):[];
const select=(value:unknown,keys:readonly string[])=>Object.fromEntries(keys.filter(k=>Object.hasOwn(record(value),k)).map(k=>[k,record(value)[k]]));
function period(f:Fact){
 if(f.referencePeriod===null||typeof f.referencePeriod!=='object')return f.referencePeriod;
 if(f.type==='release')return select(f.referencePeriod,['period_label','period_start','period_end','source_url','evidence_note','observed_at','available_at']);
 return select(f.referencePeriod,['start','end','closeAt','expectedClose','sourceListedAt','timingPrecision']);
}
function factData(f:Fact,packet:PilotPacket):Fields{
 const d=f.data;
 switch(f.type){
  case 'price-H4':case 'price-D1':return {...select(d,['pair','timeframe','close','sma20','bias','session','reason','readerVersion']),unit:'quote per base',cross:d.cross===null?null:select(d.cross,['direction','closedAt','previousClose','previousSma'])};
  case 'calendar-upcoming':return select(d,['title','impact','currency','forecast','previous','actual','releaseStatus','identityQuality','timingPrecision','providerLocalDate','elapsedByProviderTimestamp']);
  case 'release':{
   const s=record(d.schedule),r=record(d.result);
   return {title:s.title,currency:s.currency_code,impact:s.impact,scheduledAt:s.provider_timestamp,actual:r.actual_text,unit:r.unit,
    schedule:select(s,['forecast_text','previous_text','observed_at','available_at']),
    baseline:{sameEvent:d.baselineSameEvent,forecast:r.baseline_forecast,previous:r.baseline_previous,scheduledAt:r.baseline_time,observedAt:r.baseline_observed,availableAt:r.baseline_available},
    reportedForecast:r.reported_forecast_text,reportedPrevious:r.reported_previous_text,revisedPrevious:r.revised_previous_text,
    comparison:select(d.comparison,['available','value','label','reason'])};
  }
  case 'macro':{
   const definition=record(d.definition);
   return {...select(d,['field','value','unit','concept','frequency','vintage','transform','releaseStatus','latestReleaseVerified']),
    ...select(definition,['nativeUnit','seasonalAdjustment','geography','composition','growthBasis','basket','indexBaseYear','historyBasis','referenceBasis','notOfficialReleaseProof']),
    ...(d.transform&&d.transform!=='native'?{transformInputs:rows(d.inputs).map(p=>select(p,['value','period','knownAt','unit']))}:{})};
  }
  case 'policy-reference':{
   const forward=packet.facts.find(p=>p.type==='forward'&&p.currencies.some(c=>f.currencies.includes(c)));
   return {...select(d,['rate','score','unroundedScore','scoreChange']),unit:'percent per annum / score',change6m:d.change,
    historicalReferences:rows(d.evidence).map(p=>select(p,['date','value','knownAt','publishedAt','vintage'])),
    ...select(record(d.definition).source,['historyBasis','referenceBasis','notOfficialReleaseProof']),forwardFact:forward?.id??null};
  }
  case 'forward':{
   const evidence=rows(d.evidence),times=evidence.flatMap(e=>typeof e.knownAt==='string'?[e.knownAt]:[]).sort((a,b)=>Date.parse(a)-Date.parse(b));
   const method=f.currencies.includes('GBP')?gbpForward:discountForward;
   const expectation=record(packet.facts.find(p=>p.type==='policy-reference'&&p.currencies.some(c=>f.currencies.includes(c)))?.data.expectation);
   // The archived window wins; a version-matched method supplies its existing
   // calculation semantics, never a newly inferred model convention.
   const reviewed=d.methodVersion===method.version;
   return {...select(d,['benchmark','methodVersion','forwardPercent','issues']),unit:'percent per annum',window:{...select(expectation,['startYears','endYears']),...(reviewed?{startYears:expectation.startYears??method.startYears,endYears:expectation.endYears??method.endYears,calculation:select(method,['timeBasis','inputUnit','outputUnit','interpolation'])}:{calculation:'Unreviewed method; calculation semantics unavailable.'})},changes:rows(d.changes).map(c=>select(c,['steps','issues','rollingBp','rollDownBp','elapsedDays','sameWindowBp','referenceDate'])),evidenceTiming:{firstKnownAt:times[0]??null,lastKnownAt:times.at(-1)??null,publishedAt:[...new Set(evidence.map(e=>e.publishedAt??null))]}};
  }
  case 'world':return select(d,['title','excerpt','countries','note']);
  case 'policy':return select(d,['title','excerpt','note']);
  case 'official-feed':return select(d,['title','excerpt']);
  case 'official-page':return select(d,['sourceRef','title','excerpt','truncated','note']);
  default:throw Error('unreviewed-context-fact-type');
 }
}
function omissions(packet:PilotPacket,currencies:readonly string[]=['USD','EUR','GBP','JPY']){
 const o=packet.omissions,calendar=record(o.calendar),coverage=record(calendar.coverage),board=record(o.policyBoard);
 return {
  macroMissing:Object.fromEntries(currencies.map(c=>[c,o[c+'MacroMissing']??[]])),
  calendar:{hasMore:calendar.hasMore??null,countsByCurrency:Object.fromEntries(Object.entries(record(calendar.countsByCurrency)).map(([c,v])=>[c,select(v,['total','upcomingHigh','omittedHigh'])])),
   coverage:{...select(coverage,['status','reasons','acquiredAt','availableAt','sourceAgeSeconds','lastSuccessfulCheckAt']),capabilities:select(coverage.capabilities,['actuals','actualsCoverage','verifiedTiming','verifiedRangeCompleteness','resultContractVersion']),
    scheduleWeeks:rows(coverage.scheduleWeeks).map(w=>select(w,['fromDate','toDate','acquiredAt','availableAt']))}},
  policyBoard:{...select(board,['status','issues']),review:select(board.review,['status','validUntil','publishedAt'])},
  world:select(o.world,['total','omitted','truncated']),worldSelection:select(o.worldSelection,['archiveCount','notMatched','basis']),
  worldPublication:o.worldPublication===null?null:select(o.worldPublication,['id','asOf','publishedAt','limitations'])
 };
}

const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
export function nearestPilotEvent(packet:PilotPacket,pair:PilotPair){
 const id=packet.coverage.find(c=>c.pair===pair)?.nearestHigh,f=id?packet.facts.find(f=>f.id===id):null;
 return f?{factId:f.id,title:String(f.data.title??''),currency:f.data.currency??f.currencies[0]??null,sourceListedAt:record(f.referencePeriod).sourceListedAt??null,timingPrecision:'unverified',limitation:'Nearest known High in a partial calendar; not proof that no other event exists.'}:null;
}
export function relativePilotRates(packet:PilotPacket,pair:string,legs:readonly string[]=PILOT_PAIRS[pair as PilotPair]){
 const [base,quote]=legs,find=(currency:string,type:string)=>packet.facts.find(f=>f.type===type&&f.currencies.includes(currency)),bf=find(base,'forward'),qf=find(quote,'forward'),bd=bf?factData(bf,packet):{},qd=qf?factData(qf,packet):{},bw=record(bd.window),qw=record(qd.window),bc=record(bw.calculation),qc=record(qw.calculation);
 const reasons:string[]=[];
 if(!bf||!qf||bf.status!=='calculated'||qf.status!=='calculated'||!number(bd.forwardPercent)||!number(qd.forwardPercent))reasons.push('One or both saved forwards unavailable.');
 if(!bf?.referencePeriod||bf.referencePeriod!==qf?.referencePeriod)reasons.push('Valuation dates differ or are unknown.');
 if(!number(bw.startYears)||!number(bw.endYears)||bw.startYears!==qw.startYears||bw.endYears!==qw.endYears||bc.outputUnit!==qc.outputUnit||typeof bc.outputUnit!=='string'||!bc.outputUnit.includes('ACT/365F'))reasons.push('Forward windows or calculation bases differ/are unreviewed.');
 if(Array.isArray(bd.issues)&&bd.issues.length||Array.isArray(qd.issues)&&qd.issues.length)reasons.push('Saved forward has issues.');
 const bChange=rows(bd.changes)[0],qChange=rows(qd.changes)[0],changesComparable=!reasons.length&&bChange&&qChange&&bChange.referenceDate&&bChange.referenceDate===qChange.referenceDate&&bChange.steps===qChange.steps&&bChange.elapsedDays===qChange.elapsedDays&&number(bChange.sameWindowBp)&&number(qChange.sameWindowBp)&&!(Array.isArray(bChange.issues)&&bChange.issues.length)&&!(Array.isArray(qChange.issues)&&qChange.issues.length);
 const bp=packet.facts.find(f=>f.type==='macro'&&f.currencies.includes(base)&&f.data.field==='policy-rate'),qp=packet.facts.find(f=>f.type==='macro'&&f.currencies.includes(quote)&&f.data.field==='policy-rate'),policyDate=record(bp?.referencePeriod).start,quoteDate=record(qp?.referencePeriod).start,policyComparable=!!policyDate&&policyDate===quoteDate&&number(bp?.data.value)&&number(qp?.data.value)&&bp?.data.unit===qp?.data.unit;
 return {baseCurrency:base,quoteCurrency:quote,
  policy:{baseFactId:bp?.id??null,quoteFactId:qp?.id??null,basePercent:bp?.data.value??null,quotePercent:qp?.data.value??null,baseEffectiveDate:policyDate??null,quoteEffectiveDate:quoteDate??null,baseMinusQuoteSpreadPp:policyComparable?(bp!.data.value as number)-(qp!.data.value as number):null,limitation:'Dated observations; different dates are not compared and latest policy verification may be missing.'},
  forwards:{baseFactId:bf?.id??null,quoteFactId:qf?.id??null,basePercent:bd.forwardPercent??null,quotePercent:qd.forwardPercent??null,baseValuationDate:bf?.referencePeriod??null,quoteValuationDate:qf?.referencePeriod??null,window:bw,quoteWindow:qw,comparable:reasons.length===0,baseMinusQuoteSpreadPp:!reasons.length?(bd.forwardPercent as number)-(qd.forwardPercent as number):null,sameWindowDifferentialChangeBp:changesComparable?(bChange.sameWindowBp as number)-(qChange.sameWindowBp as number):null,changeReferenceDates:{base:bChange?.referenceDate??null,quote:qChange?.referenceDate??null},changeSteps:{base:bChange?.steps??null,quote:qChange?.steps??null},limitations:[...reasons,...(!changesComparable?['Same-window change comparison unavailable; no substitution of rolling change.']:[]),'OIS contains premia. A 0.5–0.75 year overnight-rate window is not a 5-day FX forecast.']}};
}

// Human-readable projection of the immutable evidence, identical for every
// question. No text codec, positional rows, keyword selection or field trimming.
export function pilotModelPacket(packet:PilotPacket,selectedCurrencies:readonly string[]=['USD','EUR','GBP','JPY']){
 const fact=(f:Fact)=>({factId:f.id,status:f.status,dates:{publishedAt:f.sourcePublishedAt,datePrecision:f.datePrecision,availableAt:f.availableAt,observedAt:f.observedAt,checkedAt:f.checkedAt,validUntil:f.validUntil},period:period(f),...factData(f,packet)});
 const currencies=Object.fromEntries(selectedCurrencies.map(currency=>{const of=(type:string)=>packet.facts.filter(f=>f.type===type&&f.currencies.includes(currency)),macro=of('macro'),policy=macro.find(f=>f.data.field==='policy-rate');return [currency,{policy:{observation:policy?fact(policy):null,reference:of('policy-reference').map(fact),statements:of('policy').map(fact),note:'Reference and macro policy observations can repeat the same underlying source; not independent corroboration.'},macro:Object.fromEntries(['inflation-yoy','core-inflation-yoy','gdp-qoq','unemployment-rate'].map(field=>{const f=macro.find(f=>f.data.field===field);return [field,f?fact(f):null];})),expectations:of('forward').map(fact),missing:packet.omissions[currency+'MacroMissing']??[]}];}));
 const pairs=Object.fromEntries(packet.scope.map(pair=>{const c=packet.coverage.find(c=>c.pair===pair),price=(id:string|null|undefined)=>{const f=packet.facts.find(f=>f.id===id);return f?fact(f):null;};return [pair,{base:PILOT_PAIRS[pair][0],quote:PILOT_PAIRS[pair][1],dataEligibility:c?.dataEligibility??'excluded',limitations:c?.reasons??['Coverage unavailable'],price:{H4:price(c?.h4),D1:price(c?.d1),note:'H4 and D1 are separate timeframes of ONE price channel, not independent economic confirmations.'},relativeRates:relativePilotRates(packet,pair),nearestHigh:nearestPilotEvent(packet,pair),policyFactIds:packet.facts.filter(f=>f.type==='policy'&&f.currencies.some(currency=>(PILOT_PAIRS[pair] as readonly string[]).includes(currency))).map(f=>f.id),sharedNewsFactIds:packet.facts.filter(f=>f.type==='world').map(f=>f.id)}];}));
 const sources=Object.fromEntries(packet.facts.map(f=>[f.id,{publisher:f.publisher,url:f.url,readExtent:f.readExtent,acquisition:f.acquisition,rights:f.rights}]));
 return {version:'semantic-snapshot-v1' as const,asOf:{localFacts:packet.localCutoff,includingOfficialReads:packet.evidenceCutoff},currencies,pairs,events:{upcoming:packet.facts.filter(f=>f.type==='calendar-upcoming').map(fact),releases:packet.facts.filter(f=>f.type==='release').map(fact),coverage:omissions(packet,selectedCurrencies).calendar},news:{world:packet.facts.filter(f=>f.type==='world').map(fact),official:packet.facts.filter(f=>f.type.startsWith('official-')).map(fact)},sources,limitations:packet.limitations,omissions:omissions(packet,selectedCurrencies),formatNote:'All collected semantic facts supplied without question-dependent selection. Raw bars/revision certificates and collector-excluded items remain in the immutable archive. Null means unknown; archive availability is not a publication timestamp.'};
}
export type PilotSemanticSnapshot=ReturnType<typeof pilotModelPacket>;
export function pilotModelTools(receipts:unknown[],packet:PilotPacket){
 const ids=new Set(packet.facts.map(f=>f.id));const ref=(v:unknown)=>{const id=record(v).id;if(typeof id!=='string'||!ids.has(id))throw Error('unresolved-tool-reference');return id;};
 return receipts.map(v=>{const r=record(v),result=record(r.result);return {name:r.name,args:r.args,counters:r.counters,result:result.error?select(result,['error','readExtent']):Array.isArray(result.items)?{factIds:result.items.map(ref),note:result.note}:{factId:ref(result)}};});
}
