begin;
-- Add identities and links; retain every existing series/observation UUID.
create table if not exists currencies (
 code text primary key check(code ~ '^[A-Z]{3}$')
);
insert into currencies(code) values('USD'),('EUR') on conflict do nothing;
insert into currencies(code) select distinct currency_code from countries where currency_code is not null on conflict do nothing;

create table if not exists economies (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check(slug ~ '^[a-z][a-z0-9-]+$'),
 name text not null,
 kind text not null check(kind in ('country','currency-union')),
 country_id uuid unique references countries(id),
 currency_code text references currencies(code),
 created_at timestamptz not null default clock_timestamp(),
 check((kind='country')=(country_id is not null))
);
create or replace function register_country_economy() returns trigger language plpgsql as $$
begin
 if new.currency_code is not null then insert into currencies(code) values(new.currency_code) on conflict do nothing; end if;
 insert into economies(slug,name,kind,country_id,currency_code)
 values(lower(new.iso2),new.name,'country',new.id,new.currency_code) on conflict(country_id) do nothing;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='countries'::regclass and tgname='country_economy_identity') then
 create trigger country_economy_identity after insert on countries for each row execute function register_country_economy();
 end if;
end $$;
insert into economies(slug,name,kind,country_id,currency_code)
select lower(iso2),name,'country',id,currency_code from countries on conflict(country_id) do nothing;
insert into economies(slug,name,kind,currency_code) values('euro-area','Euro area','currency-union','EUR') on conflict(slug) do nothing;

-- Identity-only countries: no new desks, data collectors or LIVE coverage.
insert into countries(iso2,iso3,name,currency_code,active) values
 ('AT','AUT','Austria','EUR',false),('BE','BEL','Belgium','EUR',false),('BG','BGR','Bulgaria','EUR',false),
 ('CY','CYP','Cyprus','EUR',false),('EE','EST','Estonia','EUR',false),('FI','FIN','Finland','EUR',false),
 ('GR','GRC','Greece','EUR',false),('HR','HRV','Croatia','EUR',false),('IE','IRL','Ireland','EUR',false),
 ('LT','LTU','Lithuania','EUR',false),('LU','LUX','Luxembourg','EUR',false),('LV','LVA','Latvia','EUR',false),
 ('MT','MLT','Malta','EUR',false),('NL','NLD','Netherlands','EUR',false),('PT','PRT','Portugal','EUR',false),
 ('SI','SVN','Slovenia','EUR',false),('SK','SVK','Slovakia','EUR',false)
on conflict(iso2) do nothing;

create table if not exists economy_country_memberships (
 economy_id uuid not null references economies(id),country_id uuid not null references countries(id),
 valid_from date not null,valid_to date,source_url text not null,
 known_at timestamptz not null default clock_timestamp(),
 primary key(economy_id,country_id,valid_from),check(valid_to is null or valid_to>valid_from)
);
-- ECB membership dates, distinct from retrospective fixed-composition EA21 statistics.
insert into economy_country_memberships(economy_id,country_id,valid_from,source_url)
select e.id,c.id,v.joined::date,'https://www.ecb.europa.eu/euro/intro/html/index.en.html'
from (values ('AT','1999-01-01'),('BE','1999-01-01'),('DE','1999-01-01'),('ES','1999-01-01'),
 ('FI','1999-01-01'),('FR','1999-01-01'),('IE','1999-01-01'),('IT','1999-01-01'),('LU','1999-01-01'),
 ('NL','1999-01-01'),('PT','1999-01-01'),('GR','2001-01-01'),('SI','2007-01-01'),('CY','2008-01-01'),
 ('MT','2008-01-01'),('SK','2009-01-01'),('EE','2011-01-01'),('LV','2014-01-01'),('LT','2015-01-01'),
 ('HR','2023-01-01'),('BG','2026-01-01')) v(iso2,joined)
join countries c on c.iso2=v.iso2 cross join economies e where e.slug='euro-area'
on conflict do nothing;

-- Fresh bootstrap seeds its original country desks after schema.sql. Link them too.
create or replace function register_euro_area_member() returns trigger language plpgsql as $$
declare joined date;
begin
 joined:=case
 when new.iso2 in ('AT','BE','DE','ES','FI','FR','IE','IT','LU','NL','PT') then date '1999-01-01'
 when new.iso2='GR' then date '2001-01-01' when new.iso2='SI' then date '2007-01-01'
 when new.iso2 in ('CY','MT') then date '2008-01-01' when new.iso2='SK' then date '2009-01-01'
 when new.iso2='EE' then date '2011-01-01' when new.iso2='LV' then date '2014-01-01'
 when new.iso2='LT' then date '2015-01-01' when new.iso2='HR' then date '2023-01-01'
 when new.iso2='BG' then date '2026-01-01' else null end;
 if joined is not null then
 insert into economy_country_memberships(economy_id,country_id,valid_from,source_url)
 select id,new.id,joined,'https://www.ecb.europa.eu/euro/intro/html/index.en.html' from economies where slug='euro-area'
 on conflict do nothing;
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='countries'::regclass and tgname='euro_area_membership_identity') then
 create trigger euro_area_membership_identity after insert on countries for each row execute function register_euro_area_member();
 end if;
end $$;

-- Existing collectors keep their country scope. Aggregate rows have no fake country.
alter table source_series alter column country_id drop not null;
create unique index if not exists source_series_aggregate_identity on source_series(source_id,external_id) where country_id is null;
create table if not exists economy_source_series (
 source_series_id uuid primary key references source_series(id),economy_id uuid not null references economies(id),
 definition jsonb not null default '{}' check(jsonb_typeof(definition)='object')
);
insert into economy_source_series(source_series_id,economy_id)
select s.id,e.id from source_series s join economies e on e.country_id=s.country_id on conflict do nothing;
-- Describe retained US values without changing the source row or its history.
update economy_source_series x set definition=v.definition
from source_series ss join sources s on s.id=ss.source_id join countries c on c.id=ss.country_id,
 (values
 ('CPIAUCSL','{"nativeUnit":"Index 1982-1984=100, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('CPILFESL','{"nativeUnit":"Index 1982-1984=100, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('UNRATE','{"nativeUnit":"Percent of labour force, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('PAYEMS','{"nativeUnit":"Thousands of employees, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('GDPC1','{"nativeUnit":"Billions of chained 2017 USD, SAAR","seasonalAdjustment":"SAAR"}'::jsonb),
 ('A191RL1Q225SBEA','{"nativeUnit":"Percent q/q, annualized (SAAR)","seasonalAdjustment":"SAAR","growthBasis":"annualized-qoq"}'::jsonb)
 ) v(external_id,definition)
where x.source_series_id=ss.id and c.iso2='US' and s.slug='fred' and ss.external_id=v.external_id and x.definition='{}'::jsonb;
create or replace function check_economy_series_link() returns trigger language plpgsql as $$
begin
 if tg_op='UPDATE' and (new.source_series_id<>old.source_series_id or new.economy_id<>old.economy_id) then
 raise exception 'Shared series scope cannot be reassigned';
 end if;
 if not exists(select 1 from source_series s join economies e on e.id=new.economy_id where s.id=new.source_series_id
 and ((s.country_id is null and e.kind='currency-union') or s.country_id=e.country_id)) then
 raise exception 'Inconsistent shared economy scope';
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='economy_source_series'::regclass and tgname='economy_scope_consistency') then
 create trigger economy_scope_consistency before insert or update on economy_source_series for each row execute function check_economy_series_link();
 end if;
end $$;
create or replace function register_country_series_economy() returns trigger language plpgsql as $$
begin
 if new.country_id is not null then
 insert into economy_source_series(source_series_id,economy_id)
 select new.id,e.id from economies e where e.country_id=new.country_id on conflict do nothing;
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='source_series'::regclass and tgname='series_economy_identity') then
 create trigger series_economy_identity after insert on source_series for each row execute function register_country_series_economy();
 end if;
end $$;
create or replace function validate_series_economy() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from source_series s join economy_source_series x on x.source_series_id=s.id
 join economies e on e.id=x.economy_id where s.id=new.id
 and ((s.country_id is null and e.kind='currency-union') or (s.country_id=e.country_id))) then
 raise exception 'Missing or inconsistent shared economy scope';
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='source_series'::regclass and tgname='series_economy_required') then
 create constraint trigger series_economy_required after insert or update of country_id on source_series
 deferrable initially deferred for each row execute function validate_series_economy();
 end if;
end $$;

create table if not exists macro_dataset_snapshots (
 id uuid primary key default gen_random_uuid(),dataset_key text not null,source_url text not null,
 content_hash text not null,payload jsonb not null,known_at timestamptz not null default clock_timestamp(),
 hash_basis text not null default 'normalized-response-v1',unique(dataset_key,source_url,content_hash),
 check(source_url !~* '(api_key|token|password)=')
);
create or replace function preserve_economy_evidence() returns trigger language plpgsql as $$
begin raise exception 'Shared economy evidence is immutable';end $$;
do $$ declare tbl text; begin
 foreach tbl in array array['economy_country_memberships','macro_dataset_snapshots'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_economy_evidence') then
 execute format('create trigger immutable_economy_evidence before update or delete on %I for each row execute function preserve_economy_evidence()',tbl);
 end if;
 end loop;
end $$;

insert into indicators(slug,name,category,unit,frequency) values
 ('policy-target-lower','Fed target range · lower','policy','percent','daily'),
 ('policy-target-upper','Fed target range · upper','policy','percent','daily'),
 ('pce-index','PCE price index','inflation','index','monthly'),
 ('core-pce-index','Core PCE price index','inflation','index','monthly'),
 ('deposit-facility-rate','ECB deposit facility rate','policy','percent per annum','daily')
on conflict(slug) do nothing;
commit;
