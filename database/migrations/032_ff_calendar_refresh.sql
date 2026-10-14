begin;
create table if not exists calendar_refresh_state (
 source_slug text primary key check(source_slug='forex-factory'),
 job_id uuid,
 status text not null default 'idle' check(status in ('idle','queued','running','succeeded','failed')),
 attempted_at timestamptz,
 updated_at timestamptz not null default now(),
 last_successful_check_at timestamptz,
 next_allowed_at timestamptz not null default now(),
 failure_count integer not null default 0,
 error_code text
);
insert into calendar_refresh_state(source_slug) values('forex-factory') on conflict do nothing;
alter table calendar_source_snapshots add column if not exists provider_week_start date;
alter table calendar_source_snapshots add column if not exists membership_complete boolean not null default false;
create table if not exists calendar_snapshot_members (
 snapshot_id uuid not null references calendar_source_snapshots(id),
 occurrence_id uuid not null references calendar_occurrences(id),
 primary key(snapshot_id,occurrence_id)
);
commit;
