// Saved context selection only. No model, collector, old pair claims or bias gates.
import {decisionOccurrences} from '../news/developments';
import type {NewsVersion} from '../news/context';
import {POLICY_PUBLISHERS,selectPolicyContext,type PolicyItem} from './currency-policy-context';
import type {SharedCalendar} from '../calendar/service.server';
import {calendarRange} from '../calendar/view';

// Pilot scope/rounding are configuration, never ticker branches in validators.
export type ScenarioInstrumentConfig={base:string;quote:string;priceDecimals:number};
export const SCENARIO_PAIRS={
 'eur-usd':{base:'EUR',quote:'USD',priceDecimals:4},
 'usd-jpy':{base:'USD',quote:'JPY',priceDecimals:2},
 'gbp-usd':{base:'GBP',quote:'USD',priceDecimals:4},
} satisfies Record<string,ScenarioInstrumentConfig>;
export const scenarioCurrencies=()=>[...new Set(Object.values(SCENARIO_PAIRS).flatMap(p=>[p.base,p.quote]))];
export type ScenarioPair=keyof typeof SCENARIO_PAIRS;
export type ContextItem={id:string;revisionId:string;title:string;excerpt:string;publishedAt:string;knownAt:string;
 eventDay:string|null;sourceIds:string[];sources:{name:string;url:string;publishedAt:string|null;knownAt:string}[];
 currencies:string[];relevance:{asset:string;reason:string}[];basis:'reviewed-event'|'official-policy';eventIdentity:'reviewed-occurrence'|'document-only';
 continuation:{reason:string;until:string;event:{id:string;title:string;currency:string;scheduledAt:string;knownAt:string}}|null};
export type WorldContext={cutoff:string;publicationId:string|null;asOf:string|null;items:ContextItem[];
 limitations:string[];omitted:{unknownLink:number;unverified:number;olderWithoutContinuation:number};
 sources:{name:string;checkedAt:string|null;status:string}[]};
const stamp=Date.parse,DAY=86400000;
const known=(v:string|null|undefined,at:number)=>!!v&&Number.isFinite(stamp(v))&&stamp(v)<=at;
// Material goes into the shared context once. A topic/case is NOT an event ID.
export function buildScenarioWorld(cutoff:string,version:NewsVersion|null,policy:Record<string,PolicyItem[]>,calendar:SharedCalendar|null):WorldContext{
 const at=stamp(cutoff),out:WorldContext={cutoff,publicationId:version?.id??null,asOf:version?.asOf??null,items:[],limitations:[],sources:[],omitted:{unknownLink:0,unverified:0,olderWithoutContinuation:0}};
 if(version&&(!known(version.asOf,at)||!known(version.publishedAt,at)))version=null;
 out.publicationId=version?.id??null;out.asOf=version?.asOf??null;
 out.sources=(version?.payload.health??[]).map(h=>({name:h.feedName??h.name,checkedAt:known(h.checkedAt,at)?h.checkedAt!:null,status:!known(h.checkedAt,at)?'unknown-at-cutoff':at-stamp(h.checkedAt!)>Math.max((h.cadenceSeconds??900)*3,3600)*1000?'STALE':h.status}));
 if(!version)out.limitations.push('Saved world-news publication unavailable at cutoff; no conclusion about absence of important events.');
 if(version?.payload.truncated||version?.payload.developments?.truncated)out.limitations.push('Retained world archive is truncated; selection cannot establish complete coverage.');
 const byEvent=new Map<string,ContextItem>();
 for(const e of decisionOccurrences(version)){
  if(!known(e.knownAt,at)||!known(e.reportedAt,at)||!e.reviewed||['retracted','contested'].includes(e.state)){out.omitted.unverified++;continue;}
  const evidence=e.evidence.filter(i=>known(i.knownAt,at)&&known(i.normalizedAt,at)&&known(i.retrievedAt,at)&&known(i.publishedAt,at));
  if(!evidence.length){out.omitted.unverified++;continue;}
  const assets=(e.decision?.assets??[]).filter(a=>[...scenarioCurrencies(),...Object.keys(SCENARIO_PAIRS)].includes(a.id));
  if(!assets.length){out.omitted.unknownLink++;continue;}
  // Only an explicit linkage to a still-upcoming saved occurrence establishes
  // continuing relevance. An open case or repeated theme does not.
  const upcoming=calendar?.events.find(c=>c.occurrenceId===e.calendarOccurrenceId&&!!c.title&&!!c.currency&&stamp(c.providerTimestamp)>at&&known(c.availableAt,at)&&known(c.observedAt,at));
  const continuation=upcoming?{reason:'Explicit link to supplied upcoming calendar occurrence',until:upcoming.providerTimestamp,event:{id:upcoming.occurrenceId,title:upcoming.title,currency:upcoming.currency,scheduledAt:upcoming.providerTimestamp,knownAt:upcoming.availableAt}}:null;
  if(at-stamp(e.reportedAt!)>7*DAY&&!continuation){out.omitted.olderWithoutContinuation++;continue;}
  const item:ContextItem={id:e.id,revisionId:e.revisionId,title:e.title,excerpt:e.summary.slice(0,1000),publishedAt:e.reportedAt!,knownAt:e.knownAt,eventDay:e.date.day,
   sourceIds:[...new Set(evidence.map(i=>i.revisionId??i.articleId))],sources:evidence.map(i=>({name:i.source,url:i.url,publishedAt:i.publishedAt??null,knownAt:i.knownAt})),
   currencies:assets.filter(a=>a.kind==='currency').map(a=>a.id),relevance:assets.map(a=>({asset:a.id,reason:a.reason})),basis:'reviewed-event',eventIdentity:'reviewed-occurrence',continuation};
  const previous=byEvent.get(e.id);if(!previous||stamp(previous.knownAt)<stamp(item.knownAt))byEvent.set(e.id,item);
 }
 out.items=[...byEvent.values()];
 // Official publisher + publisher date + existing policy headline contract.
 // Older undated-in-effect statements are not silently called ongoing policy.
 for(const currency of scenarioCurrencies())for(const p of selectPolicyContext(currency,policy[currency]??[],cutoff,false)){
  if(at-stamp(p.publishedAt)>7*DAY){out.omitted.olderWithoutContinuation++;continue;}
  if(out.items.some(e=>e.sourceIds.includes(p.id)||e.sources.some(s=>s.url===p.url)))continue;
  out.items.push({id:p.id,revisionId:p.id,title:p.headline,excerpt:(p.summary??'').slice(0,1000),publishedAt:p.publishedAt,knownAt:p.knownAt,eventDay:p.publishedAt.slice(0,10),sourceIds:[p.id],sources:[{name:p.sourceSlug,url:p.url,publishedAt:p.publishedAt,knownAt:p.knownAt}],currencies:[currency],relevance:[{asset:currency,reason:'Official central-bank policy publication: '+POLICY_PUBLISHERS[currency].sources.join(', ')}],basis:'official-policy',eventIdentity:'document-only',continuation:null});
 }
 if(out.items.some(i=>i.eventIdentity==='document-only'))out.limitations.push('Official policy documents without a reviewed occurrence link have document-level identity only; cross-document event identity is not inferred from a shared topic.');
 if(out.omitted.unverified)out.limitations.push('Some retained occurrences lack reviewed, dated evidence known at cutoff; they were not promoted to established pair facts.');
 if(out.omitted.unknownLink)out.limitations.push('Some archived events lack an explicit reviewed currency/instrument transmission link; geographic mentions alone were not used.');
 if(out.omitted.olderWithoutContinuation)out.limitations.push('Older policy/world items lack a verifiable continuing-relevance link and were excluded; archive presence is not evidence of an ongoing event.');
 if(out.sources.some(s=>s.status!=='CURRENT'||!s.checkedAt))out.limitations.push('Some source checks are unavailable or delayed; missing articles do not establish absence of important events.');
 return out;
}
export function scenarioPairNews(world:WorldContext,pair:ScenarioPair){
 const {base,quote}=SCENARIO_PAIRS[pair],currencies:readonly string[]=[base,quote];
 const candidates=world.items.filter(e=>e.relevance.some(r=>r.asset===pair||currencies.includes(r.asset))).map(e=>({...e,relevance:e.relevance.filter(r=>r.asset===pair||currencies.includes(r.asset))}));
 // Retain a relevant item for each leg first, then direct pair / official policy
 // / explicit exposure, with deterministic recency ties. No thematic merging.
 const sorted=candidates.sort((a,b)=>Number(b.relevance.some(r=>r.asset===pair))-Number(a.relevance.some(r=>r.asset===pair))||Number(b.basis==='official-policy')-Number(a.basis==='official-policy')||stamp(b.publishedAt)-stamp(a.publishedAt)||a.id.localeCompare(b.id));
 const selected:ContextItem[]=[];
 for(const currency of currencies){const first=sorted.find(e=>e.currencies.includes(currency));if(first&&!selected.some(e=>e.id===first.id))selected.push(first);}
 for(const e of sorted)if(selected.length<8&&!selected.some(s=>s.id===e.id))selected.push(e);
 return {worldPublicationId:world.publicationId,worldAsOf:world.asOf,items:selected,omittedByLimit:Math.max(0,candidates.length-selected.length),missingLegs:currencies.filter(c=>!selected.some(e=>e.currencies.includes(c))),archiveSelectionGaps:world.omitted,sources:world.sources,limitations:world.limitations,rule:'max 8 event/document references; reviewed occurrence IDs and exact document URL/revision deduplicate; document-only references are not asserted to be distinct events; one per currency where available, then direct pair / official policy / recency; excerpts max 1000 characters'};
}
export function scenarioCalendar(calendar:SharedCalendar|null,pair:ScenarioPair,cutoff:string){
 const current=calendarRange(new Date(cutoff),'week'),next=calendarRange(new Date(stamp(current.to)+DAY),'week');
 const {base,quote}=SCENARIO_PAIRS[pair],currencies:readonly string[]=[base,quote];
 const events=(calendar?.events??[]).filter(e=>currencies.includes(e.currency)&&known(e.availableAt,stamp(cutoff))&&known(e.observedAt,stamp(cutoff))&&stamp(e.providerTimestamp)>=stamp(current.from)&&stamp(e.providerTimestamp)<stamp(next.to));
 events.sort((a,b)=>Number(b.impact==='High')-Number(a.impact==='High')||stamp(a.providerTimestamp)-stamp(b.providerTimestamp)||a.occurrenceId.localeCompare(b.occurrenceId));
 const check=calendar?.coverage.lastSuccessfulCheckAt??calendar?.coverage.acquiredAt;
 const fresh=known(check,stamp(cutoff))&&stamp(cutoff)-stamp(check!)<=6*3600000;
 const weeks=calendar?.coverage.scheduleWeeks??[];
 const covered=[current,next].every(w=>weeks.some(s=>stamp(s.fromDate+'T00:00:00Z')<=stamp(w.from)+DAY&&stamp(s.toDate+'T00:00:00Z')>=stamp(w.to)-DAY));
 return {from:current.from,to:next.to,zone:'Europe/Warsaw',riskKnown:!!calendar&&fresh&&covered&&!calendar.hasMore&&events.length<=40,
  events:events.slice(0,40),omittedByLimit:Math.max(0,events.length-40),coverage:calendar?.coverage??null,
  limitations:[...(!fresh?['Calendar source check missing/stale; risk is unknown.']:[]),...(!covered?['Current/next-week membership not established.']:[]),...(calendar?.coverage.reasons??['calendar-missing']),...(events.length>40||calendar?.hasMore?['Calendar truncated; risk is unknown.']:[])]};
}
