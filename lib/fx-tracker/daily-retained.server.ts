import 'server-only';
import {query} from '../database';
import {CONTEXT_RULE_VERSION,CONTEXT_HORIZON,type AssessedTrackerSnapshot} from '../market/context-contract';
import type {PairResearch} from '../research/pair-research';
import {dailySnapshot} from './daily-snapshot';

// Retained display is not present-time validation. In particular a source change,
// withdrawal or expired proof must not carry a previous “current” FX direction.
export function unvalidatedDailySnapshot(snapshot:AssessedTrackerSnapshot):AssessedTrackerSnapshot{
 return {...snapshot,pairResearch:Object.fromEntries(Object.entries(snapshot.pairResearch??{}).map(([id,research])=>[id,{...research,current:false,validatedAt:undefined,validatedContextId:undefined,validUntil:undefined}]))};
}
export async function readRetainedDailySnapshot(now=new Date(),run:typeof query=query):Promise<AssessedTrackerSnapshot|null>{
 // Project only the Daily DTO inside SQL: never transfer/parse the large retained
 // input/manifest/OHLC payload to show24 cards. Existing indexed context history is
 // the source; no new cache table, publication, source read or migration.
 const {rows:[row]}=await run<{id:string;as_of:string;published_at:string;snapshot:AssessedTrackerSnapshot}>(`
 select id::text,as_of::text,published_at::text,jsonb_build_object(
  'schemaVersion',payload#>'{snapshot,schemaVersion}',
  'identityContractVersion',payload#>'{snapshot,identityContractVersion}',
  'observedAt',payload#>'{snapshot,observedAt}',
  'status',payload#>'{snapshot,status}',
  'marketStatus',payload#>'{snapshot,marketStatus}',
  'markets',(select coalesce(jsonb_agg(m-'bars'),'[]'::jsonb) from jsonb_array_elements(payload#>'{snapshot,markets}') m),
  'assessment',payload->'analysis','dailyRisk',payload->'dailyRisk',
  'priceLocation',(payload->'priceLocation')-'structures',
  'feeds','[]'::jsonb,'derivedSeries','[]'::jsonb,'sourceIssues','[]'::jsonb,'calendarReasons','{}'::jsonb
 ) snapshot
 from (select id,as_of,published_at,payload from instrument_context_versions
  where rule_version=$1 and horizon=$2 and as_of<=$3 and published_at<=$3
  order by published_at desc,id desc limit 1) saved`,[CONTEXT_RULE_VERSION,CONTEXT_HORIZON,now.toISOString()]);
 if(!row?.snapshot?.assessment||!Array.isArray(row.snapshot.markets)||!Number.isFinite(Date.parse(row.snapshot.observedAt)))return null;
 const contextVersion={id:row.id,asOf:new Date(row.as_of).toISOString(),publishedAt:new Date(row.published_at).toISOString(),ruleVersion:CONTEXT_RULE_VERSION,horizon:CONTEXT_HORIZON};
 // Extract metadata from large packets only after selecting the latest valid
 // accepted row per pair; retain the same joins, withdrawals and known-at gate.
 const {rows:accepted}=await run<{id:string;research:PairResearch}>(`with latest as materialized (
 select distinct on(p->>'id') r.id,r.context_id,r.packet,r.finished_at,p,pair
 from daily_pair_research_runs r cross join lateral jsonb_array_elements(r.accepted) p
 cross join lateral jsonb_array_elements(r.packet->'pairs') pair
 where pair->>'id'=p->>'id' and r.status in ('reviewed','partial') and r.finished_at<=$1
 and not exists(select 1 from daily_pair_research_withdrawals w where w.run_id=r.id and w.pair_id=p->>'id' and w.created_at<=$1)
 order by p->>'id',r.finished_at desc,r.id desc)
 select l.p->>'id' id,
 jsonb_build_object('runId',l.id,'contextId',l.context_id,'cutoff',l.packet->>'cutoff','publishedAt',l.finished_at,'current',false,
 'horizon',l.packet->>'horizon','analysis',l.p,'entry',l.pair->>'entry','missing',l.pair->'missing') research
 from latest l order by l.p->>'id'`,[now.toISOString()]);
 const pairResearch=Object.fromEntries(accepted.map(r=>[r.id,r.research]));
 return dailySnapshot(unvalidatedDailySnapshot({...row.snapshot,contextVersion,pairResearch}));
}
