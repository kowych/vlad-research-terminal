begin;
insert into sources(slug,name,tier,source_type,base_url) values('statistics-bureau-japan','Statistics Bureau of Japan / e-Stat',1,'official','https://www.stat.go.jp') on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('core-cpi-ex-fresh-food-energy','CPI excluding fresh food and energy','inflation','percent y/y','monthly'),
 ('cpi-ex-food-ex-alcohol-and-energy','CPI excluding food except alcohol and energy','inflation','percent y/y','monthly') on conflict(slug) do nothing;
-- The source/method binding trigger remains the authoritative allowlist.
create or replace function check_official_release_binding() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
   where o.id=new.observation_id and ss.id=new.source_series_id
   and o.period_start=(new.proof->>'latestPeriod')::date and o.period_end=(new.proof->>'latestPeriodEnd')::date
   and o.value=(new.proof->>'latestValue')::numeric and ss.external_id=new.proof->>'identity'
   and ((s.slug='ons' and new.proof->>'method'='ons-latest-edition-v1') or (s.slug='statcan' and new.proof->>'method'='statcan-latest-cube-v1') or (s.slug='stats-nz' and new.proof->>'method'='statsnz-latest-release-v1') or (s.slug='statistics-bureau-japan' and new.proof->>'method'='sbj-estat-monthly-file-v1')))
 then raise exception 'Official release observation binding mismatch';end if;
 if exists(select 1 from unnest(new.snapshot_ids) x(id) left join macro_dataset_snapshots m on m.id=x.id
   where m.id is null or m.dataset_key<>new.dataset_key or m.known_at>new.checked_at)
 then raise exception 'Official release snapshot binding mismatch';end if;
 return new;
end $$;
commit;
