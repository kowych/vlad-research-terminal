import 'server-only';
import {query} from '../database';
import {macroHealth} from './macro-freshness';
export type SeriesRow = { iso2:string;source_slug:string;external_id:string; series_id:string; source_type:string; collection_status:string|null; checked_at:string|null; next_check_at:string|null; source_updated_at:string|null; error_code:string|null; slug: string; name: string; unit: string; frequency: "daily" | "weekly" | "monthly" | "quarterly" | "annual" | "event"; source_name: string; period_start: string; period_end: string | null; value: string; as_of_date: string; ingested_at: string };

export async function readMacroRows(iso2:string|null,history=true){
  const {rows}=await query<SeriesRow>(`
    with known_observations as (
      select distinct on (source_series_id,period_start) * from observations
      where value is not null and period_start <= $2::timestamptz::date
        and ingested_at <= $2 and (published_at is null or published_at <= $2)
        and coalesce(as_of_date,period_start) <= $2::timestamptz::date
      order by source_series_id,period_start,coalesce(as_of_date,period_start) desc,ingested_at desc,id desc
    ), latest_source_observations as (
      select c.iso2,ss.id as source_series_id, i.slug, s.slug as source_slug, s.tier as source_tier, max(o.period_start) as latest_period
      from known_observations o join source_series ss on ss.id = o.source_series_id
      join indicators i on i.id = ss.indicator_id join sources s on s.id = ss.source_id join countries c on c.id = ss.country_id
      where ($1::text is null or c.iso2 = $1) and o.value is not null and o.period_start <= current_date
      group by c.iso2,ss.id, i.slug, s.slug, s.tier
    ), preferred_source_series as (
      select iso2,source_series_id, row_number() over (
        partition by iso2,slug
        order by
          case when slug = 'fx-usd' and source_slug = 'ecb-data-portal' then 0 else 1 end,
          latest_period desc,
          source_tier asc,
          source_slug asc
      ) as source_rank
      from latest_source_observations
    ), ranked_observations as (
      select c.iso2,s.slug source_slug,ss.external_id,ss.id::text series_id,s.source_type,st.status collection_status,st.checked_at::text,st.next_check_at::text,st.source_updated_at::text,st.error_code,i.slug, coalesce(ss.display_name, i.name) as name, coalesce(ss.unit, i.unit) as unit, coalesce(ss.frequency, i.frequency) as frequency, s.name as source_name,
        o.period_start::text, o.period_end::text, o.value::text, coalesce(o.as_of_date, o.period_start)::text as as_of_date, o.ingested_at::text,
        row_number() over (partition by c.iso2,i.slug order by o.period_start desc) as row_number
      from known_observations o join source_series ss on ss.id = o.source_series_id
      join indicators i on i.id = ss.indicator_id join sources s on s.id = ss.source_id join countries c on c.id = ss.country_id
      left join macro_series_refresh_state st on st.source_series_id=ss.id
      join preferred_source_series preferred on preferred.source_series_id = ss.id and preferred.source_rank = 1
      where ($1::text is null or c.iso2 = $1) and o.value is not null and o.period_start <= current_date
        -- CPI series for Russia and Ukraine are intentionally shown only from
        -- 2000 onwards: earlier observations are retained as raw provenance.
        and not (c.iso2 in ('RU', 'UA') and i.slug = 'inflation-cpi-annual' and o.period_start < date '2000-01-01')
    ) select iso2,source_slug,external_id,series_id,source_type,collection_status,checked_at,next_check_at,source_updated_at,error_code,slug, name, unit, frequency, source_name, period_start, period_end, value, as_of_date, ingested_at
    from ranked_observations where row_number <= $3 order by slug, period_start desc
  `, [iso2,new Date().toISOString(),history?6000:1]);


return rows;
}

export function referenceBasis(row:SeriesRow):"period"|"effective-date" {return row.source_slug==="ecb-data-portal"&&row.external_id==="FM.B.U2.EUR.4F.KR.MRR_FR.LEV"?"effective-date":"period";}
export function healthForRow(row:SeriesRow){return macroHealth({frequency:row.frequency,maximumReferenceAgeDays:row.source_slug==="fred"&&row.external_id==="DTWEXBGS"?14:undefined,referenceBasis:referenceBasis(row),periodStart:row.period_start,periodEnd:row.period_end,checkedAt:row.checked_at,nextCheckAt:row.next_check_at,sourceUpdatedAt:row.source_updated_at,collectionStatus:row.collection_status,errorCode:row.error_code});}
