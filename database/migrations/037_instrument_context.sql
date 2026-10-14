begin;
-- All existing publishers enter one archive in the same transaction as cache.
-- Bootstrap availability is NOW, never an old provider/bar/publication date.
create table if not exists market_input_revisions (
 id uuid primary key default gen_random_uuid(), cache_key text not null,
 fingerprint text not null, generated_at timestamptz not null,
 source_imported_at timestamptz not null, available_at timestamptz not null default clock_timestamp(),
 provider text not null, transport text not null, payload jsonb not null,
 series_slug text references market_price_series(slug), identity_valid boolean not null default true,
 series_definition jsonb, unique(cache_key,fingerprint)
);
create index if not exists market_input_known on market_input_revisions(cache_key,available_at desc,generated_at desc,id);
create table if not exists market_bar_revisions (
 input_revision_id uuid not null references market_input_revisions(id),
 series_slug text not null references market_price_series(slug), session_date date not null,
 open double precision not null, high double precision not null, low double precision not null, close double precision not null,
 primary key(input_revision_id,session_date),
 check(high>=greatest(open,low,close) and low<=least(open,high,close))
);
create index if not exists market_bar_series_date on market_bar_revisions(series_slug,session_date desc);
create table if not exists instrument_context_versions (
 id uuid primary key default gen_random_uuid(), fingerprint text not null unique,
 horizon text not null, rule_version text not null, as_of timestamptz not null,
 published_at timestamptz not null default clock_timestamp(), manifest jsonb not null, payload jsonb not null
);
create index if not exists instrument_context_recent on instrument_context_versions(published_at desc,id desc);
-- Parse defensively; malformed source data is retained as evidence but never OHLC.
create or replace function archive_market_input(k text,g timestamptz,i timestamptz,p text,t text,v jsonb) returns void language plpgsql as $$
declare revision uuid; definition jsonb; series text; valid boolean:=true; bar jsonb; d date; o float8; h float8; l float8; c float8;
begin
 if k like 'market:%' then
  select s.slug,s.definition into series,definition from market_price_series s join market_instrument_aliases a on a.instrument_id=s.instrument_id
   where a.namespace='terminal' and a.alias=upper(substr(k,8)) and s.selection_policy='tracker-legacy-v1' and s.series_kind<>'derived' limit 1;
  valid:=series is not null and (v->>'seriesId' is null or v->>'seriesId'=series) and (v->>'instrumentId' is null or v->>'instrumentId'=definition->>'instrumentId')
   and exists(select 1 from market_price_series s join market_instrument_aliases a on a.instrument_id=s.instrument_id where s.slug=series and a.namespace='terminal' and a.alias=upper(substr(k,8)))
   and (t<>'manual-refresh' or p=definition->>'providerLabel');
 end if;
 insert into market_input_revisions(cache_key,fingerprint,generated_at,source_imported_at,provider,transport,payload,series_slug,identity_valid,series_definition)
 values(k,md5(jsonb_build_array(extract(epoch from g),p,t,v)::text),g,i,p,t,v,series,valid,definition) on conflict do nothing returning id into revision;
 if revision is null or not valid or series is null then return;end if;
 if jsonb_typeof(v->'bars')<>'array' then return;end if;
 for bar in select value from jsonb_array_elements(v->'bars') loop
  begin
   if not (coalesce(bar->>'datetime','') ~ '^\d{4}-\d{2}-\d{2}') then continue;end if;
   d:=substr(bar->>'datetime',1,10)::date;
   o:=(bar->>'open')::float8;h:=(bar->>'high')::float8;l:=(bar->>'low')::float8;c:=(bar->>'close')::float8;
   if o is null or h is null or l is null or c is null or o in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or h in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or l in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or c in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or h<greatest(o,c,l) or l>least(o,c,h) then continue;end if;
   insert into market_bar_revisions values(revision,series,d,o,h,l,c) on conflict do nothing;
  exception when invalid_text_representation or datetime_field_overflow or numeric_value_out_of_range then continue;
  end;
 end loop;
end $$;
create or replace function archive_tracker_cache_row() returns trigger language plpgsql as $$
begin perform archive_market_input(new.key,new.generated_at,new.imported_at,new.provider,new.transport,new.payload);return new;end $$;
do $$ begin if not exists(select 1 from pg_trigger where tgrelid='fx_tracker_cache'::regclass and tgname='tracker_input_archive') then
 create trigger tracker_input_archive after insert or update on fx_tracker_cache for each row execute function archive_tracker_cache_row();end if;end $$;
select archive_market_input(key,generated_at,imported_at,provider,transport,payload) from fx_tracker_cache;
-- Historical rows are append-only even when an application bug attempts an update.
create or replace function prevent_context_rewrite() returns trigger language plpgsql as $$ begin raise exception 'Archived context evidence is immutable';end $$;
do $$ declare tbl text;begin foreach tbl in array array['market_input_revisions','market_bar_revisions','instrument_context_versions'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_evidence') then execute format('create trigger immutable_evidence before update or delete on %I for each row execute function prevent_context_rewrite()',tbl);end if;end loop;end $$;
commit;
