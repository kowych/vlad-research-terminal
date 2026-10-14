import type {EnergyExposure} from './energy';
import type {NewsEvent} from './context';
export type NewsEditorial={assetExposure?:EnergyExposure;ruleVersion?:string;disposition:'essential'|'watch'|'background';reason:string;channel:string|null;caseKey:string|null;occurrenceKey:string|null;phase:string;brief?:string;actionDate?:string|null;policyAreas?:string[];reviewId?:string|null;reviewedAt?:string|null;supersededBy?:string;release?:{currency:string;kind:string;period:string;releaseDate:string}|null;calendarOccurrenceId?:string};
export type ReleaseCandidate={id:string;currency:string;title:string;day:string};
const releaseTitles:Record<string,RegExp>={employment:/^(?:Non-Farm Employment Change|Nonfarm Payrolls)$/i,inflation:/^(?:CPI|CPI Flash Estimate|Flash CPI|Core CPI)(?:\s+y\/y)?$/i,'services-pmi':/^ISM Services PMI$/i,'manufacturing-pmi':/^ISM Manufacturing PMI$/i,tankan:/^Tankan Manufacturing Index$/i};
// A link is a reviewed schedule association, not an imported FF result or
// surprise calculation. Ambiguous names/dates fail closed.
export function associateRelease(editorial:NewsEditorial,candidates:ReleaseCandidate[]){
 const release=editorial.release;if(!release)return editorial;
 const pattern=releaseTitles[release.kind];if(!pattern)return editorial;
 const matching=candidates.filter(c=>c.currency===release.currency&&c.day===release.releaseDate&&pattern.test(c.title));
 return matching.length===1?{...editorial,calendarOccurrenceId:matching[0].id}:editorial;
}
export function markCaseUpdates(events:NewsEvent[]):NewsEvent[]{
 const leaders=new Map<string,NewsEvent>();
 for(const e of events){const ed=e.editorial;if(!ed?.caseKey||ed.disposition!=='essential')continue;
  const previous=leaders.get(ed.caseKey);
  // Prefer the latest action and, on that date, its primary evidence.
  if(!previous||(e.editorial?.actionDate??e.occurredAt.slice(0,10))>(previous.editorial?.actionDate??previous.occurredAt.slice(0,10))||((e.editorial?.actionDate??e.occurredAt.slice(0,10))===(previous.editorial?.actionDate??previous.occurredAt.slice(0,10))&&e.verification==='OFFICIAL'&&previous.verification!=='OFFICIAL'))leaders.set(ed.caseKey,e);
 }
 return events.map(e=>{const leader=e.editorial?.caseKey?leaders.get(e.editorial.caseKey):null;return leader&&leader.id!==e.id&&e.editorial?.disposition==='essential'?{...e,editorial:{...e.editorial,supersededBy:leader.id}}:e;});
}
export function essentialNews<T extends {relevance:string;editorial?:NewsEditorial}>(events:T[]){return events.filter(e=>e.relevance==='MARKET_MOVING'&&!e.editorial?.supersededBy);}

// Reviewed action dates describe the event; article republication must not
// change the displayed occurrence day. Exact instants use Warsaw time.
export function formatNewsDate(event:Pick<NewsEvent,'occurredAt'|'timeBasis'|'editorial'>){
 const day=event.editorial?.actionDate;
 if(event.timeBasis==='unknown'&&!day)return 'DATE UNKNOWN';
 const value=day?day+'T12:00:00Z':event.occurredAt;
 if(!Number.isFinite(Date.parse(value)))return 'DATE UNKNOWN';
 return new Date(value).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:day?'UTC':'Europe/Warsaw'}).toUpperCase()+(event.timeBasis==='unknown'?' · TIME UNKNOWN':'');
}

export function isNewsInPeriod(event:Pick<NewsEvent,'occurredAt'|'timeBasis'|'editorial'>,reference:number,duration:number){
 const day=event.editorial?.actionDate;
 if(day&&(event.editorial?.reviewId||event.timeBasis==='unknown')){
  // A date-only occurrence is visible throughout its civil day. A synthetic
  // noon instant would hide today's releases until the afternoon.
  const civilDay=(at:number)=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(at));const value=(kind:string)=>parts.find(p=>p.type===kind)!.value;return value('year')+'-'+value('month')+'-'+value('day');};
  return Number.isFinite(reference)&&day>=civilDay(reference-duration)&&day<=civilDay(reference);
 }
 const at=Date.parse(event.occurredAt);return Number.isFinite(at)&&at<=reference&&at>=reference-duration;
}
