import 'server-only';
import {query} from '@/lib/database';
import type {NewsSourceHealth} from '@/lib/macro';
import type {CountryNewsCoverage} from './context';

export async function readFeedHealth(now=new Date(),run:typeof query=query):Promise<NewsSourceHealth[]> {
 const {rows}=await run<NewsSourceHealth>(`
 select s.slug,s.name,f.id::text "feedId",f.name "feedName",f.country_scope "countries",
 case when coalesce(latest.records_skipped,0)>0 or f.last_error is not null or (f.last_attempt_at>coalesce(f.last_success_at,'epoch') and f.last_attempt_at<$1::timestamptz-interval '5 minutes') then 'ATTENTION'
 when f.last_success_at is null then 'PENDING'
 when f.last_success_at<$1::timestamptz-greatest(f.cadence_seconds*3,3600)*interval '1 second' then 'DELAYED' else 'CURRENT' end status,
 f.last_success_at::text "checkedAt",f.last_attempt_at::text "attemptedAt",f.last_http_status "httpStatus",
 f.cadence_seconds "cadenceSeconds",f.last_error error
 from news_feeds f join sources s on s.id=f.source_id
 left join lateral(select records_skipped from ingestion_runs where feed_id=f.id and started_at<=$1 order by started_at desc limit 1) latest on true
 where f.active and s.active order by s.name,f.name`,[now.toISOString()]);
 return rows;
}

export function feedCountryCoverage(iso2:string,health:NewsSourceHealth[]):CountryNewsCoverage {
 const feeds=health.filter(f=>f.countries?.includes(iso2));
 const checked=feeds.filter(f=>f.status==='CURRENT').length;
 return {status:checked===0?'gap':checked===feeds.length?'current':'partial',checked,total:feeds.length};
}
