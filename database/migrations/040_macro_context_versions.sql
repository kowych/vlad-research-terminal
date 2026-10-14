begin;
create table if not exists macro_context_versions (
 id uuid primary key default gen_random_uuid(),
 country_iso2 text not null check(country_iso2 ~ '^[A-Z]{2}$'),
 fingerprint text not null unique,
 rule_version text not null,
 as_of timestamptz not null,
 published_at timestamptz not null default clock_timestamp(),
 payload jsonb not null,
 check(as_of<=published_at)
);
create index if not exists macro_context_recent on macro_context_versions(country_iso2,published_at desc,id desc);
create or replace function prevent_macro_context_rewrite() returns trigger language plpgsql as $$ begin raise exception 'Macro context evidence is immutable';end $$;
do $$ begin if not exists(select 1 from pg_trigger where tgrelid='macro_context_versions'::regclass and tgname='immutable_macro_context') then create trigger immutable_macro_context before update or delete on macro_context_versions for each row execute function prevent_macro_context_rewrite();end if;end $$;
commit;
