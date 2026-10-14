begin;
-- Provider snapshots and event revisions are append-only application records.
-- Existing economic_calendar_events/Tracker caches remain unchanged.
create table if not exists calendar_source_snapshots (
 id uuid primary key default gen_random_uuid(),
 source_slug text not null check(source_slug = 'forex-factory'),
 source_url text not null,
 acquired_at timestamptz not null,
 available_at timestamptz not null default now(),
 payload_hash text not null,
 raw_payload jsonb not null,
 event_count integer not null check(event_count > 0),
 unique(source_slug, acquired_at, payload_hash)
);
create table if not exists calendar_occurrences (
 id uuid primary key,
 source_slug text not null check(source_slug = 'forex-factory'),
 source_key text not null,
 identity_version text not null check(identity_version = 'ff-local-day-v1'),
 identity_quality text not null default 'provisional' check(identity_quality in ('provisional','ambiguous-source')),
 created_at timestamptz not null default now(),
 unique(source_slug, source_key)
);
alter table calendar_occurrences add column if not exists identity_quality text not null default 'provisional'
 check(identity_quality in ('provisional','ambiguous-source'));
create table if not exists calendar_event_revisions (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references calendar_occurrences(id),
 snapshot_id uuid not null references calendar_source_snapshots(id),
 observed_at timestamptz not null,
 available_at timestamptz not null default now(),
 content_hash text not null,
 title text not null,
 currency_code text not null,
 impact text not null check(impact in ('High','Medium','Low','Holiday')),
 provider_timestamp timestamptz not null,
 provider_local_date date not null,
 timing_precision text not null check(timing_precision = 'unverified'),
 forecast_text text,
 previous_text text,
 actual_text text check(actual_text is null),
 release_status text not null check(release_status = 'unknown'),
 raw_payload jsonb not null,
 unique(occurrence_id,snapshot_id)
);
create index if not exists calendar_revisions_latest_idx
 on calendar_event_revisions(occurrence_id,observed_at desc,available_at desc,id desc);
create index if not exists calendar_snapshots_latest_idx
 on calendar_source_snapshots(source_slug,acquired_at desc);
commit;
