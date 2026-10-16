begin;
insert into sources(slug,name,tier,source_type,base_url) values
 ('ons','Office for National Statistics',1,'official','https://www.ons.gov.uk'),
 ('statcan','Statistics Canada',1,'official','https://www150.statcan.gc.ca'),
 ('bank-of-canada','Bank of Canada',1,'official','https://www.bankofcanada.ca')
on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('cpi-index','Consumer price index','inflation','index','monthly'),
 ('trimmed-mean-inflation-yoy','Trimmed-mean annual inflation','inflation','percent y/y','monthly'),
 ('employment-level','Employment level','labour','thousand persons','monthly'),
 ('real-gdp-level','Real GDP level','growth','native currency and basis','quarterly'),
 ('nominal-gdp-level','Nominal GDP level','growth','native currency and basis','quarterly'),
 ('current-account-balance','Current account balance','external','native currency and flow basis','quarterly'),
 ('net-international-investment-position','Net international investment position','external','native currency and valuation basis','quarterly')
on conflict(slug) do nothing;

-- Every successful check binds a specific retained value and the original publisher payloads.
create table if not exists macro_official_release_checks (
 id uuid primary key default gen_random_uuid(),
 source_series_id uuid not null references source_series(id),
 observation_id uuid not null references observations(id),
 dataset_key text not null,
 checked_at timestamptz not null default clock_timestamp(),
 valid_until timestamptz not null,
 snapshot_ids uuid[] not null check(cardinality(snapshot_ids)>0),
 proof jsonb not null check(jsonb_typeof(proof)='object'),
 check(proof->>'method' in ('ons-latest-edition-v1','statcan-latest-cube-v1'))
);
create index if not exists macro_official_release_check_latest on macro_official_release_checks(source_series_id,checked_at desc,id desc);
create or replace function check_official_release_binding() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
   where o.id=new.observation_id and ss.id=new.source_series_id
   and o.period_start=(new.proof->>'latestPeriod')::date and o.period_end=(new.proof->>'latestPeriodEnd')::date
   and o.value=(new.proof->>'latestValue')::numeric and ss.external_id=new.proof->>'identity'
   and ((s.slug='ons' and new.proof->>'method'='ons-latest-edition-v1') or (s.slug='statcan' and new.proof->>'method'='statcan-latest-cube-v1')))
 then raise exception 'Official release observation binding mismatch';end if;
 if exists(select 1 from unnest(new.snapshot_ids) x(id) left join macro_dataset_snapshots m on m.id=x.id
   where m.id is null or m.dataset_key<>new.dataset_key or m.known_at>new.checked_at)
 then raise exception 'Official release snapshot binding mismatch';end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='macro_official_release_checks'::regclass and tgname='official_release_binding') then
 create trigger official_release_binding before insert on macro_official_release_checks for each row execute function check_official_release_binding();end if;
 if not exists(select 1 from pg_trigger where tgrelid='macro_official_release_checks'::regclass and tgname='immutable_economy_evidence') then
 create trigger immutable_economy_evidence before update or delete on macro_official_release_checks for each row execute function preserve_economy_evidence();end if;
end $$;
commit;
