begin;
alter table calendar_refresh_state add column if not exists results_checked_at timestamptz;
alter table calendar_refresh_state add column if not exists results_successful_check_at timestamptz;
alter table calendar_refresh_state add column if not exists results_error_code text;
alter table calendar_refresh_state add column if not exists results_failure_count integer not null default 0;
create table if not exists calendar_result_source_snapshots (
 id uuid primary key default gen_random_uuid(),
 source_url text not null,
 acquired_at timestamptz not null,
 available_at timestamptz not null default now(),
 payload_hash text not null,
 raw_payload jsonb not null,
 unique(source_url,acquired_at,payload_hash)
);
create table if not exists calendar_result_event_links (
 occurrence_id uuid primary key references calendar_occurrences(id),
 provider_event_id text not null unique,
 created_at timestamptz not null default now()
);
create table if not exists calendar_event_results (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references calendar_occurrences(id),
 matched_revision_id uuid not null references calendar_event_revisions(id),
 forecast_revision_id uuid references calendar_event_revisions(id),
 snapshot_id uuid not null references calendar_result_source_snapshots(id),
 provider_event_id text not null,
 observed_at timestamptz not null,
 available_at timestamptz not null default now(),
 content_hash text not null,
 actual_text text not null,
 actual_numeric numeric not null,
 unit text not null check(unit in ('percent','thousands','millions','index')),
 measure text not null,
 reference_period text check(reference_period is null),
 reported_forecast_text text,
 reported_previous_text text,
 revised_previous_text text,
 raw_payload jsonb not null,
 unique(occurrence_id,snapshot_id)
);
create index if not exists calendar_results_latest_idx on calendar_event_results(occurrence_id,observed_at desc,available_at desc,id desc);
commit;
