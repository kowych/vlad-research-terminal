import 'server-only';
import {persistDevelopments,readDevelopments,attachOccurrenceIds} from './developments.server';
import {associateRelease,markCaseUpdates,type ReleaseCandidate} from './editorial';
import {readFeedHealth} from './feed-health.server';
import {createHash} from 'node:crypto';
import {query,databaseTransaction} from '@/lib/database';
import {cutoff} from '@/lib/market/archive.server';
import {NEWS_RULES,safeNewsUrl,type NewsEvent,type NewsVersion,type NewsPayload} from './context';

export async function computeNewsContext(now=new Date(),run:typeof query=query):Promise<NewsPayload>{
 const at=cutoff(now);
 const {rows}=await run<{event:NewsEvent}>(`
 with eligible as (
 select t.id from news_event_threads t where t.last_occurred_at between $1::timestamptz-interval '45 days' and $1
 and t.created_at<=$1 and t.updated_at<=$1
 and exists(select 1 from news_event_thread_clusters tc join news_event_clusters c on c.id=tc.cluster_id join news_event_scores sc on sc.event_id=c.id
 where tc.thread_id=t.id and c.status='open' and sc.research_relevant and sc.calculated_at<=$1)
 order by t.last_occurred_at desc,t.id limit 501
 )
 select jsonb_build_object('id',t.id,'title',(array_agg(coalesce(er.payload->>'title',a.headline) order by s.tier,er.checked_at desc nulls last,a.published_at desc,raw.id))[1],'eventType',t.event_type,'materiality',t.materiality,
 'score',max(sc.total_score),'occurredAt',coalesce(min(coalesce((er.payload->>'publisherTime')::timestamptz,a.published_at)),t.last_occurred_at),'timeBasis',case when bool_or(coalesce((er.payload->>'publisherTime')::timestamptz,a.published_at) is not null) then 'publisher' else 'unknown' end,'assessmentAt',greatest(t.updated_at,max(sc.calculated_at)),
 'sourceName',string_agg(distinct s.name,' · ' order by s.name),'sourceCount',count(distinct s.id),
 'originalUrl',(array_agg(coalesce(er.payload->>'citationUrl',rv.original_url,raw.original_url) order by s.tier,a.published_at desc,raw.id))[1],
 'verification',case when bool_or(s.source_type='official') then 'OFFICIAL' when bool_or(er.id is not null and er.payload?'assetExposure') then 'REPORTED' else 'UNVERIFIED' end,
 'editorial',(array_agg(ed.payload || jsonb_build_object('brief',coalesce(er.payload->>'brief',ed.payload->>'brief'),'reviewId',er.id,'reviewedAt',er.checked_at,'ruleVersion',ed.rule_version) order by s.tier,er.checked_at desc nulls last,raw.id))[1],
 'relevance',case when bool_or(sc.market_moving) then 'MARKET_MOVING' else 'RESEARCH_SIGNAL' end,
 'impactScope','spillover','countryIso2',array(select distinct co.iso2 from news_event_thread_clusters tc2 join news_event_countries nc on nc.event_id=tc2.cluster_id join countries co on co.id=nc.country_id where tc2.thread_id=t.id and exists(select 1 from news_event_clusters cx join news_event_scores sx on sx.event_id=cx.id where cx.id=tc2.cluster_id and cx.status='open' and cx.updated_at<=$1 and sx.research_relevant and sx.calculated_at<=$1) order by co.iso2),
 'countryScopes',coalesce((select jsonb_object_agg(iso2,scope) from (select co.iso2,case max(case nc.impact_scope when 'direct' then 3 when 'regional' then 2 else 1 end) when 3 then 'direct' when 2 then 'regional' else 'spillover' end scope from news_event_thread_clusters tc2 join news_event_countries nc on nc.event_id=tc2.cluster_id join countries co on co.id=nc.country_id where tc2.thread_id=t.id and exists(select 1 from news_event_clusters cx join news_event_scores sx on sx.event_id=cx.id where cx.id=tc2.cluster_id and cx.status='open' and cx.updated_at<=$1 and sx.research_relevant and sx.calculated_at<=$1) group by co.iso2) scopes),'{}'),
 'indicators',array(select distinct i.slug from news_event_thread_clusters tc2 join news_event_indicators ni on ni.event_id=tc2.cluster_id join indicators i on i.id=ni.indicator_id where tc2.thread_id=t.id and exists(select 1 from news_event_clusters cx join news_event_scores sx on sx.event_id=cx.id where cx.id=tc2.cluster_id and cx.status='open' and cx.updated_at<=$1 and sx.research_relevant and sx.calculated_at<=$1) order by i.slug),
 'instrumentIds',array(select distinct mi.slug from news_event_thread_clusters tc2 join news_event_market_impacts ni on ni.event_id=tc2.cluster_id join market_instruments mi on mi.id=ni.instrument_id where tc2.thread_id=t.id and exists(select 1 from news_event_clusters cx join news_event_scores sx on sx.event_id=cx.id where cx.id=tc2.cluster_id and cx.status='open' and cx.updated_at<=$1 and sx.research_relevant and sx.calculated_at<=$1) order by mi.slug),
 'reactions',coalesce((select jsonb_agg(jsonb_build_object('instrumentId',mi.slug,'window',rx.reaction_window,'moveBps',rx.move_bps,'zScore',rx.z_score,'measuredAt',rx.measured_at,'sourceUrl',rx.source_url) order by rx.event_id,rx.instrument_id,rx.reaction_window) from news_event_thread_clusters tc2 join news_event_market_reactions rx on rx.event_id=tc2.cluster_id join market_instruments mi on mi.id=rx.instrument_id where tc2.thread_id=t.id and exists(select 1 from news_event_clusters cx join news_event_scores sx on sx.event_id=cx.id where cx.id=tc2.cluster_id and cx.status='open' and cx.updated_at<=$1 and sx.research_relevant and sx.calculated_at<=$1) and rx.measured_at<=$1 and (rx.move_bps is not null or rx.z_score is not null)),'[]'),
 'clusterIds',array_agg(distinct c.id order by c.id),'scoreReasons',array_agg(distinct sc.rationale order by sc.rationale),
 'inputs',jsonb_agg(distinct jsonb_build_object('articleId',a.id,'rawId',raw.id,'sourceId',s.id,'source',s.name,'sourceType',s.source_type,'url',coalesce(rv.original_url,raw.original_url),'publishedAt',coalesce((er.payload->>'publisherTime')::timestamptz,a.published_at),'metadataPublishedAt',a.published_at,'retrievedAt',coalesce(rv.known_at,raw.retrieved_at),'normalizedAt',a.normalized_at,'revisionId',rv.id,'reviewId',er.id,'reviewedAt',er.checked_at,'acquisition',coalesce(rv.raw_payload->>'acquisition','rss-or-legacy-metadata'),'dateQuality',coalesce(rv.date_quality,'legacy_unverified'),'feedId',coalesce(rv.feed_id,raw.feed_id),'feedCheckedAt',f.last_success_at))) event
 from eligible e join news_event_threads t on t.id=e.id
 join news_event_thread_clusters tc on tc.thread_id=t.id join news_event_clusters c on c.id=tc.cluster_id
 join news_event_scores sc on sc.event_id=c.id join news_editorial_assessments ed on ed.event_id=c.id
 left join news_editorial_reviews er on er.id=ed.review_id
 join news_event_articles ea on ea.event_id=c.id
 join news_articles a on a.id=ea.article_id join raw_documents raw on raw.id=a.raw_document_id join sources s on s.id=raw.source_id
 left join news_item_revisions rv on rv.id=a.current_revision_id
 left join news_feeds f on f.id=coalesce(rv.feed_id,raw.feed_id)
 where ed.assessed_at<=$1 and (er.checked_at is null or er.checked_at<=$1) and c.status='open' and sc.research_relevant and sc.calculated_at<=$1 and c.updated_at<=$1
 and (coalesce((er.payload->>'publisherTime')::timestamptz,a.published_at) is null or coalesce((er.payload->>'publisherTime')::timestamptz,a.published_at)<=$1) and (rv.known_at is null or rv.known_at<=$1) and a.normalized_at<=$1 and raw.retrieved_at<=$1 and a.review_status<>'rejected'
 group by t.id order by t.last_occurred_at desc,t.id`,[at]);
 const health=await readFeedHealth(now,run);
 let events=rows.slice(0,500).map(r=>({...r.event,originalUrl:safeNewsUrl(r.event.originalUrl)??'',impactScope:Object.values(r.event.countryScopes).includes('direct')?'direct' as const:Object.values(r.event.countryScopes).includes('regional')?'regional' as const:'spillover' as const,inputs:r.event.inputs.sort((a,b)=>a.articleId.localeCompare(b.articleId))}));
 const releaseDays=events.flatMap(e=>e.editorial?.release?[e.editorial.release.releaseDate]:[]);
 if(releaseDays.length){
  const candidates=await run<ReleaseCandidate>(`select occurrence_id::text id,currency_code currency,title,provider_local_date::text as "day" from
   (select distinct on(occurrence_id) * from calendar_event_revisions where available_at<=$1 and observed_at<=$1 order by occurrence_id,observed_at desc,available_at desc,id desc) latest
   where provider_local_date::text=any($2::text[])`,[at,releaseDays]);
  events=events.map(e=>e.editorial?{...e,editorial:associateRelease(e.editorial,candidates.rows)}:e);
 }
 events=markCaseUpdates(events);
 return {rules:NEWS_RULES,events,health,truncated:rows.length>500,limitations:['classified-news-evidence-not-causal-impact','classification-frozen-at-local-publication','reviewed-schedule-association-not-surprise-or-period-validation','reported-action-not-independent-corroboration','metadata-admission-limited-recall','global-45-day-window-500-thread-cap','discovery-is-not-independent-corroboration']};
}
export async function publishNewsContext(){return databaseTransaction(async client=>{
 // Freeze one consistent DB view, not sequential reads across ingest commits.
 await client.query('set transaction isolation level repeatable read');
 await client.query("select pg_advisory_xact_lock(hashtextextended('news-publication',0))");
 const run:typeof query=(s,v)=>client.query(s,v);
 const started=(await client.query<{now:string}>("select to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') now")).rows[0].now;
 const payload=await computeNewsContext(new Date(started),run);
 await persistDevelopments(payload.events,started,run);
 const at=(await client.query<{now:string}>("select to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') now")).rows[0].now;
 payload.developments=await readDevelopments(at,run,payload.events.map(e=>e.id));
 payload.events=attachOccurrenceIds(payload.events,payload.developments);
 const fingerprint=createHash('sha256').update(JSON.stringify({payload,day:at.slice(0,10)})).digest('hex');
 await client.query('insert into news_context_versions(fingerprint,rule_version,as_of,payload) values($1,$2,$3,$4) on conflict(fingerprint) do nothing',[fingerprint,NEWS_RULES,at,payload]);
 return (await client.query<{id:string}>('select id::text from news_context_versions where fingerprint=$1',[fingerprint])).rows[0].id;
});}
type Row={id:string;as_of:string;published_at:string;payload:NewsPayload};
const project=(r:Row):NewsVersion=>({id:r.id,asOf:['shared-news-evidence-v5',NEWS_RULES].includes(r.payload.rules)?r.as_of.replace(' ','T').replace(/([+-]\d{2})$/,'$1:00'):new Date(r.as_of).toISOString(),publishedAt:new Date(r.published_at).toISOString(),payload:r.payload});
export async function readNewsContext(now=new Date(),run:typeof query=query){const pin=process.env.NEWS_CONTEXT_PIN;if(pin){if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(pin))throw Error('Invalid news publication pin');const r=(await run<Row>('select id::text,as_of::text,published_at::text,payload from news_context_versions where id=$1 and as_of<=$2 and published_at<=$2',[pin,cutoff(now)])).rows[0];return r?project(r):null;}const row=(await run<Row>('select id::text,as_of::text,published_at::text,payload from news_context_versions where as_of<=$1 and published_at<=$1 order by published_at desc,id desc limit 1',[cutoff(now)])).rows[0];return row?project(row):null;}
export async function readNewsVersion(id:string){if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return null;const row=(await query<Row>('select id::text,as_of::text,published_at::text,payload from news_context_versions where id=$1',[id])).rows[0];return row?project(row):null;}
