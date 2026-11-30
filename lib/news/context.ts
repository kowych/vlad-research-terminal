import type {RiskEvent,NewsSourceHealth} from '../macro';
import {decisionNews,matchesInstrument} from './decision';
import {resolveInstrument} from '../market/catalog';
export const NEWS_RULES='shared-news-evidence-v6';
const reliableRules=['shared-news-evidence-v3','shared-news-evidence-v4','shared-news-evidence-v5',NEWS_RULES];
export type CountryNewsCoverage={status:'current'|'partial'|'gap';checked:number;total:number};
export type NewsInput={articleId:string;rawId:string;sourceId:string;source:string;sourceType:string;url:string;publishedAt:string|null;metadataPublishedAt?:string|null;retrievedAt:string;normalizedAt:string;revisionId?:string|null;reviewId?:string|null;reviewedAt?:string|null;acquisition?:string;dateQuality?:string;feedId?:string|null;feedCheckedAt?:string|null};
export type NewsEvent=RiskEvent&{occurrenceId?:string;clusterIds:string[];countryScopes:Record<string,RiskEvent['impactScope']>;inputs:NewsInput[];assessmentAt:string;instrumentIds:string[];scoreReasons:string[];reactions:{instrumentId:string;window:string;moveBps:number|null;zScore:number|null;measuredAt:string;sourceUrl:string|null}[]};
export type NewsPayload={developments?:import('./developments').Developments;rules:string;events:NewsEvent[];health:NewsSourceHealth[];truncated:boolean;limitations:string[]};
export type NewsVersion={id:string;asOf:string;publishedAt:string;payload:NewsPayload};
export type NewsReasons={rules:string;versionId:string|null;coverage:'available'|'stale'|'missing'|'truncated';items:NewsEvent[];truncated:boolean};
export function newsCoverage(version:NewsVersion|null|undefined,asOf:string):NewsReasons['coverage']{
 if(!version||Date.parse(version.publishedAt)>Date.parse(asOf)||Date.parse(version.asOf)>Date.parse(asOf))return 'missing';
 if(version.payload.truncated)return 'truncated';
 if(reliableRules.includes(version.payload.rules)&&version.payload.health.length&&!version.payload.health.some(h=>h.status==='CURRENT'&&h.checkedAt&&Date.parse(h.checkedAt)<=Date.parse(asOf)&&Date.parse(asOf)-Date.parse(h.checkedAt)<=Math.max((h.cadenceSeconds??900)*3,3600)*1000))return 'stale';
 return Date.parse(asOf)-Date.parse(version.asOf)>36*3600000?'stale':'available';
}
// Source gaps accompany evidence; an empty event list never certifies no risk.
export function newsSourceCoverage(version:NewsVersion|null|undefined,asOf:string){
 const coverage=newsCoverage(version,asOf),now=Date.parse(asOf);
 const sources=coverage==='missing'?[]:(version?.payload.health??[]).filter(h=>h.status!=='CURRENT'||!h.checkedAt||!Number.isFinite(Date.parse(h.checkedAt))||Date.parse(h.checkedAt)>now||now-Date.parse(h.checkedAt)>Math.max((h.cadenceSeconds??900)*3,3600)*1000).map(h=>({
  source:h.slug,name:h.feedName??h.name,status:h.status,httpStatus:h.httpStatus??null,checkedAt:h.checkedAt??null,
  reason:h.httpStatus&&h.httpStatus>=400?'http-error':h.status==='CURRENT'?'check-overdue':'source-check-incomplete',
 }));
 return {status:coverage==='available'&&version?.payload.health.length&&!sources.length?'available' as const:coverage==='missing'?'missing' as const:'limited' as const,coverage,sources,absenceOfImportantEventsConfirmed:false};
}
// Relevant evidence is shown without assigning a price direction or modifying technical badges.
export function selectNewsReasons(instrumentId:string,version:NewsVersion|null|undefined,asOf:string):NewsReasons{
 const instrument=resolveInstrument(instrumentId);if(!instrument||!Number.isFinite(Date.parse(asOf)))throw Error('Invalid news selection');
 const coverage=newsCoverage(version,asOf),out:NewsReasons={rules:NEWS_RULES,versionId:coverage==='missing'?null:version!.id,coverage,items:[],truncated:false};
 if(coverage!=='available')return out;
 const countries=instrument.id==='dxy'?['US']:instrument.exposures.filter(e=>e.kind==='country'||e.kind==='policy-area').map(e=>e.target);
 const now=Date.parse(asOf);
 const monetaryIndicators=new Set(['policy-rate','core-cpi','cpi','unemployment-rate','nonfarm-payrolls','real-gdp','real-gdp-growth','treasury-2y','treasury-10y','sovereign-10y']);
 const validInput=(i:NewsInput)=>i.publishedAt!==null&&Date.parse(i.publishedAt)<=now&&Date.parse(i.retrievedAt)<=now&&Date.parse(i.normalizedAt)<=now&&
 (!reliableRules.includes(version!.payload.rules)||!i.feedId||version!.payload.health.some(h=>h.feedId===i.feedId&&h.status==='CURRENT'&&h.checkedAt&&Date.parse(h.checkedAt)<=now&&now-Date.parse(h.checkedAt)<=Math.max((h.cadenceSeconds??900)*3,3600)*1000));
 const selected=version!.payload.events.filter(e=>e.relevance==='MARKET_MOVING'&&!e.editorial?.supersededBy&&e.verification!=='UNVERIFIED'&&now-Date.parse(e.occurredAt)<=72*3600000&&Date.parse(e.occurredAt)<=now&&Date.parse(e.assessmentAt)<=now&&e.inputs.length>0&&e.timeBasis!=='unknown'&&
 (['shared-news-evidence-v4','shared-news-evidence-v5',NEWS_RULES].includes(version!.payload.rules)?e.inputs.some(i=>i.sourceType==='official'&&validInput(i)):e.inputs.every(validInput))&&
 (e.instrumentIds.includes(instrument.id)||((countries.some(c=>e.countryScopes[c]==='direct')||e.editorial?.policyAreas?.some(c=>countries.includes(c)))&&(e.indicators.some(i=>monetaryIndicators.has(i))||e.editorial?.channel==='monetary-policy'))))
 .filter(e=>!['shared-news-evidence-v5',NEWS_RULES].includes(version!.payload.rules)||!!decisionNews(e)&&matchesInstrument(decisionNews(e)!,instrument.id))
 .sort((a,b)=>(b.score??b.materiality)-(a.score??a.materiality)||b.occurredAt.localeCompare(a.occurredAt)||a.id.localeCompare(b.id));
 out.items=selected.slice(0,2);out.truncated=selected.length>2;return out;
}
export function countryNews(version:NewsVersion|null,iso2:string){return (version?.payload.events??[]).filter(e=>e.countryIso2.includes(iso2)).map(e=>({...e,impactScope:e.countryScopes[iso2]??'spillover' as const}));}
export function safeNewsUrl(url:string){try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
