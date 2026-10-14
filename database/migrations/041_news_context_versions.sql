begin;
create table if not exists news_context_versions (
 id uuid primary key default gen_random_uuid(), fingerprint text not null unique,
 rule_version text not null, as_of timestamptz not null,
 published_at timestamptz not null default clock_timestamp(), payload jsonb not null,
 check(as_of<=published_at)
);
create index if not exists news_context_recent on news_context_versions(published_at desc,id desc);
create or replace function prevent_news_context_rewrite() returns trigger language plpgsql as $$ begin raise exception 'News context evidence is immutable';end $$;
do $$ begin if not exists(select 1 from pg_trigger where tgrelid='news_context_versions'::regclass and tgname='immutable_news_context') then create trigger immutable_news_context before update or delete on news_context_versions for each row execute function prevent_news_context_rewrite();end if;end $$;
commit;
