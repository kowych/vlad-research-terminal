import "server-only";
import { query } from "@/lib/database";

export type CalendarRead = {
  from: string;
  to: string;
  currencies?: string[];
  impacts?: string[];
  asOf?: string;
  afterId?: string;
  limit?: number;
};

type EventRow = {
  occurrence_id: string; revision_id: string; title: string; currency_code: string;
  identity_quality: "provisional" | "ambiguous-source";
  impact: "High" | "Medium" | "Low" | "Holiday";
  provider_timestamp: string; provider_local_date: string;
  forecast_text: string | null; previous_text: string | null;
  observed_at: string; available_at: string; source_url: string;
  possible_same_release_ids: string[];
  actual_text:string|null; result_id:string|null; result_observed_at:string|null; result_source_url:string|null;
  provider_event_id:string|null; baseline_id:string|null; baseline_forecast:string|null; baseline_previous:string|null;
  reported_forecast_text:string|null; reported_previous_text:string|null; revised_previous_text:string|null; unit:string|null; measure:string|null;
};

function timestamp(value: string) {
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(Date.parse(value))) {
    throw new Error("Calendar timestamps require an explicit timezone offset");
  }
  return new Date(value).toISOString();
}

// Shared archived read boundary for Macro and Daily.
// As-of applies to both source acquisition and local availability: old cache
// imported today is not evidence that the terminal possessed it yesterday.
export async function readFfCalendar(input: CalendarRead, run: typeof query = query) {
  const from = timestamp(input.from), to = timestamp(input.to);
  const asOf = timestamp(input.asOf ?? new Date().toISOString());
  if (Date.parse(to) <= Date.parse(from) || Date.parse(to) - Date.parse(from) > 93 * 86400000) {
    throw new Error("Calendar range must be positive and at most 93 days");
  }
  if (Date.parse(asOf) > Date.now()) throw new Error("Calendar asOf cannot be in the future");
  const limit = input.limit ?? 200;
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error("Invalid calendar page size");
  if (input.afterId && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.afterId)) {
    throw new Error("Invalid calendar cursor");
  }
  const { rows } = await run<EventRow>(`
    with known as (
      select distinct on (r.occurrence_id) r.*, o.source_key, o.identity_quality
      from calendar_event_revisions r join calendar_occurrences o on o.id=r.occurrence_id
      where o.source_slug='forex-factory' and r.observed_at<=$3 and r.available_at<=$3
      order by r.occurrence_id,r.observed_at desc,r.available_at desc,r.id desc
    )
    , current_weeks as (
      select distinct on (provider_week_start) id,provider_week_start from calendar_source_snapshots
      where membership_complete and acquired_at<=$3 and available_at<=$3
      order by provider_week_start,acquired_at desc,available_at desc,id desc
    )
    select k.occurrence_id::text,k.id::text revision_id,k.title,k.currency_code,k.impact,k.identity_quality,
      k.provider_timestamp::text,k.provider_local_date::text,k.forecast_text,k.previous_text,
      k.observed_at::text,k.available_at::text,s.source_url,
      result.actual_text,result.id::text result_id,result.observed_at::text result_observed_at,
      result_source.source_url result_source_url,result.provider_event_id,
      baseline.id::text baseline_id,baseline.forecast_text baseline_forecast,baseline.previous_text baseline_previous,
      result.reported_forecast_text,result.reported_previous_text,result.revised_previous_text,result.unit,result.measure,
      array(select other.occurrence_id::text from known other
        where other.occurrence_id<>k.occurrence_id
          and (other.source_key::jsonb->>0)=(k.source_key::jsonb->>0)
          and (other.source_key::jsonb->>1)=(k.source_key::jsonb->>1)
          and abs(other.provider_local_date-k.provider_local_date)<=3
          and other.provider_local_date<>k.provider_local_date
        order by other.occurrence_id) possible_same_release_ids
    from known k join calendar_source_snapshots s on s.id=k.snapshot_id
    left join lateral(select rr.* from calendar_event_results rr where rr.occurrence_id=k.occurrence_id
      and rr.observed_at<=$3 and rr.available_at<=$3 and rr.matched_revision_id in
        (select id from calendar_event_revisions where occurrence_id=k.occurrence_id and provider_timestamp=k.provider_timestamp)
      order by rr.observed_at desc,rr.available_at desc,rr.id desc limit 1) result on true
    left join calendar_result_source_snapshots result_source on result_source.id=result.snapshot_id
    left join calendar_event_revisions baseline on baseline.id=result.forecast_revision_id
    where not exists(select 1 from current_weeks w where k.provider_local_date>=w.provider_week_start
      and k.provider_local_date<w.provider_week_start+7 and not exists(select 1 from calendar_snapshot_members m where m.snapshot_id=w.id and m.occurrence_id=k.occurrence_id))
      and k.provider_timestamp >= $1 and k.provider_timestamp < $2
      and ($4::text[] is null or k.currency_code=any($4))
      and ($5::text[] is null or k.impact=any($5))
      and ($6::uuid is null or k.occurrence_id>$6::uuid)
    order by k.occurrence_id limit $7`,
    [from, to, asOf, input.currencies ?? null, input.impacts ?? null, input.afterId ?? null, limit + 1]);
  const snapshot = await run<{ acquired_at: string; available_at: string; event_count: number }>(`
    select acquired_at::text,available_at::text,event_count from calendar_source_snapshots
    where source_slug='forex-factory' and acquired_at<=$1 and available_at<=$1
    order by acquired_at desc,available_at desc,id desc limit 1`, [asOf]);
  const health = await run<{last_successful_check_at:string|null}>(`select last_successful_check_at::text from calendar_refresh_state where source_slug='forex-factory' and last_successful_check_at<=$1 and updated_at<=$1`,[asOf]);
  const weeks = await run<{id:string;from_date:string;to_date:string;acquired_at:string;available_at:string}>(`
    select distinct on (provider_week_start) id::text,provider_week_start::text from_date,
      (provider_week_start+7)::text to_date,acquired_at::text,available_at::text
    from calendar_source_snapshots where source_slug='forex-factory' and membership_complete
      and acquired_at<=$1 and available_at<=$1 and provider_week_start is not null
      and provider_week_start<$3::timestamptz::date+1 and provider_week_start+7>=$2::timestamptz::date
    order by provider_week_start,acquired_at desc,available_at desc,id desc`,[asOf,from,to]);
  const latest = snapshot.rows[0];
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  return {
    asOf, from, to, source: "forex-factory" as const,
    events: page.map(row => ({
      occurrenceId: row.occurrence_id, revisionId: row.revision_id, title: row.title, identityQuality: row.identity_quality,
      currency: row.currency_code, impact: row.impact,
      providerTimestamp: new Date(row.provider_timestamp).toISOString(),
      providerLocalDate: row.provider_local_date, timingPrecision: "unverified" as const,
      forecast: row.result_id ? (row.baseline_id ? row.baseline_forecast : row.reported_forecast_text) : row.forecast_text,
      previous: row.result_id ? (row.revised_previous_text ?? row.reported_previous_text) : row.previous_text,
      actual: row.actual_text,
      releaseStatus: row.result_id ? "reported" as const : "unknown" as const,
      result: row.result_id ? {id:row.result_id,providerEventId:row.provider_event_id,
        sourceUrl:`https://www.forexfactory.com/calendar#detail=${row.provider_event_id}`,
        observedAt:new Date(row.result_observed_at!).toISOString(),unit:row.unit,measure:row.measure,referencePeriod:null,
        forecastRevisionId:row.baseline_id,forecastQuality:row.baseline_id?"pre-schedule-snapshot":"post-release-report",
        previousBeforeRelease:row.baseline_previous,reportedPrevious:row.reported_previous_text,revisedPrevious:row.revised_previous_text} : null,
      elapsedByProviderTimestamp: Date.parse(row.provider_timestamp) < Date.parse(asOf),
      observedAt: new Date(row.observed_at).toISOString(),
      availableAt: new Date(row.available_at).toISOString(), sourceUrl: row.source_url,
      possibleSameReleaseIds: row.possible_same_release_ids,
    })),
    hasMore, nextCursor: hasMore ? page.at(-1)!.occurrence_id : null,
    // No complete-currency, precise timing, release result or successful new
    // source check is implied by archiving an existing weekly cache.
    coverage: {
      status: latest ? "partial" as const : "missing" as const,
      acquiredAt: latest ? new Date(latest.acquired_at).toISOString() : null,
      availableAt: latest ? new Date(latest.available_at).toISOString() : null,
      sourceAgeSeconds: latest ? Math.max(0, (Date.parse(asOf) - Date.parse(latest.acquired_at)) / 1000) : null,
      lastSuccessfulCheckAt: health.rows[0]?.last_successful_check_at ? new Date(health.rows[0].last_successful_check_at).toISOString() : null,
      scheduleWeeks: weeks.rows.map(w=>({snapshotId:w.id,fromDate:w.from_date,toDate:w.to_date,acquiredAt:new Date(w.acquired_at).toISOString(),availableAt:new Date(w.available_at).toISOString()})),
      capabilities: { actuals: true, actualsCoverage: "reviewed-major-events" as const, resultContractVersion: "ff-results-major-v2", verifiedTiming: false, verifiedRangeCompleteness: false },
      reasons: ["weekly-export-only", "timing-unverified", "actuals-partial-majors", "reference-period-unverified"],
    },
  };
}
