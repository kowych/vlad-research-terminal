-- Additive journal only. No baseline, legacy import, data rewrite or acquisition.
begin;
create table journal_months (
 id uuid primary key default gen_random_uuid(),
 owner_key text not null default 'local-owner',
 instrument_slug text not null references market_instruments(slug),
 month date not null check(extract(day from month)=1 and month between date '2000-01-01' and date '2100-12-01'),
 is_public boolean not null default true,
 created_at timestamptz not null default clock_timestamp(),
 unique(owner_key,instrument_slug,month)
);
create table journal_memberships (
 month_id uuid not null references journal_months(id),
 dashboard_id uuid not null references position_dashboards(id),
 created_at timestamptz not null default clock_timestamp(),
 primary key(month_id,dashboard_id)
);
create index journal_membership_idea on journal_memberships(dashboard_id,month_id);
create table journal_image_links (
 dashboard_id uuid not null references position_dashboards(id),
 attachment_id uuid not null references position_attachments(id),
 target_kind text not null check(target_kind in ('idea','entry','followup')),
 target_id uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(dashboard_id,attachment_id,target_kind,target_id)
);
create index journal_image_lookup on journal_image_links(attachment_id,dashboard_id);
create table journal_entry_contexts (
 dashboard_id uuid not null references position_dashboards(id),
 entry_id uuid not null,
 context_id uuid references instrument_context_versions(id),
 payload jsonb not null,
 captured_at timestamptz not null default clock_timestamp(),
 primary key(dashboard_id,entry_id)
);
create function journal_immutable_context() returns trigger language plpgsql as $$
begin raise exception 'Journal entry context is immutable';end $$;
create trigger journal_entry_context_immutable before update or delete on journal_entry_contexts for each row execute function journal_immutable_context();
create function journal_link_guard() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from position_dashboards where id=new.dashboard_id and owner_key='local-owner' and content->>'kind'='journal-idea-v1') then raise exception 'Not a journal idea';end if;
 if tg_table_name='journal_memberships' then
  if not exists(select 1 from journal_months m join position_dashboards d on d.instrument_slug=m.instrument_slug and d.owner_key=m.owner_key where m.id=new.month_id and d.id=new.dashboard_id) then raise exception 'Journal instrument or owner mismatch';end if;
 elsif tg_table_name='journal_image_links' then
  if not exists(select 1 from position_attachments where id=new.attachment_id and dashboard_id=new.dashboard_id) then raise exception 'Image owner mismatch';end if;
 end if;
 return new;
end $$;
create trigger journal_membership_guard before insert or update on journal_memberships for each row execute function journal_link_guard();
create trigger journal_image_guard before insert or update on journal_image_links for each row execute function journal_link_guard();
-- Protect only new journal revisions. Legacy row behavior is unchanged.
create function journal_revision_guard() returns trigger language plpgsql as $$
begin
 if old.content->>'kind'='journal-idea-v1' then raise exception 'Journal revisions are immutable';end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger journal_revision_immutable before update or delete on position_revisions for each row execute function journal_revision_guard();
commit;
