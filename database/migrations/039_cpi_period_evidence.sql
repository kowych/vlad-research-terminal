begin;
create table if not exists calendar_period_source_snapshots (
 id uuid primary key default gen_random_uuid(),
 source_url text not null check(source_url='https://www.bls.gov/news.release/cpi.nr0.htm'),
 payload_hash text not null,
 raw_payload text not null check(octet_length(raw_payload)<=2000000),
 rule_version text not null,
 published_at timestamptz not null,
 period_start date not null,
 period_end date not null check(period_end>=period_start),
 acquired_at timestamptz not null,
 available_at timestamptz not null default clock_timestamp(),
 check(published_at<=acquired_at and acquired_at<=available_at),
 unique(source_url,payload_hash,rule_version)
);
alter table calendar_release_period_evidence add column if not exists source_snapshot_id uuid references calendar_period_source_snapshots(id);
alter table calendar_release_period_evidence add column if not exists rule_version text;
create unique index if not exists calendar_automatic_period_unique on calendar_release_period_evidence(matched_revision_id,source_snapshot_id) where source_snapshot_id is not null;
create table if not exists calendar_period_refresh_state (
 source_slug text primary key check(source_slug='bls-cpi-period'),
 attempted_at timestamptz,
 last_successful_check_at timestamptz,
 next_allowed_at timestamptz not null default now(),
 failure_count integer not null default 0,
 error_code text
);
insert into calendar_period_refresh_state(source_slug) values('bls-cpi-period') on conflict do nothing;
create or replace function prevent_period_rewrite() returns trigger language plpgsql as $$ begin raise exception 'Reporting-period evidence is immutable';end $$;
do $$ declare tbl text;begin foreach tbl in array array['calendar_period_source_snapshots','calendar_release_period_evidence'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_period_evidence') then execute format('create trigger immutable_period_evidence before update or delete on %I for each row execute function prevent_period_rewrite()',tbl);end if;end loop;end $$;
commit;
