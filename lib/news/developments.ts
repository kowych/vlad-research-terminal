import type {NewsEvent, NewsInput, NewsVersion} from './context';
import {decisionNews,type DecisionNews} from './decision';

export type ClaimState = 'reported' | 'contested' | 'corrected' | 'retracted';
export type TimelineEvidence = NewsInput & {title: string; summary: string | null; knownAt: string; basis: 'item-revision' | 'editorial-review' | 'legacy-snapshot'};
export type AttributedClaim = {key: string; speaker: string; text: string; state: ClaimState; articleIds: string[]; contradicts?: string};
export type OccurrenceRole = {role: 'actor' | 'target' | 'location' | 'claimant' | 'affected' | 'policy-area'; label: string; country?: string; entityId?: string; claimKey: string};
export type NewsOccurrence = {
 decision?: DecisionNews|null;
 id: string; revisionId: string; knownAt: string; previousRevisionId: string | null;
 title: string; summary: string; actionType: string; phase: string;
 date: {precision: 'date' | 'unknown'; day: string | null; basis: string};
 reportedAt: string | null; channel: 'essential' | 'context'; state: ClaimState;
 caseSlugs: string[]; countries: string[]; roles: OccurrenceRole[];
 claims: AttributedClaim[]; evidence: TimelineEvidence[]; legacyThreadIds: string[];
 reviewKey?: string; correctionReason?: string; calendarOccurrenceId?: string; reviewed: boolean; reviewId?: string;
};
export type NewsCase = {id: string; revisionId: string; slug: string; title: string; description: string; countries: string[]; knownAt: string; status: 'open' | 'closed'};
export type Developments = {schemaVersion: 1; cases: NewsCase[]; occurrences: NewsOccurrence[]; truncated: boolean; windowDays: number};
export type CountryNewsSource={name:string;checkedAt:string|null;status:'current'|'outdated'|'attention'|'pending';excludedItems:number;httpStatus:number|null};
export type CountryDevelopments = {sources?:CountryNewsSource[];publicationId: string | null; asOf: string | null; publishedAt: string | null; coverage: string; cases: NewsCase[]; occurrences: NewsOccurrence[]; truncated: boolean; legacy: boolean};
export const isUuid = (value: string) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export function occurrenceDay(event: NewsOccurrence): string | null {
 if (event.date.precision === 'date') return event.date.day;
 if (!event.reportedAt || !Number.isFinite(Date.parse(event.reportedAt))) return null;
 return new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(event.reportedAt));
}
export function occurrenceDateLabel(event: NewsOccurrence,locale='en'): string {
 const day = occurrenceDay(event);
 if (!day) return 'Date unknown';
 const formatted = new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB', {timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric'}).format(new Date(day + 'T12:00:00Z'));
 return event.date.precision === 'date' ? formatted : (locale==='ru'?'Опубликовано ':'Reported ') + formatted;
}
export function chronological(events: NewsOccurrence[]): NewsOccurrence[] {
 return [...events].sort((a, b) => (occurrenceDay(b) ?? '').localeCompare(occurrenceDay(a) ?? '') || (b.reportedAt ?? '').localeCompare(a.reportedAt ?? '') || a.id.localeCompare(b.id));
}
export function inTimelinePeriod(event: NewsOccurrence, asOf: string, period: 'day' | 'week' | 'month' | 'retained'): boolean {
 if (period === 'retained') return true;
 const day = occurrenceDay(event);
 if (!day || !Number.isFinite(Date.parse(asOf))) return false;
 const civil = (at: number) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(at));
 const at = Date.parse(asOf), span = period === 'day' ? 0 : (period === 'week' ? 6 : 29) * 86400000;
 return day >= civil(at - span) && day <= civil(at);
}
export function roleCountries(roles: OccurrenceRole[]): string[] {
 return [...new Set(roles.flatMap(r => r.country ? [r.country] : []))].sort();
}
export function legacyOccurrence(event: NewsEvent, version: NewsVersion): NewsOccurrence {
 return {id: event.id, revisionId: version.id, knownAt: version.publishedAt, previousRevisionId: null,
  title: event.title, summary: event.editorial?.brief ?? '', actionType: event.eventType, phase: event.editorial?.phase ?? 'report',
  date: event.editorial?.reviewId&&event.editorial.actionDate ? {precision:'date',day:event.editorial.actionDate,basis:'Retained editorial review'} : {precision: 'unknown', day: null, basis: 'Legacy publication does not establish occurrence time'},
  reportedAt: event.timeBasis === 'unknown' ? null : event.occurredAt,
  channel: event.relevance === 'MARKET_MOVING' ? 'essential' : 'context', state: 'reported',
  countries: event.countryIso2, caseSlugs: [], roles: [], claims: [], evidence: [], legacyThreadIds: [event.id], reviewed: false};
}
export function occurrencesIn(version: NewsVersion | null): NewsOccurrence[] {
 if (!version) return [];
 return version.payload.developments?.occurrences ?? version.payload.events.map(e => legacyOccurrence(e, version));
}
export function decisionOccurrences(version:NewsVersion|null):NewsOccurrence[]{
 return occurrencesIn(version).map(occurrence=>{
  const decisions=(version?.payload.events??[]).filter(e=>occurrence.legacyThreadIds.includes(e.id)||e.occurrenceId===occurrence.id).map(decisionNews).filter((d):d is DecisionNews=>!!d);
  const decision=decisions.length?{...decisions[0],assets:decisions.flatMap(d=>d.assets).filter((a,i,all)=>all.findIndex(other=>other.id===a.id)===i)}:null;
  return {...occurrence,decision};
 });
}
export function countryDevelopments(version: NewsVersion | null, country: string, coverage: string,at=version?.asOf??''): CountryDevelopments {
 const occurrences = decisionOccurrences(version).filter(e => e.countries.includes(country));
 const contributing=new Set(occurrences.flatMap(e=>e.evidence.map(i=>i.feedId).filter(Boolean)));
 const sources:CountryNewsSource[]=(version?.payload.health??[]).filter(s=>s.countries?.includes(country)||contributing.has(s.feedId)).map(s=>{
  const checked=Date.parse(s.checkedAt??''),age=Date.parse(at)-checked;
  const status=!Number.isFinite(checked)||age<0?'pending':age>Math.max((s.cadenceSeconds??900)*3,3600)*1000?'outdated':s.status==='CURRENT'?'current':'attention';
  const rejected=s.error?.match(/^([1-9]\d*) invalid or conflicting items$/);
  return {name:s.feedName??s.name,checkedAt:Number.isFinite(checked)?new Date(checked).toISOString():null,status,excludedItems:rejected?Number(rejected[1]):0,httpStatus:Number.isInteger(s.httpStatus)?s.httpStatus!:null};
 });
 return {sources,publicationId: version?.id ?? null, asOf: version?.asOf ?? null, publishedAt: version?.publishedAt ?? null, coverage,
  cases: (version?.payload.developments?.cases ?? []).filter(c => c.countries.includes(country)), occurrences: chronological(occurrences),
  truncated: !!(version?.payload.truncated || version?.payload.developments?.truncated), legacy: !!version && !version.payload.developments};
}
export type TimelineChannel='essential'|'context'|'all';
export function selectedTimelineChannel(dated:NewsOccurrence[],explicit:TimelineChannel|null){
 return explicit??(dated.some(e=>e.decision)||!dated.length?'essential':'context');
}
export function occurrenceHref(event: NewsOccurrence, publicationId: string, legacy = false): string {
 return legacy ? `/macro/news/${publicationId}#event-${event.legacyThreadIds[0] ?? event.id}` : `/macro/events/${event.id}?publication=${publicationId}`;
}
