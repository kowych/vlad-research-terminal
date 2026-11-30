import "server-only";
import {query} from '@/lib/database';
import {releaseComparison,resultContract} from './comparison';
export const validOccurrence=(id:string)=>/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
function cutoff(value?:string) {
 if(value&&(!/(Z|[+-]\d{2}:\d{2})$/i.test(value)||!Number.isFinite(Date.parse(value))))throw Error('Invalid as-of timestamp');
 const date=value?new Date(value):new Date();if(date.getTime()>Date.now())throw Error('Future as-of timestamp');return date.toISOString();
}
type Schedule={id:string;title:string;currency_code:string;impact:string;provider_timestamp:string;forecast_text:string|null;previous_text:string|null;observed_at:string;available_at:string;source_url:string};
type Result={id:string;matched_revision_id:string;provider_event_id:string;actual_text:string;unit:string;reported_forecast_text:string|null;reported_previous_text:string|null;revised_previous_text:string|null;observed_at:string;available_at:string;baseline_forecast:string|null;baseline_previous:string|null;baseline_time:string|null;baseline_observed:string|null;baseline_available:string|null;baseline_title:string|null;baseline_currency:string|null;matched_time:string;matched_title:string;matched_currency:string;source_url:string};
type Period={source_snapshot_id:string|null;rule_version:string|null;id:string;period_label:string;period_start:string;period_end:string;source_url:string;evidence_note:string;observed_at:string;available_at:string};
export async function readRelease(id:string,asOf?:string,run:typeof query=query) {
 if(!validOccurrence(id))return null;
 const at=cutoff(asOf);
 const schedule=await run<Schedule>(`select r.id::text,r.title,r.currency_code,r.impact,r.provider_timestamp::text,r.forecast_text,r.previous_text,r.observed_at::text,r.available_at::text,s.source_url
 from calendar_event_revisions r join calendar_source_snapshots s on s.id=r.snapshot_id join calendar_occurrences o on o.id=r.occurrence_id
 where r.occurrence_id=$1 and o.source_slug='forex-factory' and r.observed_at<=$2 and r.available_at<=$2 order by r.observed_at desc,r.available_at desc,r.id desc`,[id,at]);
 if(!schedule.rows.length)return null;
 const current=schedule.rows[0];
 const results=await run<Result>(`select rr.id::text,rr.matched_revision_id::text,rr.provider_event_id,rr.actual_text,rr.unit,rr.reported_forecast_text,rr.reported_previous_text,rr.revised_previous_text,rr.observed_at::text,rr.available_at::text,
 b.forecast_text baseline_forecast,b.previous_text baseline_previous,b.provider_timestamp::text baseline_time,b.observed_at::text baseline_observed,b.available_at::text baseline_available,b.title baseline_title,b.currency_code baseline_currency,m.provider_timestamp::text matched_time,m.title matched_title,m.currency_code matched_currency,s.source_url
 from calendar_event_results rr join calendar_event_revisions m on m.id=rr.matched_revision_id join calendar_result_source_snapshots s on s.id=rr.snapshot_id
 left join calendar_event_revisions b on b.id=rr.forecast_revision_id and b.occurrence_id=rr.occurrence_id
 where rr.occurrence_id=$1 and rr.observed_at<=$2 and rr.available_at<=$2 and m.observed_at<=$2 and m.available_at<=$2
 order by rr.observed_at desc,rr.available_at desc,rr.id desc`,[id,at]);
 const period=await run<Period>(`select p.source_snapshot_id::text,p.rule_version,p.id::text,p.period_label,p.period_start::text,p.period_end::text,p.source_url,p.evidence_note,p.observed_at::text,p.available_at::text
 from calendar_release_period_evidence p join calendar_event_revisions m on m.id=p.matched_revision_id
 where p.occurrence_id=$1 and m.occurrence_id=p.occurrence_id and m.provider_timestamp=$3 and m.title=$4 and m.currency_code=$5
 and p.observed_at<=$2 and p.available_at<=$2 and m.observed_at<=$2 and m.available_at<=$2 order by p.observed_at desc,p.available_at desc,p.id desc limit 1`,[id,at,current.provider_timestamp,current.title,current.currency_code]);
 const latest=results.rows.find(r=>Date.parse(r.matched_time)===Date.parse(current.provider_timestamp)&&r.matched_title===current.title&&r.matched_currency===current.currency_code&&Date.parse(current.provider_timestamp)<=Date.parse(at))??null;
 const baselineSameEvent=!!latest&&latest.baseline_title===current.title&&latest.baseline_currency===current.currency_code&&Date.parse(latest.baseline_time!)===Date.parse(current.provider_timestamp)&&Date.parse(latest.baseline_observed!)<Date.parse(current.provider_timestamp)&&Date.parse(latest.baseline_available!)<Date.parse(current.provider_timestamp);
 return {occurrenceId:id,asOf:at,current,support:resultContract(current.currency_code,current.title),scheduleHistory:schedule.rows,resultHistory:results.rows,latest,period:period.rows[0]??null,baselineSameEvent,
 comparison:latest?releaseComparison({actual:latest.actual_text,forecast:latest.baseline_forecast,unit:latest.unit,currency:current.currency_code,title:current.title,baselineSameEvent,periodVerified:!!period.rows[0]}):null};
}
export async function readReleaseArchive(currency='USD',before?:string) {
 if(!/^(USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD|ALL)$/.test(currency))throw Error('Invalid currency');
 const at=cutoff(before);
 const {rows}=await query<Schedule&{occurrence_id:string}>(`with latest as(select distinct on(r.occurrence_id) r.*,s.source_url from calendar_event_revisions r join calendar_source_snapshots s on s.id=r.snapshot_id
 where r.observed_at<=$1 and r.available_at<=$1 order by r.occurrence_id,r.observed_at desc,r.available_at desc,r.id desc)
 select occurrence_id::text,id::text,title,currency_code,impact,provider_timestamp::text,forecast_text,previous_text,observed_at::text,available_at::text,source_url from latest where provider_timestamp<$1 and ($2='ALL' or currency_code=$2) order by provider_timestamp desc,occurrence_id limit 101`,[at,currency]);
 return {asOf:at,events:rows.slice(0,100),hasMore:rows.length>100};
}
