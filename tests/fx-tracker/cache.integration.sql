-- Uses temporary copies and rolls back; no production records are changed.
\set ON_ERROR_STOP on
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
