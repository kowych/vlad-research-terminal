-- Additive, frozen decisions/reviewed facts; publisher revisions remain intact.
create table if not exists news_editorial_reviews (
 id uuid primary key default gen_random_uuid(),
 article_id uuid not null references news_articles(id),
 fingerprint text not null unique,
 reviewer text not null,
 payload jsonb not null,
 checked_at timestamptz not null default clock_timestamp()
);
create table if not exists news_editorial_assessments (
 event_id uuid primary key references news_event_clusters(id),
 rule_version text not null,
 review_id uuid references news_editorial_reviews(id),
 payload jsonb not null,
 assessed_at timestamptz not null default clock_timestamp()
);
create or replace function preserve_news_editorial_evidence() returns trigger language plpgsql as $$
begin raise exception 'News editorial evidence is immutable'; end $$;
do $$ declare t text; begin
 foreach t in array array['news_editorial_reviews','news_editorial_assessments'] loop
  if not exists(select 1 from pg_trigger where tgrelid=t::regclass and tgname=t||'_immutable') then
   execute format('create trigger %I before update or delete on %I for each row execute function preserve_news_editorial_evidence()',t||'_immutable',t);
  end if;
 end loop;
end $$;
alter table news_classification_state add column if not exists review_id uuid references news_editorial_reviews(id);
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('us-bls-releases','Bureau of Labor Statistics',1,'official','https://www.bls.gov','Public domain factual releases with attribution; access failures remain visible.'),
 ('eurostat-releases','Eurostat',1,'official','https://ec.europa.eu/eurostat','Reviewed release facts and source links; no login bypass or general alert scraping.'),
 ('ism-releases','Institute for Supply Management',1,'official','https://www.ismworld.org','Reviewed numeric facts and original synthesis only; no full-text archive or login bypass.'),
 ('bank-of-japan-communications','Bank of Japan',1,'official','https://www.boj.or.jp','RSS metadata for personal research; reviewed facts with attribution, no PDF text archive.'),
 ('opec-releases','OPEC',1,'official','https://opec.org','Reviewed factual decisions/source links, no bypass or full-text archive.'),
 ('reviewed-market-report','Reviewed market reporting',2,'news','https://www.reuters.com','Manually checked facts/original synthesis with attribution; not an automated Reuters connector.')
 on conflict(slug) do nothing;
insert into news_feeds(source_id,name,feed_url,content_policy,country_scope,topics,language_code)
 select s.id,v.name,v.url,'metadata_only',v.scope,v.topics,'en' from sources s join(values
 ('us-bls-releases','BLS · Employment Situation','https://www.bls.gov/feed/empsit.rss',array['US'],array['employment']),
 ('us-bls-releases','BLS · Consumer Prices','https://www.bls.gov/feed/cpi.rss',array['US'],array['inflation']),
 ('bank-of-japan-communications','Bank of Japan · Publications','https://www.boj.or.jp/en/rss/whatsnew.xml',array['JP'],array['monetary-policy','activity'])
 ) v(slug,name,url,scope,topics) on v.slug=s.slug on conflict(feed_url) do nothing;
