import {readPairResearch} from '../research/pair-research-store.server';
import {assessDailyBias,supportsDailyBias} from './daily-bias';
import {readNewsContext} from '../news/context.server';
import {selectNewsReasons} from '../news/context';
import {readMacroVersions} from './macro-regime.server';
import 'server-only';
import {currencyBias} from './currency-bias';
import {readMonetaryBoardFromClient} from '@/lib/research/monetary-support.server';
import {createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {query,databaseTransaction} from '@/lib/database';
import {selectCalendarReasons} from './calendar-reasons';
import {readPriceLocation} from './price-location.server';
import {assessH1Records} from './h1-watch';
import {assessDailyRisk} from './daily-risk';
import {MARKET_CATALOG,resolveInstrument} from './catalog';
import {readCalendarWindow} from '@/lib/calendar/service.server';
import {calendarRange,localDay,CALENDAR_ZONE} from '@/lib/calendar/view';
import {buildSnapshot} from '@/lib/fx-tracker/core';
import {analyseTracker,snapshotInput} from '@/lib/fx-tracker/analysis';
import type {CacheRecord} from '@/lib/fx-tracker/types';
import {CONTEXT_RULE_VERSION,CONTEXT_HORIZON,type ContextManifest,type ContextPayload,type ContextVersion,type RetainedContext,type InstrumentContext} from './context-contract';
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
import {archivedInputs,cutoff} from './archive.server';
export {archivedInputs} from './archive.server';
function projectCalendar(common:Awaited<ReturnType<typeof readCalendarWindow>>,records:CacheRecord[],now:Date){
 const range=calendarRange(now,'week');const weekEvents=common.events.filter(e=>e.providerTimestamp>=range.from&&e.providerTimestamp<range.to&&['High','Medium'].includes(e.impact)).map(e=>({title:e.title,currency:e.currency,impact:e.impact.toLowerCase(),scheduledAt:e.providerTimestamp,date:localDay(e.providerTimestamp),time:new Date(e.providerTimestamp).toLocaleTimeString('en-GB',{timeZone:CALENDAR_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),forecast:e.forecast??'',previous:e.previous??'',actual:''}));
 const shared=records.filter(r=>r.key!=='calendar');if(common.coverage.acquiredAt)shared.push({key:'calendar',generatedAt:common.coverage.acquiredAt,importedAt:common.coverage.availableAt??undefined,provider:'Forex Factory · shared archive',transport:'shared-calendar',payload:{weekEvents,acquiredAt:common.coverage.acquiredAt,sourceStatus:common.hasMore||(common.coverage.sourceAgeSeconds??Infinity)>21600?'stale':'cache'}});return shared;
}
export async function computeTrackerContext(now=new Date(),run:typeof query=query){
 const asOf=cutoff(now);
 const {records,refs}=await archivedInputs(now,run);const calendar=await readCalendarWindow(now,run);
 const snapshot=buildSnapshot(projectCalendar(calendar,records,now),[],now);const input=snapshotInput(snapshot);const analysis=analyseTracker(input,asOf);
 const calendarReasons=Object.fromEntries(MARKET_CATALOG.instruments.map(i=>[i.id,selectCalendarReasons(i.id,calendar,asOf)]));
 const priceLocation=await readPriceLocation(asOf,records,calendar,run);
 const dailyRisk=Object.fromEntries(MARKET_CATALOG.instruments.map(i=>[i.id,assessDailyRisk(i.id,snapshot,calendar,asOf,undefined,priceLocation.rows.find(r=>r.instrumentId===i.id))]));
 const h1Watch=assessH1Records(records,asOf,dailyRisk);
 const macroVersions=await readMacroVersions(now,run);const newsVersion=await readNewsContext(now,run);
 const newsReasons=Object.fromEntries(MARKET_CATALOG.instruments.map(i=>[i.id,selectNewsReasons(i.id,newsVersion,asOf)]));
 const currencyScores=await readMonetaryBoardFromClient({query:run},new Date(asOf));
 const pairBias=Object.fromEntries(MARKET_CATALOG.instruments.map(i=>[i.id,currencyBias(i,currencyScores,analysis.cards.find(c=>c.instrumentId===i.id)?.verdict)]));
 const riskEvidenceIds=[...(newsVersion?[newsVersion.id]:[]),...(calendar.coverage.scheduleWeeks??[]).map(w=>w.snapshotId),...calendar.events.map(e=>e.revisionId)];
 const dailyBias=Object.fromEntries(MARKET_CATALOG.instruments.filter(i=>i.assetClass==='fx'&&supportsDailyBias(i.label)).map(i=>[i.id,assessDailyBias(pairBias[i.id],priceLocation.structures?.[i.id],priceLocation.rows.find(r=>r.instrumentId===i.id),dailyRisk[i.id],asOf,undefined,riskEvidenceIds)]));
 const manifest:ContextManifest={schemaVersion:1,currencyScores,catalogVersion:MARKET_CATALOG.catalogVersion,horizon:CONTEXT_HORIZON,ruleVersion:CONTEXT_RULE_VERSION,inputs:refs,calendar,macroVersions,newsVersion,newsReasons,limitations:['archive-starts-at-local-import','provider-session-bounds-unverified','per-instrument-publication-last-good-mix','news-evidence-display-only','macro-context-us-only','currency-scores-monetary-only','currency-gap-not-a-return-forecast','legacy-risk-heuristic-remains-separate','layered-bias-edge-unproven','geopolitical-execution-reviews-unconnected']};
 // Age counters change with the clock, but do not create redundant evidence versions.
 // New inputs, actual decision changes, quality state/reasons and day boundaries do.
 const riskDecisions=Object.fromEntries(Object.entries(dailyRisk).map(([id,r])=>[id,{rules:r.rules,state:r.state,reasons:r.reasons,events:r.events,eventCount:r.eventCount,snapshotAt:r.snapshotAt,flatAt:r.flatAt,calendarStatus:r.calendarStatus}]));
 const fingerprint=hash({currencyScores:{...currencyScores,cutoff:undefined,monthlyTrend:currencyScores.monthlyTrend?{...currencyScores.monthlyTrend,cutoff:undefined}:undefined},currencyBias:pairBias,dailyBias,priceLocation:{...priceLocation,asOf:undefined},h1Watch:Object.fromEntries(Object.entries(h1Watch).map(([id,w])=>[id,{...w,assessedAt:undefined}])),dailyRisk:riskDecisions,rules:CONTEXT_RULE_VERSION,catalog:manifest.catalogVersion,refs:refs.map(r=>r.id),macroVersions:macroVersions.map(v=>v.id),newsVersion:newsVersion?.id,newsReasons,calendar:calendar.events,calendarReasons,coverage:{acquiredAt:calendar.coverage.acquiredAt,availableAt:calendar.coverage.availableAt,hasMore:calendar.hasMore},input,analysis,quality:[...snapshot.markets,...snapshot.feeds,...snapshot.derivedSeries].map(v=>({state:v.quality.state,reasons:v.quality.reasons,eligible:v.quality.eligible})),day:localDay(asOf)});
 const payload:ContextPayload={snapshot,analysis,currencyBias:pairBias,dailyBias,input,calendarReasons,newsReasons,dailyRisk,h1Watch,priceLocation};
 return {fingerprint,asOf,snapshot,analysis,manifest,records,payload,calendarReasons};
}
export async function resolveTrackerContext(now=new Date(),client?:PoolClient){
 const work=async(c:PoolClient)=>{
 const {fingerprint,asOf,snapshot,analysis,manifest,records,payload,calendarReasons}=await computeTrackerContext(now,(text,values)=>c.query(text,values));
 const saved=await c.query<{id:string;as_of:string;published_at:string}>(`insert into instrument_context_versions(fingerprint,horizon,rule_version,as_of,manifest,payload) values($1,$2,$3,$4,$5,$6) on conflict(fingerprint) do nothing returning id::text,as_of::text,published_at::text`,[fingerprint,CONTEXT_HORIZON,CONTEXT_RULE_VERSION,asOf,manifest,payload]);
 const row=saved.rows[0]??(await c.query<{id:string;as_of:string;published_at:string}>('select id::text,as_of::text,published_at::text from instrument_context_versions where fingerprint=$1',[fingerprint])).rows[0];
 const version:ContextVersion={id:row.id,asOf:new Date(row.as_of).toISOString(),publishedAt:new Date(row.published_at).toISOString(),horizon:CONTEXT_HORIZON,ruleVersion:CONTEXT_RULE_VERSION};
 return {snapshot:{...snapshot,assessment:analysis,currencyBias:payload.currencyBias,dailyBias:payload.dailyBias,contextVersion:version,dailyRisk:payload.dailyRisk,h1Watch:payload.h1Watch,priceLocation:payload.priceLocation,calendarReasons,macroVersions:manifest.macroVersions,newsVersion:manifest.newsVersion,newsReasons:payload.newsReasons},manifest,records,version};
 };return client?work(client):databaseTransaction(work);
}
export async function readContextVersion(id:string):Promise<RetainedContext|null>{
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return null;
 const r=(await query<{id:string;horizon:string;rule_version:string;as_of:string;published_at:string;manifest:ContextManifest;payload:ContextPayload}>('select id::text,horizon,rule_version,as_of::text,published_at::text,manifest,payload from instrument_context_versions where id=$1',[id])).rows[0];
 return r?{id:r.id,asOf:new Date(r.as_of).toISOString(),publishedAt:new Date(r.published_at).toISOString(),horizon:r.horizon,ruleVersion:r.rule_version,manifest:r.manifest,payload:r.payload}:null;
}
export function instrumentContext(instrumentId:string,snapshot:ContextPayload['snapshot'],analysis:ContextPayload['analysis'],manifest:ContextManifest,version:ContextVersion,capturedAt=snapshot.observedAt,calendarReasons?:InstrumentContext['calendarReasons'],dailyRisk?:InstrumentContext['dailyRisk'],h1Watch?:InstrumentContext['h1Watch'],priceLocation?:InstrumentContext['priceLocation'],pairBias?:InstrumentContext['currencyBias'],dailyBias?:InstrumentContext['dailyBias']):InstrumentContext{
 const instrument=resolveInstrument(instrumentId);if(!instrument)throw Error('Unknown instrument');
 const currencies=instrument.exposures.filter(e=>e.kind==='currency').map(e=>e.target);
 const events=manifest.calendar.events.filter(e=>currencies.includes(e.currency)&&['High','Medium'].includes(e.impact)&&Math.abs(Date.parse(e.providerTimestamp)-Date.parse(capturedAt))<=7*86400000).sort((a,b)=>a.providerTimestamp.localeCompare(b.providerTimestamp)||a.title.localeCompare(b.title));
 const market=snapshot.markets.find(m=>m.instrumentId===instrument.id)??null;const card=analysis.cards.find(c=>c.instrumentId===instrument.id)??null;
 return {schemaVersion:2,currencyBias:pairBias,dailyBias,capturedAt,dailyRisk,h1Watch,priceLocation,calendarReasons,newsReasons:manifest.newsReasons?.[instrument.id],macroVersions:manifest.macroVersions?.filter(v=>instrument.exposures.some(e=>e.kind==='currency'&&e.target==='USD')&&v.country==='US'),instrumentId:instrument.id,contextVersion:version,market,card,priceRecords:[],assessmentFeeds:snapshot.feeds,calendar:events.slice(0,100),calendarTruncated:events.length>100||manifest.calendar.hasMore,limitations:manifest.limitations,missingMarket:!card&&!priceLocation?.price};
}
export async function latestSavedContextId(){
 const {rows:[row]}=await query<{id:string}>('select id::text from instrument_context_versions where published_at<=clock_timestamp() order by published_at desc,id desc limit 1');
 if(!row)throw Error('No saved context');return row.id;
}
export async function currentInstrumentContext(instrumentId:string,client?:PoolClient,now=new Date()){
 const c=await resolveTrackerContext(now,client);const result=instrumentContext(instrumentId,c.snapshot,c.snapshot.assessment,c.manifest,c.version,now.toISOString(),c.snapshot.calendarReasons[instrumentId],c.snapshot.dailyRisk?.[instrumentId],c.snapshot.h1Watch?.[instrumentId],c.snapshot.priceLocation?.rows.find(r=>r.instrumentId===instrumentId),c.snapshot.currencyBias?.[instrumentId],c.snapshot.dailyBias?.[instrumentId]);const research=(await readPairResearch(c.version.id,client??{query},now.toISOString()))[instrumentId];return research?.current?{...result,pairResearch:research}:result;
}

export async function readContextHistory(instrumentId:string){
 const instrument=resolveInstrument(instrumentId);if(!instrument)return [];
 return (await query<{id:string;as_of:string;rule_version:string}>(`select id::text,as_of::text,rule_version from instrument_context_versions where payload->'analysis'->'cards' @> $1::jsonb or payload->'priceLocation'->'rows' @> $1::jsonb order by published_at desc,id desc limit 20`,[JSON.stringify([{instrumentId:instrument.id}])])).rows;
}
