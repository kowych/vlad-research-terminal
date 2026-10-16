begin;
insert into sources(slug,name,tier,source_type,base_url) values('stats-nz','Stats NZ',1,'official','https://www.stats.govt.nz') on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('current-account-gdp-ttm','Current account / trailing-year GDP','external','percent, trailing-year flows','quarterly'),
 ('niip-gdp-ttm','NIIP / trailing-year GDP','external','percent, stock / trailing-year flow','quarterly') on conflict(slug) do nothing;
do $$ declare constraint_name text; begin
 for constraint_name in select conname from pg_constraint where conrelid='macro_official_release_checks'::regclass and contype='c'
  and pg_get_constraintdef(oid) like '%method%' loop
 execute format('alter table macro_official_release_checks drop constraint %I',constraint_name);
 end loop;
 alter table macro_official_release_checks add constraint official_release_method check(jsonb_typeof(proof->'method')='string' and (proof->>'method') ~ '^[a-z][a-z0-9-]{1,79}$');
end $$;
create or replace function check_official_release_binding() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
   where o.id=new.observation_id and ss.id=new.source_series_id
   and o.period_start=(new.proof->>'latestPeriod')::date and o.period_end=(new.proof->>'latestPeriodEnd')::date
   and o.value=(new.proof->>'latestValue')::numeric and ss.external_id=new.proof->>'identity'
   and ((s.slug='ons' and new.proof->>'method'='ons-latest-edition-v1') or (s.slug='statcan' and new.proof->>'method'='statcan-latest-cube-v1') or (s.slug='stats-nz' and new.proof->>'method'='statsnz-latest-release-v1')))
 then raise exception 'Official release observation binding mismatch';end if;
 if exists(select 1 from unnest(new.snapshot_ids) x(id) left join macro_dataset_snapshots m on m.id=x.id
   where m.id is null or m.dataset_key<>new.dataset_key or m.known_at>new.checked_at)
 then raise exception 'Official release snapshot binding mismatch';end if;
 return new;
end $$;
commit;
