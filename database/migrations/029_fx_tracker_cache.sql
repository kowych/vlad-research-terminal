begin;
create table if not exists fx_tracker_cache (
  key text primary key,
  generated_at timestamptz not null,
  provider text not null,
  transport text not null,
  payload jsonb not null,
  imported_at timestamptz not null default now()
);
create table if not exists fx_tracker_refresh_jobs (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true check (singleton),
  status text not null check (status in ('queued', 'running', 'succeeded', 'partial', 'failed')),
  completed integer not null default 0,
  total integer not null default 17,
  phase text not null default 'queued',
  failed_instruments jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index if not exists fx_tracker_one_active_refresh
  on fx_tracker_refresh_jobs (singleton) where status in ('queued', 'running');
commit;
