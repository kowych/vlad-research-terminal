import 'server-only';
import type {query} from '@/lib/database';
import {databaseTransaction} from '@/lib/database';
import {rateExpectationsDiscountMethod,calculateRateExpectations,type OisPoint,type OisCheck} from './rate-expectations';
export async function readRateExpectationsFromClient(client:{query:typeof query},at=new Date()){
 const cutoff=at.toISOString();
 const {rows}=await client.query<OisPoint&OisCheck>(`
 with native as(select ss.id,e.slug economy,e.currency_code currency,s.slug source,ss.external_id external,ss.unit,st.status,st.checked_at
 from source_series ss join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id
 join economy_source_series x on x.source_series_id=ss.id join economies e on e.id=x.economy_id
 left join macro_series_refresh_state st on st.source_series_id=ss.id
 where ss.frequency='daily' and ((s.slug='bank-of-england' and e.slug='gb' and i.slug='ois-zero-rate' and ss.external_id=any($2::text[]))
 or (s.slug='eurex-clearing' and i.slug='ois-discount-factor' and e.slug=any(array['us','euro-area','jp']) and ss.external_id=any($3::text[])))), chosen as (
 select distinct on(z.source_series_id,z.period_start) z.* from observations z join native n on n.id=z.source_series_id
 where z.period_start between ($1::timestamptz at time zone 'UTC')::date-120 and ($1::timestamptz at time zone 'UTC')::date
 and z.ingested_at<=$1 and (z.published_at is null or z.published_at<=$1)
 and (z.as_of_date is null or z.as_of_date<=($1::timestamptz at time zone 'UTC')::date)
 order by z.source_series_id,z.period_start,z.as_of_date desc nulls last,z.ingested_at desc,z.id desc)
 select o.id::text,n.id::text "seriesId",n.economy,n.currency,n.source,n.external,
 coalesce(o.raw_payload->>'unit',n.unit) unit,o.period_start::text date,o.value::text value,
 o.ingested_at::text "knownAt",o.as_of_date::text vintage,o.published_at::text "publishedAt",
 coalesce(o.raw_payload->'snapshotIds','[]') "snapshotIds",coalesce(o.raw_payload->'sourceMetadata','{}') metadata,
 n.status,n.checked_at::text "checkedAt" from native n join chosen o on o.source_series_id=n.id order by o.period_start,n.external`,
 [cutoff,[6,7,8,9,10,11,12].map(m=>`BOE:OIS:SPOT:${m}M`),Object.values(rateExpectationsDiscountMethod.curves).flatMap(c=>rateExpectationsDiscountMethod.offsetDays.map(n=>`EUREX:${c.curve}:S:${n}D`))]);
 // A null latest value must not fall back to an older revision.
 return calculateRateExpectations(rows.map(r=>({...r,value:r.value??''})),rows,cutoff);
}
export async function readRateExpectations(){return databaseTransaction(async client=>{
 await client.query('set transaction isolation level repeatable read read only');return readRateExpectationsFromClient(client);
});}
