import 'server-only';
import {query} from '@/lib/database';
import type {NewsSourceHealth} from '@/lib/macro';
import type {CountryNewsCoverage} from './context';

// Collection completeness is distinct from item admission. A rejected item
// remains excluded, and readFeedHealth still marks that feed ATTENTION.
export async function readNewsRefreshChecks(now=new Date(),run:typeof query=query){
 const {rows}=await run<{name:string;error:string|null;success:string|null;attempt:string|null;http:number|null;failures:number;cadence:number;status:string|null;read:number|null;skipped:number|null}>(`
 select f.name,f.last_error error,f.last_success_at::text success,f.last_attempt_at::text attempt,
 f.last_http_status http,f.failure_count failures,f.cadence_seconds cadence,
 latest.status,latest.records_read "read",latest.records_skipped skipped
 from news_feeds f join sources s on s.id=f.source_id
 left join lateral(select status,records_read,records_skipped from ingestion_runs where feed_id=f.id and started_at<=$1 order by started_at desc,id desc limit 1) latest on true
 where f.active and s.active order by f.name`,[now.toISOString()]);
 const blocked:string[]=[],warnings:string[]=[];
 if(!rows.length)blocked.push('No active news feeds');
 for(const f of rows){
  const age=now.getTime()-Date.parse(f.success??''),fresh=Number.isFinite(age)&&age>=0&&age<=Math.max(f.cadence*3,3600)*1000;
  const succeeded=!!f.success&&!!f.attempt&&Date.parse(f.success)>=Date.parse(f.attempt)&&f.failures===0&&[200,304].includes(f.http??0);
  const rejected=f.error?.match(/^([1-9]\d*) invalid or conflicting items$/);
  const itemWarning=!!rejected&&Number(rejected[1])===f.skipped&&f.status==='completed'&&f.read!==null&&f.skipped!==null&&f.read>f.skipped;
  if(!fresh||!succeeded||f.error&&!itemWarning)blocked.push(f.name+': '+(f.error??(!fresh?'source check due':'source check incomplete')));
  else if(itemWarning)warnings.push(f.name+': '+f.error);
 }
 return {blocked,warnings};
}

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
