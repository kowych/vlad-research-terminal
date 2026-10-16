// Inventory the existing shared store. No acquisition, publication or scoring.
export const AUDIT_VERSION = 'fundamental-source-audit-v1';

export function internalPeriodGaps(periods, frequency) {
  const step = {monthly: 1, quarterly: 3, annual: 12}[frequency];
  if (!step) return null; // Daily gaps need the publisher's holiday calendar.
  const unique = [...new Set(periods)].sort();
  if (!unique.length) return [];
  const month = value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1;
  const start = month(unique[0]), end = month(unique.at(-1));
  if (!Number.isInteger(start) || !Number.isInteger(end) || end - start > 2400) {
    throw Error('Invalid or unsupported audit period range');
  }
  const known = new Set(unique.map(month)), gaps = [];
  for (let current = start; current <= end; current += step) {
    if (!known.has(current)) gaps.push(`${Math.floor(current / 12)}-${String(current % 12 + 1).padStart(2, '0')}-01`);
  }
  return gaps;
}

export const SERIES_SQL = `
with pilot_series as (
 select ss.id, c.iso2 country, c.currency_code currency, s.slug source,
 s.source_type, s.base_url, s.license_note, ss.external_id,
 i.slug indicator, coalesce(ss.display_name,i.name) name,
 coalesce(ss.unit,i.unit) unit, coalesce(ss.frequency,i.frequency) frequency
 from source_series ss join countries c on c.id=ss.country_id
 join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id
 where c.iso2='US' or c.currency_code='EUR'
), visible as (
 select o.* from observations o join pilot_series s on s.id=o.source_series_id
 where o.ingested_at<=$1 and (o.published_at is null or o.published_at<=$1)
 and (o.as_of_date is null or o.as_of_date<=($1::timestamptz at time zone 'UTC')::date)
), numeric_points as (
 select * from visible where value is not null and value::text not in ('NaN','Infinity','-Infinity')
 and period_start<=($1::timestamptz at time zone 'UTC')::date
), stats as (
 select source_series_id,count(*)::int rows,count(distinct period_start)::int periods,
 min(period_start)::text first_period,max(period_start)::text last_period,
 min(ingested_at)::text first_local_knowledge,max(ingested_at)::text last_local_knowledge,
 count(*) filter(where published_at is not null)::int with_publisher_instant,
 count(*) filter(where period_end is null)::int without_period_end,
 count(*) filter(where period_end<period_start)::int invalid_period_end,
 count(*) filter(where raw_payload->>'vintage_basis'='local-acquisition')::int local_acquisition_vintages,
 count(*) filter(where raw_payload->>'vintage_basis'='source-update')::int source_update_vintages,
 array_agg(distinct period_start::text order by period_start::text) period_dates
 from numeric_points group by source_series_id
), repeats as (
 select source_series_id,count(*)::int repeated_periods,
 count(*) filter(where value_count>1)::int changed_value_periods from (
 select source_series_id,period_start,count(distinct value) value_count from numeric_points group by source_series_id,period_start having count(*)>1
 ) r group by source_series_id
), invalid as (
 select source_series_id,count(*) filter(where value is null)::int null_values,
 count(*) filter(where value::text in ('NaN','Infinity','-Infinity'))::int nonfinite_values,
 count(*) filter(where period_start>($1::timestamptz at time zone 'UTC')::date)::int future_periods
 from visible group by source_series_id
)
select s.id::text series_id,s.country,s.currency,s.source,s.source_type,s.base_url,s.license_note,
 s.external_id,s.indicator,s.name,s.unit,s.frequency,
 coalesce(t.rows,0) rows,coalesce(t.periods,0) periods,t.first_period,t.last_period,
 t.first_local_knowledge,t.last_local_knowledge,coalesce(t.with_publisher_instant,0) with_publisher_instant,
 coalesce(t.without_period_end,0) without_period_end,coalesce(t.invalid_period_end,0) invalid_period_end,
 coalesce(t.local_acquisition_vintages,0) local_acquisition_vintages,coalesce(t.source_update_vintages,0) source_update_vintages,
 coalesce(r.repeated_periods,0) repeated_periods,coalesce(r.changed_value_periods,0) changed_value_periods,
 coalesce(v.null_values,0) null_values,coalesce(v.nonfinite_values,0) nonfinite_values,coalesce(v.future_periods,0) future_periods,
 coalesce(t.period_dates,'{}') period_dates,
 st.dataset_key,st.status collection_status,st.checked_at::text checked_at,st.next_check_at::text next_check_at,st.error_code,
 latest.id::text latest_observation_id,latest.value::text latest_value,latest.as_of_date::text latest_vintage,
 latest.revision_no latest_revision_no,latest.ingested_at::text latest_available_at,
 latest.published_at::text latest_published_at
from pilot_series s left join stats t on t.source_series_id=s.id
left join repeats r on r.source_series_id=s.id left join invalid v on v.source_series_id=s.id
left join macro_series_refresh_state st on st.source_series_id=s.id
left join lateral (
 select * from numeric_points o where o.source_series_id=s.id
 order by period_start desc,coalesce(as_of_date,period_start) desc,ingested_at desc,id desc limit 1
) latest on true order by s.country,s.indicator,s.source,s.external_id`;

// Accept a dedicated pg Client, never a Pool: all statements need one session.
export async function collectFundamentalAudit(client) {
  await client.query('begin isolation level repeatable read read only');
  try {
    await client.query("set local statement_timeout='30s'");
    await client.query("set local timezone='UTC'");
    const {rows: [clock]} = await client.query('select transaction_timestamp()::text cutoff, current_setting(\'transaction_read_only\') read_only');
    if (clock.read_only !== 'on') throw Error('Audit requires a read-only transaction');
    const at = clock.cutoff;
    const {rows: series} = await client.query(SERIES_SQL, [at]);
    const {rows: identities} = await client.query('select id::text,iso2,iso3,name,currency_code from countries order by iso2');
    const {rows: instruments} = await client.query("select id::text,slug,base_currency,quote_currency from market_instruments where base_currency in ('USD','EUR') or quote_currency in ('USD','EUR') order by slug");
    const {rows: tables} = await client.query("select tablename from pg_tables where schemaname='public' order by tablename");
    const {rows: foreignKeys} = await client.query(`select tc.table_name,kcu.column_name,ccu.table_name target_table,ccu.column_name target_column
      from information_schema.table_constraints tc
      join information_schema.key_column_usage kcu on kcu.constraint_name=tc.constraint_name and kcu.constraint_schema=tc.constraint_schema
      join information_schema.constraint_column_usage ccu on ccu.constraint_name=tc.constraint_name and ccu.constraint_schema=tc.constraint_schema
      where tc.constraint_type='FOREIGN KEY' and tc.table_schema='public'
      and (tc.table_name like 'calendar_%' or tc.table_name like 'news_%' or tc.table_name in ('observations','source_series'))
      order by tc.table_name,kcu.column_name`);
    const {rows: calendar} = await client.query(`with latest as (
      select distinct on(occurrence_id) * from calendar_event_revisions
      where available_at<=$1 and observed_at<=$1
      order by occurrence_id,observed_at desc,available_at desc,id desc
    ) select currency_code,count(*)::int occurrences,min(provider_timestamp)::text first_scheduled,
      max(provider_timestamp)::text last_scheduled,
      count(*) filter(where exists(select 1 from calendar_event_results r where r.occurrence_id=l.occurrence_id and r.available_at<=$1))::int with_result,
      count(*) filter(where exists(select 1 from calendar_release_period_evidence p where p.occurrence_id=l.occurrence_id and p.available_at<=$1))::int with_period_evidence,
      count(*) filter(where exists(select 1 from calendar_event_results r join calendar_event_revisions f on f.id=r.forecast_revision_id
        where r.occurrence_id=l.occurrence_id and r.available_at<=$1 and f.available_at<r.available_at and f.available_at<l.provider_timestamp))::int with_pre_schedule_forecast_link
      from latest l where currency_code in ('USD','EUR') group by currency_code order by currency_code`, [at]);
    const {rows: news} = await client.query(`select id::text,rule_version,as_of::text,published_at::text,
      jsonb_array_length(coalesce(payload->'events','[]')) event_count,
      jsonb_array_length(coalesce(payload->'developments'->'occurrences','[]')) occurrence_count
      from news_context_versions where as_of<=$1 and published_at<=$1 order by published_at desc,id desc limit 1`, [at]);
    const {rows: links} = await client.query(`select
      (select count(*)::int from news_event_indicators) indicator_links,
      (select count(*)::int from news_event_market_impacts) instrument_links,
      (select count(*)::int from news_occurrences where created_at<=$1) reviewed_occurrences,
      (select count(*)::int from news_cases where created_at<=$1) reviewed_cases`, [at]);
    const {rows: macroPublications} = await client.query(`select distinct on(country_iso2) id::text,country_iso2,rule_version,as_of::text,published_at::text
      from macro_context_versions where as_of<=$1 and published_at<=$1 order by country_iso2,published_at desc,id desc`, [at]);
    return {
      version: AUDIT_VERSION, cutoff: at, readOnly: true, scope: 'USD and existing EUR member-country series',
      limitations: ['inventory-not-a-currency-score','current-registry-and-checkpoints-not-historical-vintages',
        'internal-period-gaps-not-latest-release-readiness','no-publisher-requests-or-measured-ingestion-sla',
        'pre-schedule-forecast-link-not-proof-of-pre-actual-consensus','news-links-counts-not-validated-transmission'],
      identities, instruments, tables: tables.map(t => t.tablename), foreignKeys,
      series: series.map(({period_dates, ...row}) => ({...row, internalGaps: internalPeriodGaps(period_dates, row.frequency)})),
      calendar, news: news[0] ?? null, links: links[0], macroPublications,
    };
  } finally {
    await client.query('rollback');
  }
}
