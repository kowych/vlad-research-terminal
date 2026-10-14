-- Append same-day corrections without changing retained observations.
alter table observations add column if not exists revision_no integer not null default 0 check (revision_no >= 0);
alter table observations drop constraint if exists observations_source_series_id_period_start_as_of_date_key;
create unique index if not exists observations_series_period_vintage_revision_key on observations(source_series_id,period_start,as_of_date,revision_no);

create table if not exists macro_dataset_refresh_state (
  dataset_key text primary key,
  attempted_at timestamptz,
  checked_at timestamptz,
  next_check_at timestamptz not null default now(),
  failures integer not null default 0,
  error_code text,
  status text not null default 'pending' check (status in ('pending','updated','unchanged','failed'))
);
create table if not exists macro_series_refresh_state (
  source_series_id uuid primary key references source_series(id),
  dataset_key text not null references macro_dataset_refresh_state(dataset_key),
  attempted_at timestamptz,
  checked_at timestamptz,
  next_check_at timestamptz,
  source_updated_at date,
  status text not null check (status in ('updated','unchanged','failed')),
  error_code text
);
create table if not exists macro_refresh_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  country_scope text,
  status text not null default 'started' check (status in ('started','completed','partial','failed','interrupted')),
  result jsonb
);
