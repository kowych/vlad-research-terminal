import type {AssessedTrackerSnapshot} from '../market/context-contract';
import {isDailyPairPaused,DAILY_MONETARY_METHOD} from '../research/daily-universe';
import {resolveInstrument} from '../market/catalog';

const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const scalars=(v:unknown,keys:string[])=>Object.fromEntries(keys.flatMap(k=>{const x=object(v)[k];return x===null||['string','number','boolean'].includes(typeof x)?[[k,x]]:[];}));
const strings=(v:unknown)=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
const list=(v:unknown,project:(v:unknown)=>unknown)=>Array.isArray(v)?v.map(project):[];
const map=(v:unknown,project:(v:unknown)=>unknown)=>Object.fromEntries(Object.entries(object(v)).map(([k,x])=>[k,project(x)]));
const instruments=(v:unknown,project:(v:unknown)=>unknown)=>map(Object.fromEntries(Object.entries(object(v)).filter(([id])=>!!resolveInstrument(id))),project);
const bilingual=(v:unknown)=>({...scalars(v,['en','ru']),evidenceIds:strings(object(v).evidenceIds)});

// Explicit public DTO at both the storage and response boundaries. Never copy
// a context/manifest, owner aggregate or unknown nested field into the publication.
export function publicDailySnapshot(value:AssessedTrackerSnapshot):AssessedTrackerSnapshot{
 const s=object(value),a=object(s.assessment),location=object(s.priceLocation);
 return {
  ...scalars(s,['schemaVersion','identityContractVersion','observedAt','status','marketStatus']),
  contextVersion:scalars(s.contextVersion,['id','asOf','publishedAt','horizon','ruleVersion']),
  markets:list(s.markets,v=>({...scalars(v,['instrument','instrumentId','seriesId','generatedAt','provider','transport','gap','expectedClosedDate']),bars:[],quality:scalars(object(v).quality,['state','eligible'])})),
  feeds:[],derivedSeries:[],sourceIssues:[],calendarReasons:{},
  assessment:{cards:list(a.cards,v=>({...scalars(v,['pair','instrumentId','seriesId','score','state','badge','verdict','atr14','isLive','pattern','candleCount','closedCount']),metrics:scalars(object(v).metrics,['expansion','atrTrend','compression','momentum','ma20','ma20Dist','efficiency']),latest:scalars(object(v).latest,['date','o','h','l','c','live']),closeBias:scalars(object(v).closeBias,['sig','label']),biasStrip:list(object(v).biasStrip,x=>scalars(x,['date','dow','sig','live']))})),order:strings(a.order),activeOrder:strings(a.activeOrder),macroRead:{byCcy:{}},strength:{ranking:list(object(a.strength).ranking,v=>scalars(v,['ccy','avg'])),...scalars(a.strength,['total']),rankMap:{}}},
  dailyRisk:instruments(s.dailyRisk,v=>({...scalars(v,['rules','assessedAt','until','state','eventCount','snapshotAt','flatAt','calendarStatus']),reasons:strings(object(v).reasons),events:list(object(v).events,x=>scalars(x,['occurrenceId','revisionId','currency','title','scheduledAt','ambiguous']))})),
  priceLocation:s.priceLocation?{...scalars(location,['rules','asOf','nearAtr']),rows:list(location.rows,v=>({...scalars(v,['instrumentId','symbol','marketState','state','price','priceAt','nextCheckAt','atrH4','activeCount','retiredCount','unverifiedCount','newsStatus']),coverage:scalars(object(v).coverage,['h4From','d1From','h4Bars','d1Bars','weeks']),issues:strings(object(v).issues),nearest:null,news:null,points:list(object(v).points,x=>({...scalars(x,['id','kind','timeframe','low','high','formedAt','confirmedAt','knownAt','touchAt','lifecycleCoverage','fill','retired','distance','distanceAtr','location']),inputIds:strings(object(x).inputIds)}))}))}:undefined,
  pairResearch:instruments(s.pairResearch,v=>{const r=object(v),analysis=object(r.analysis);return {...scalars(r,['monetaryMethod','runId','contextId','cutoff','publishedAt','current','validatedAt','validatedContextId','validUntil','validationPolicy','horizon','entry']),current:r.current===true&&r.monetaryMethod===DAILY_MONETARY_METHOD&&!isDailyPairPaused(String(analysis.id)),missing:strings(r.missing),analysis:{...scalars(analysis,['id','priceBias','monetary','invalidationCode']),limitations:list(analysis.limitations,bilingual),summary:bilingual(analysis.summary),counter:bilingual(analysis.counter),...(['price-only','price-and-monetary'].includes(String(analysis.scope))?{scope:analysis.scope}:{}),invalidation:bilingual(analysis.invalidation),claimCodes:{summary:strings(object(analysis.claimCodes).summary),counter:strings(object(analysis.claimCodes).counter)}}};}),
 } as unknown as AssessedTrackerSnapshot;
}

export type DailyStageName='prices'|'sma'|'news'|'policy'|'calendar'|'macro'|'monetary'|'scenario'|'pairs'|'publication';
export type DailyStageResult={status:'complete'|'rejected'|'partial'|'failed'|'blocked'|'skipped';reason?:string;warnings?:string[];blockedPairs?:string[];pipelineCompleted?:boolean};
export type DailyAttempt={jobId:string;startedAt:string;finishedAt:string|null;status:'running'|'succeeded'|'partial'|'failed';stages:Partial<Record<DailyStageName,DailyStageResult>>};
export type DailyUpdateState={lastSuccessfulAt:string|null;attempt:DailyAttempt|null;display?:{observedAt:string;status:'complete'|'incomplete'|null}};
