-- Additive acquisition contract. Existing evidence and published contexts stay intact.
alter table news_articles alter column published_at drop not null;
alter table news_feeds add column if not exists country_scope text[] not null default '{}';
alter table news_feeds add column if not exists topics text[] not null default '{}';
alter table news_feeds add column if not exists language_code text;
alter table news_feeds add column if not exists ai_allowed boolean not null default false;
alter table news_feeds add column if not exists cadence_seconds integer not null default 900 check (cadence_seconds between 300 and 86400);
alter table news_feeds add column if not exists last_attempt_at timestamptz;
alter table news_feeds add column if not exists last_success_at timestamptz;
alter table news_feeds add column if not exists next_check_at timestamptz;
alter table news_feeds add column if not exists etag text;
alter table news_feeds add column if not exists last_modified text;
alter table news_feeds add column if not exists failure_count integer not null default 0;
alter table news_feeds add column if not exists last_http_status integer;
alter table news_feeds add column if not exists last_error text;
alter table ingestion_runs add column if not exists feed_id uuid references news_feeds(id);
alter table ingestion_runs add column if not exists records_skipped integer not null default 0;
create index if not exists ingestion_runs_feed_time_idx on ingestion_runs(feed_id, started_at desc);

create table if not exists news_item_revisions (
 id uuid primary key default gen_random_uuid(),
 article_id uuid not null references news_articles(id),
 feed_id uuid references news_feeds(id),
 external_id text,
 original_url text not null,
 headline text not null,
 summary text,
 language_code text,
 published_at timestamptz,
 date_quality text not null check(date_quality in ('publisher', 'unknown', 'legacy_unverified', 'index_time')),
 content_hash text not null,
 raw_payload jsonb not null,
 known_at timestamptz not null default clock_timestamp(),
 unique(article_id,content_hash)
);
create index if not exists news_item_revisions_article_time_idx on news_item_revisions(article_id,known_at desc);
alter table news_articles add column if not exists current_revision_id uuid references news_item_revisions(id);
create or replace function preserve_news_item_revision() returns trigger language plpgsql as $$
begin raise exception 'News item revisions are immutable'; end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='news_item_revisions'::regclass and tgname='news_item_revisions_immutable') then
  create trigger news_item_revisions_immutable before update or delete on news_item_revisions
   for each row execute function preserve_news_item_revision();
 end if;
end $$;

create table if not exists news_classification_state (
 article_id uuid primary key references news_articles(id),
 revision_id uuid references news_item_revisions(id),
 rule_version text not null,
 classified_at timestamptz not null default clock_timestamp()
);

insert into news_classification_state(article_id,revision_id,rule_version)
 select a.id,a.current_revision_id,'country-feed-v1' from news_articles a
 where exists(select 1 from news_event_articles ea where ea.article_id=a.id)
 on conflict(article_id) do nothing;

-- Scope describes monitored inputs, not complete geographic news coverage.
update news_feeds f set country_scope=case s.slug
 when 'federal-reserve-board' then array['US']
 when 'ecb-communications' then array['DE','FR','IT','ES']
 when 'bank-of-canada-communications' then array['CA']
 when 'reserve-bank-australia-communications' then array['AU']
 when 'iaea-news' then array['IR','RU','UA']
 when 'eu-council-communications' then array['DE','FR','IT','ES','RU','UA','IR']
 when 'us-eia-energy' then array['US','IR','RU']
 when 'bbc-news-local' then array['US','GB','RU','UA','IR','CN','JP','CA','AU']
 else f.country_scope end,
 topics=case when s.slug in ('federal-reserve-board','ecb-communications','bank-of-canada-communications','reserve-bank-australia-communications') then array['monetary-policy']
 when s.slug='iaea-news' then array['nuclear-safety'] when s.slug='eu-council-communications' then array['policy','sanctions']
 when s.slug='us-eia-energy' then array['energy'] else array['editorial-discovery'] end,
 language_code='en'
from sources s where s.id=f.source_id;

insert into news_feeds(source_id,name,feed_url,content_policy,country_scope,topics,language_code)
 select id,'Federal Reserve · Monetary Policy','https://www.federalreserve.gov/feeds/press_monetary.xml','metadata_only',array['US'],array['monetary-policy'],'en'
 from sources where slug='federal-reserve-board'
 on conflict(feed_url) do nothing;
-- Retain broad feed/history but stop acquiring enforcement and routine notices.
update news_feeds set active=false where feed_url='https://www.federalreserve.gov/feeds/press_all.xml';
