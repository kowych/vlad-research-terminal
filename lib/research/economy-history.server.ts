import 'server-only';
import type {query} from '@/lib/database';
import {databaseTransaction} from '@/lib/database';
import {historyWindow,type HistorySeries,type EconomyHistory} from './economy-history';
export async function readEconomyHistoryFromClient(client:{query:typeof query},economy:string,months=36,cutoff=new Date(),seriesIds?:string[]):Promise<EconomyHistory|null>{
 if(!/^[a-z][a-z0-9-]{1,39}$/.test(economy))return null;
 const window=historyWindow(months,cutoff),at=cutoff.toISOString();
 const {rows:[identity]}=await client.query<{id:string}>('select id from economies where slug=$1 and created_at<=$2',[economy,at]);
 if(!identity)return null;
 const {rows:series}=await client.query<HistorySeries>(`select ss.id::text "seriesId",ss.external_id "externalId",i.slug indicator,
 coalesce(ss.display_name,i.name) name,coalesce(ss.unit,i.unit) unit,coalesce(ss.frequency,i.frequency) frequency,
 s.name source,s.slug "sourceSlug",s.base_url "sourceUrl",coalesce(h.points,'[]'::jsonb) points
 from economy_source_series x join source_series ss on ss.id=x.source_series_id join indicators i on i.id=ss.indicator_id join sources s on s.id=ss.source_id
 left join lateral(
  select jsonb_agg(jsonb_build_object('id',v.id,'period',v.period_start,'periodEnd',v.period_end,'value',v.value::text,
   'unit',coalesce(v.raw_payload->>'unit',ss.unit,i.unit),'unitBasis',case when v.raw_payload ? 'unit' then 'observation-payload' else 'current-series-definition' end,
   'vintage',v.as_of_date,'publishedAt',v.published_at,'knownAt',v.ingested_at) order by v.period_start) points
  from(select distinct on(o.period_start) o.* from observations o cross join lateral(select coalesce(o.period_end,case coalesce(ss.frequency,i.frequency) when 'monthly' then (o.period_start+interval '1 month'-interval '1 day')::date when 'quarterly' then (o.period_start+interval '3 months'-interval '1 day')::date when 'annual' then (o.period_start+interval '1 year'-interval '1 day')::date when 'weekly' then (o.period_start+interval '6 days')::date else o.period_start end) reference_end) bounds where o.source_series_id=ss.id
   and bounds.reference_end>=$3::date and o.period_start<=($2::timestamptz at time zone 'UTC')::date
   and bounds.reference_end<=($2::timestamptz at time zone 'UTC')::date
   and o.ingested_at<=$2 and (o.published_at is null or o.published_at<=$2)
   and coalesce(o.as_of_date,o.period_start)<=($2::timestamptz at time zone 'UTC')::date
   and o.value is not null and o.value::text not in ('NaN','Infinity','-Infinity')
   order by o.period_start,coalesce(o.as_of_date,o.period_start) desc,o.ingested_at desc,o.id desc)v
 )h on true where x.economy_id=$1 and ($4::uuid[] is null or ss.id=any($4::uuid[])) order by i.category,i.slug,s.slug,ss.external_id`,[identity.id,at,window.start,seriesIds??null]);
 // Return complete windows or fail. Never silently truncate evidence.
 if(series.some(s=>s.points.length>1200))throw Error('History source exceeds expected daily bound.');
 return {version:'economy-history-v1',economy,cutoff:at,...window,basis:'latest-known-vintage',assessmentUse:'not-yet-bound',series};
}
export async function readEconomyHistory(economy:string,months=36,cutoff=new Date()){
 return databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return readEconomyHistoryFromClient(client,economy,months,cutoff);});
}
