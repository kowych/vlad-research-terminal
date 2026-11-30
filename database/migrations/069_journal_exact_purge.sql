-- Additive, exact-UUID purge only. Existing immutable UPDATE protections remain.
-- Working application requires separate owner approval; guarded55432 first.
begin;
create table journal_purge_capabilities (
 backend_pid integer not null, transaction_id bigint not null, idea_id uuid not null,
 primary key(backend_pid,transaction_id,idea_id)
);
revoke all on journal_purge_capabilities from public;
create function journal_purge_allowed(target uuid) returns boolean language sql security definer set search_path from current as $$
 select exists(select 1 from journal_purge_capabilities c join position_dashboards d on d.id=c.idea_id
 where c.backend_pid=pg_backend_pid() and c.transaction_id=txid_current() and c.idea_id=target
 and d.owner_key='local-owner' and d.content->>'kind'='journal-idea-v1')
$$;
revoke all on function journal_purge_allowed(uuid) from public;
create or replace function journal_revision_guard() returns trigger language plpgsql set search_path from current as $$
begin
 if old.content->>'kind'='journal-idea-v1' then
  if tg_op='DELETE' and journal_purge_allowed(old.dashboard_id) then return old;end if;
  raise exception 'Journal revisions are immutable';
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create or replace function journal_immutable_context() returns trigger language plpgsql set search_path from current as $$
begin
 if tg_op='DELETE' and journal_purge_allowed(old.dashboard_id) then return old;end if;
 raise exception 'Journal entry context is immutable';
end $$;
create function journal_purge_archive_guard() returns trigger language plpgsql set search_path from current as $$
begin
 if tg_op='DELETE' and old.cache_key like 'author-translation:task:%' and old.provider='OpenAI' and old.transport='author-translation'
 and old.series_slug is null and old.payload->'target'->>'kind'='journal'
 and exists(select 1 from journal_purge_capabilities c where c.backend_pid=pg_backend_pid() and c.transaction_id=txid_current()
 and old.payload->'target'->>'id'=c.idea_id::text and journal_purge_allowed(c.idea_id)) then return old;end if;
 raise exception 'Archived context evidence is immutable';
end $$;
-- Narrow replacement on this relation only. Other evidence triggers unchanged.
drop trigger immutable_evidence on market_input_revisions;
create trigger immutable_evidence before update or delete on market_input_revisions for each row execute function journal_purge_archive_guard();
create function journal_purge_idea(target uuid,expected_version integer,confirmation text) returns jsonb language plpgsql security definer set search_path from current as $$
declare d position_dashboards%rowtype;revision bigint;
begin
 if not pg_try_advisory_xact_lock(27102026,1) then raise exception using errcode='55P03',message='Publication is busy. Nothing was deleted.';end if;
 select * into d from position_dashboards where id=target for update;
 if not found then return jsonb_build_object('deletedId',target,'alreadyDeleted',true,'publicationRequested',false);end if;
 if d.owner_key<>'local-owner' or d.content->>'kind'<>'journal-idea-v1' then raise exception using errcode='P0404',message='Journal idea not found.';end if;
 if expected_version is null or expected_version<>d.version then raise exception using errcode='P0409',message='Observation changed. Reload deletion preview.';end if;
 if confirmation is distinct from d.content->'idea'->>'title' then raise exception using errcode='P0400',message='Type the exact original title to confirm deletion.';end if;
 perform 1 from fx_tracker_cache where provider='OpenAI' and transport='author-translation'
 and payload->'target'->>'kind'='journal' and payload->'target'->>'id'=target::text order by key for update;
 if exists(select 1 from fx_tracker_cache where provider='OpenAI' and transport='author-translation' and payload->'target'->>'kind'='journal'
 and payload->'target'->>'id'=target::text and payload->>'status'='running') then raise exception using errcode='55P03',message='Translation is running. Nothing was deleted.';end if;
 if exists(select 1 from journal_image_links l join position_attachments a on a.id=l.attachment_id where a.dashboard_id=target and l.dashboard_id<>target) then raise exception 'Unexpected shared attachment dependency. Nothing was deleted.';end if;
 insert into journal_purge_capabilities values(pg_backend_pid(),txid_current(),target);
 delete from journal_image_links where dashboard_id=target;
 delete from journal_entry_contexts where dashboard_id=target;
 delete from position_context_snapshots where dashboard_id=target;
 delete from position_follow_ups where dashboard_id=target;
 delete from position_attachments where dashboard_id=target;
 delete from position_commands where dashboard_id=target;
 delete from position_revisions where dashboard_id=target;
 delete from journal_memberships where dashboard_id=target;
 delete from fx_tracker_cache where key like 'author-translation:task:%' and provider='OpenAI' and transport='author-translation' and payload->'target'->>'kind'='journal' and payload->'target'->>'id'=target::text;
 delete from market_input_revisions where cache_key like 'author-translation:task:%' and provider='OpenAI' and transport='author-translation' and series_slug is null and payload->'target'->>'kind'='journal' and payload->'target'->>'id'=target::text;
 delete from position_dashboards where id=target;
 delete from journal_purge_capabilities where backend_pid=pg_backend_pid() and transaction_id=txid_current() and idea_id=target;
 insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('public:request',clock_timestamp(),'Research','static-publication',jsonb_build_object('revision',1,'reason','journal-purge','deleteOnly',true,'at',clock_timestamp()))
 on conflict(key) do update set generated_at=clock_timestamp(),payload=jsonb_build_object('revision',(fx_tracker_cache.payload->>'revision')::bigint+1,'reason','journal-purge','deleteOnly',true,'at',clock_timestamp())
 returning (payload->>'revision')::bigint into revision;
 return jsonb_build_object('deletedId',target,'alreadyDeleted',false,'publicationRequested',true,'revision',revision);
end $$;
revoke all on function journal_purge_idea(uuid,integer,text) from public;
-- Freeze each function's path to pg_catalog + the migration's exact schema.
-- This also keeps isolated fixture migrations out of public/operational tables.
do $$ declare f text;s text:=current_schema();begin
 foreach f in array array['journal_purge_allowed(uuid)','journal_revision_guard()','journal_immutable_context()','journal_purge_archive_guard()','journal_purge_idea(uuid,integer,text)'] loop
 execute format('alter function %I.%s set search_path = pg_catalog, %I',s,f,s);
 end loop;
end $$;
commit;
