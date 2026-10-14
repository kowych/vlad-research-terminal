-- Minimal retained occurrence/case model. Claims/roles are frozen together in
-- an occurrence revision; a general claim graph and merge/split UI are later work.
begin;
create table if not exists news_cases (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists news_case_revisions (
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null references news_cases(id),
 fingerprint text not null unique,
 reviewer text not null check(length(reviewer) between 1 and 100),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 known_at timestamptz not null default clock_timestamp()
);
create index if not exists news_case_revision_time on news_case_revisions(case_id,known_at desc,id desc);
create table if not exists news_occurrences (
 id uuid primary key default gen_random_uuid(),
 identity_key text not null unique check(length(identity_key) between 1 and 240),
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists news_occurrence_reviews (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references news_occurrences(id),
 fingerprint text not null unique,
 reviewer text not null check(length(reviewer) between 1 and 100),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 known_at timestamptz not null default clock_timestamp()
);
create index if not exists news_occurrence_review_time on news_occurrence_reviews(occurrence_id,known_at desc,id desc);
create table if not exists news_occurrence_revisions (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references news_occurrences(id),
 review_id uuid references news_occurrence_reviews(id),
 previous_revision_id uuid references news_occurrence_revisions(id),
 fingerprint text not null,
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 known_at timestamptz not null default clock_timestamp(),
 unique(occurrence_id,fingerprint)
);
create index if not exists news_occurrence_revision_time on news_occurrence_revisions(occurrence_id,known_at desc,id desc);
create table if not exists news_occurrence_legacy_links (
 occurrence_id uuid not null references news_occurrences(id),
 thread_id uuid primary key references news_event_threads(id),
 known_at timestamptz not null default clock_timestamp()
);
create index if not exists news_occurrence_legacy_occurrence on news_occurrence_legacy_links(occurrence_id);
create or replace function preserve_news_timeline() returns trigger language plpgsql as $$
begin raise exception 'News timeline evidence is immutable'; end $$;
do $$ declare t text; begin
 foreach t in array array['news_cases','news_case_revisions','news_occurrences','news_occurrence_reviews','news_occurrence_revisions','news_occurrence_legacy_links'] loop
  if not exists(select 1 from pg_trigger where tgrelid=t::regclass and tgname=t||'_immutable') then
   execute format('create trigger %I before update or delete on %I for each row execute function preserve_news_timeline()',t||'_immutable',t);
  end if;
 end loop;
end $$;
commit;
