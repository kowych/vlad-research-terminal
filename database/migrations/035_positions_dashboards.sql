begin;
create table if not exists position_dashboards (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique,
 instrument_slug text not null references market_instruments(slug),
 owner_key text not null default 'local-owner',
 version integer not null default 1 check(version>0),
 content jsonb not null,
 status text not null check(status in ('waiting','active','completed')),
 create_key uuid unique,
 create_hash text,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp()
);
create table if not exists position_revisions (
 dashboard_id uuid not null references position_dashboards(id),
 version integer not null,
 content jsonb not null,
 status text not null,
 action text not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(dashboard_id,version)
);
create table if not exists position_context_snapshots (
 id uuid primary key default gen_random_uuid(),
 dashboard_id uuid not null references position_dashboards(id),
 payload jsonb not null,
 captured_at timestamptz not null default clock_timestamp()
);
create table if not exists position_follow_ups (
 id uuid primary key default gen_random_uuid(),
 dashboard_id uuid not null references position_dashboards(id),
 title text not null,
 note text not null,
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists position_commands (
 dashboard_id uuid not null references position_dashboards(id),
 request_key uuid not null,
 input_hash text not null,
 applied_version integer not null,
 primary key(dashboard_id,request_key)
);
create table if not exists position_attachments (
 id uuid primary key default gen_random_uuid(),
 dashboard_id uuid not null references position_dashboards(id),
 filename text not null,
 mime_type text not null,
 sha256 text not null,
 bytes bytea not null check(octet_length(bytes)<=8388608),
 created_at timestamptz not null default clock_timestamp(),
 unique(dashboard_id,sha256,filename)
);
create index if not exists position_status_updated_idx on position_dashboards(owner_key,status,updated_at desc,id);
insert into position_dashboards(slug,instrument_slug,status,content)
 select 'gold-17-sep-2026','xau-usd','active','{"title":"Gold · 17 Sep 2026","thesis":"THESIS TO BE ADDED.","description":"DESCRIPTION TO BE ADDED.","invalidation":"INVALIDATION TO BE DEFINED.","risk":"TBC","horizon":"TBC","direction":"TBC","notes":"","legacyCanvas":{"src":"/trades/gold-2026-09-17/canvas.svg","width":7051,"height":4988,"label":"Gold trade canvas"}}'::jsonb
 where exists(select 1 from market_instruments where slug='xau-usd') on conflict(slug) do nothing;
insert into position_revisions(dashboard_id,version,content,status,action)
 select id,version,content,status,'legacy-import' from position_dashboards where slug='gold-17-sep-2026' on conflict do nothing;
commit;
