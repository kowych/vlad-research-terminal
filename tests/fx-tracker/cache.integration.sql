-- Uses temporary copies and rolls back; no production records are changed.
\set ON_ERROR_STOP on
do $$
declare fixture_id text; fixture_owner text;
begin
 if current_database()<>'research_test' or current_user<>'research_test_runner' or session_user<>current_user
  or not exists(select 1 from pg_catalog.pg_roles where rolname=current_user
   and not rolsuper and not rolcreatedb and not rolcreaterole and not rolreplication and not rolbypassrls and not rolinherit)
  or exists(select 1 from pg_catalog.pg_auth_members m join pg_catalog.pg_roles r on r.oid=m.member where r.rolname=current_user)
 then raise exception 'Dedicated isolated test database and constrained test-role required';end if;
 select i.instance_id::text,pg_catalog.pg_get_userbyid(c.relowner) into strict fixture_id,fixture_owner
  from test_identity.instance i join pg_catalog.pg_class c on c.oid='test_identity.instance'::regclass
  where i.purpose='research-tests';
 if fixture_owner<>'research_test_owner' or fixture_id is distinct from current_setting('research.test_instance_id',true)
 then raise exception 'Verified isolated test instance marker required';end if;
end $$;
begin;
create temporary table fx_tracker_cache (like public.fx_tracker_cache including all);
create temporary table fx_tracker_refresh_jobs (like public.fx_tracker_refresh_jobs including all);
insert into fx_tracker_cache (key, generated_at, provider, transport, payload) values
 ('market:EUR/USD', '2026-09-22T12:00:00Z', 'test', 'manual-refresh', '{"bars":[1]}'),
 ('market:GBP/USD', '2026-09-21T12:00:00Z', 'test', 'vault-json', '{"bars":[2]}');
insert into fx_tracker_cache (key, generated_at, provider, transport, payload)
 values ('market:EUR/USD', '2026-09-21T12:00:00Z', 'test', 'vault-json', '{"bars":[0]}')
 on conflict(key) do update set generated_at=excluded.generated_at, payload=excluded.payload
 where excluded.generated_at > fx_tracker_cache.generated_at;
do $$ begin
 if (select payload->'bars' from fx_tracker_cache where key='market:EUR/USD') <> '[1]'::jsonb then raise exception 'older import replaced manual data'; end if;
 if (select count(*) from fx_tracker_cache) <> 2 then raise exception 'partial import lost last-good market'; end if;
end $$;
insert into fx_tracker_refresh_jobs (status) values ('queued');
insert into fx_tracker_refresh_jobs (status) values ('queued')
 on conflict(singleton) where status in ('queued','running') do nothing;
do $$ begin
 if (select count(*) from fx_tracker_refresh_jobs) <> 1 then raise exception 'duplicate job admitted'; end if;
end $$;
update fx_tracker_refresh_jobs set status='succeeded', finished_at=now();
insert into fx_tracker_refresh_jobs (status) values ('queued');
do $$ begin
 if (select count(*) from fx_tracker_refresh_jobs) <> 2 then raise exception 'completed job blocked retry'; end if;
end $$;
rollback;
