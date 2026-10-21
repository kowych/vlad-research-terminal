-- Muklanovich Research data platform: PostgreSQL 16+
-- Canonical database for country intelligence. Redis may be added later only as
-- a cache for API responses and generated summaries.

create extension if not exists pgcrypto;

create table countries (
  id uuid primary key default gen_random_uuid(),
  iso2 char(2) not null unique,
  iso3 char(3),
  name text not null,
  capital text,
  currency_code char(3),
  wikidata_id text unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tier smallint not null check (tier between 1 and 4),
  source_type text not null check (source_type in ('official', 'international', 'market', 'news', 'bootstrap')),
  base_url text not null,
  license_note text,
  active boolean not null default true
);

create table indicators (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('growth', 'inflation', 'labour', 'policy', 'external', 'fiscal', 'market')),
  unit text not null,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'quarterly', 'annual', 'event'))
);

create table source_series (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  indicator_id uuid not null references indicators(id),
  country_id uuid not null references countries(id),
  external_id text not null,
  display_name text,
  unit text,
  -- A source may publish a concept at a different cadence from the canonical
  -- indicator (for example, quarterly Australian CPI versus monthly US CPI).
  frequency text check (frequency in ('daily', 'weekly', 'monthly', 'quarterly', 'annual', 'event')),
  unique (source_id, country_id, external_id)
);

-- Each raw observation is immutable. A revision creates another row rather
-- than overwriting history, so research can be reproduced using vintage data.
create table observations (
  id uuid primary key default gen_random_uuid(),
  source_series_id uuid not null references source_series(id),
  period_start date not null,
  period_end date,
  value numeric,
  as_of_date date,
  published_at timestamptz,
  ingested_at timestamptz not null default now(),
  raw_payload jsonb,
  revision_no integer not null default 0 check (revision_no >= 0),
  unique (source_series_id, period_start, as_of_date, revision_no)
);
create index observations_series_period_idx on observations (source_series_id, period_start desc);

create table events (
  id uuid primary key default gen_random_uuid(),
  country_id uuid references countries(id),
  source_id uuid not null references sources(id),
  occurred_at timestamptz not null,
  headline text not null,
  original_url text not null,
  event_type text,
  market_relevance smallint check (market_relevance between 1 and 5),
  source_published_at timestamptz,
  raw_payload jsonb
);
create index events_country_time_idx on events (country_id, occurred_at desc);

-- News is stored as evidence, not as an untraceable feed. The immutable raw
-- document remains separate from its normalized article and its event cluster.
create table news_feeds (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  name text not null,
  feed_url text not null unique,
  content_policy text not null check (content_policy in ('metadata_only', 'licensed_text', 'public_domain')),
  active boolean not null default true,
  last_checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table raw_documents (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  feed_id uuid references news_feeds(id),
  external_id text,
  original_url text not null,
  canonical_url text not null,
  title_raw text,
  summary_raw text,
  language_code text,
  source_published_at timestamptz,
  retrieved_at timestamptz not null default now(),
  content_hash text not null,
  raw_payload jsonb not null,
  unique (source_id, external_id),
  unique (canonical_url)
);
create index raw_documents_source_time_idx on raw_documents (source_id, source_published_at desc);

create table news_articles (
  id uuid primary key default gen_random_uuid(),
  raw_document_id uuid not null unique references raw_documents(id),
  headline text not null,
  summary text,
  language_code text,
  published_at timestamptz not null,
  normalized_at timestamptz not null default now(),
  review_status text not null default 'unreviewed' check (review_status in ('unreviewed', 'approved', 'rejected'))
);
create index news_articles_published_idx on news_articles (published_at desc);

create table news_event_clusters (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_type text not null,
  occurred_at timestamptz,
  materiality smallint not null check (materiality between 1 and 5),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index news_event_clusters_time_idx on news_event_clusters (occurred_at desc);

-- Research-facing canonical threads group probable duplicates while keeping
-- every source event and article separately auditable.
create table news_event_threads (
  id uuid primary key default gen_random_uuid(),
  thread_key text not null unique,
  title text not null,
  event_type text not null,
  occurred_at timestamptz not null,
  last_occurred_at timestamptz not null,
  materiality smallint not null check (materiality between 1 and 5),
  method text not null check (method in ('automatic-v1', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index news_event_threads_time_idx on news_event_threads (last_occurred_at desc);

create table news_event_thread_clusters (
  thread_id uuid not null references news_event_threads(id) on delete cascade,
  cluster_id uuid not null unique references news_event_clusters(id) on delete cascade,
  primary key (thread_id, cluster_id)
);
create index news_event_thread_clusters_thread_idx on news_event_thread_clusters (thread_id);

create table news_event_articles (
  event_id uuid not null references news_event_clusters(id) on delete cascade,
  article_id uuid not null references news_articles(id) on delete cascade,
  primary key (event_id, article_id)
);

create table news_event_countries (
  event_id uuid not null references news_event_clusters(id) on delete cascade,
  country_id uuid not null references countries(id),
  relevance smallint not null check (relevance between 1 and 5),
  impact_scope text not null default 'direct' check (impact_scope in ('direct', 'regional', 'spillover')),
  confidence text not null default 'medium' check (confidence in ('low', 'medium', 'high')),
  transmission_note text,
  primary key (event_id, country_id)
);
create index news_event_countries_country_scope_idx on news_event_countries (country_id, impact_scope);

create table news_event_indicators (
  event_id uuid not null references news_event_clusters(id) on delete cascade,
  indicator_id uuid not null references indicators(id),
  direction text check (direction in ('up', 'down', 'ambiguous')),
  primary key (event_id, indicator_id)
);

-- An event may involve people, institutions, conflicts or technologies that
-- matter beyond the country in which the source was published.
create table news_entities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  entity_type text not null check (entity_type in ('person', 'government', 'institution', 'conflict', 'company', 'technology', 'commodity_group')),
  country_id uuid references countries(id),
  created_at timestamptz not null default now()
);

create table news_event_entities (
  event_id uuid not null references news_event_clusters(id) on delete cascade,
  entity_id uuid not null references news_entities(id),
  role text not null check (role in ('actor', 'subject', 'policy_maker', 'counterparty', 'affected_party')),
  primary key (event_id, entity_id, role)
);

-- Instruments are a small canonical market vocabulary. Provider-specific
-- tickers can be mapped here later without changing the event model.
create table market_instruments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  asset_class text not null check (asset_class in ('commodity', 'fx', 'rates', 'equity', 'credit', 'crypto')),
  quote_unit text,
  active boolean not null default true
);

create table news_event_market_impacts (
  event_id uuid not null references news_event_clusters(id) on delete cascade,
  instrument_id uuid not null references market_instruments(id),
  impact_scope text not null check (impact_scope in ('direct', 'spillover')),
  expected_direction text not null check (expected_direction in ('up', 'down', 'ambiguous')),
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  transmission_note text not null,
  primary key (event_id, instrument_id)
);

-- Scores stay decomposed so an editor and a future model can explain why an
-- event appeared in a market-moving feed rather than treating it as a black box.
create table news_event_scores (
  event_id uuid primary key references news_event_clusters(id) on delete cascade,
  source_quality smallint not null check (source_quality between 1 and 5),
  event_significance smallint not null check (event_significance between 1 and 5),
  systemic_reach smallint not null check (systemic_reach between 1 and 5),
  freshness smallint not null check (freshness between 1 and 5),
  observed_reaction smallint check (observed_reaction between 1 and 5),
  total_score numeric(4,2) not null check (total_score between 1 and 5),
  market_moving boolean not null default false,
  market_moving_reason text,
  research_relevant boolean not null default false,
  research_relevance_reason text,
  rationale text not null,
  calculated_at timestamptz not null default now()
);
create index news_event_scores_market_moving_idx on news_event_scores (market_moving) where market_moving;
create index news_event_scores_research_relevant_idx on news_event_scores (research_relevant) where research_relevant;

-- Immutable measured reaction, distinct from a hypothesis about direction.
create table news_event_market_reactions (
  event_id uuid not null references news_event_clusters(id) on delete cascade,
  instrument_id uuid not null references market_instruments(id),
  reaction_window text not null check (reaction_window in ('5m', '1h', '1d')),
  move_bps numeric,
  z_score numeric,
  measured_at timestamptz not null,
  source_url text,
  primary key (event_id, instrument_id, reaction_window)
);

-- Forward-looking scheduled releases. These are not news articles: they retain
-- consensus and actual values separately so a future model can reason before
-- and after the release without hindsight contamination.
create table economic_calendar_events (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  country_id uuid references countries(id),
  external_id text not null,
  title text not null,
  category text,
  scheduled_at timestamptz not null,
  timing_precision text not null default 'exact' check (timing_precision in ('exact', 'estimated', 'date_only')),
  reference_period text,
  importance smallint not null check (importance between 1 and 5),
  currency_code text,
  forecast_text text,
  previous_text text,
  actual_text text,
  forecast_value numeric,
  previous_value numeric,
  actual_value numeric,
  source_name text,
  source_url text,
  original_url text,
  status text not null default 'scheduled' check (status in ('scheduled', 'released', 'revised', 'cancelled')),
  last_updated_at timestamptz,
  raw_payload jsonb not null,
  ingested_at timestamptz not null default now(),
  unique (source_id, external_id)
);
create index economic_calendar_events_upcoming_idx on economic_calendar_events (scheduled_at asc) where status = 'scheduled';
create index economic_calendar_events_country_time_idx on economic_calendar_events (country_id, scheduled_at asc);

create table country_profiles (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references countries(id),
  version integer not null,
  body jsonb not null,
  source_ids uuid[] not null default '{}',
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (country_id, version)
);

create table ai_summaries (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references countries(id),
  regime text not null,
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  summary jsonb not null,
  evidence jsonb not null,
  model_name text not null,
  prompt_version text not null,
  generated_at timestamptz not null default now(),
  valid_until timestamptz not null,
  human_reviewed_at timestamptz
);
create index ai_summaries_country_current_idx on ai_summaries (country_id, generated_at desc);

create table scenarios (
  id uuid primary key default gen_random_uuid(),
  summary_id uuid not null references ai_summaries(id) on delete cascade,
  scenario_type text not null check (scenario_type in ('base', 'upside', 'downside')),
  hypothesis text not null,
  catalysts jsonb not null,
  market_implications jsonb not null,
  invalidation text not null,
  unique (summary_id, scenario_type)
);

create table ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  status text not null check (status in ('started', 'completed', 'failed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  records_read integer not null default 0,
  records_written integer not null default 0,
  error_message text
);

-- FX Tracker durable cache and refresh queue (migration 029).
create table if not exists fx_tracker_cache (
  key text primary key,
  generated_at timestamptz not null,
  provider text not null,
  transport text not null,
  payload jsonb not null,
  imported_at timestamptz not null default now()
);
create table if not exists fx_tracker_refresh_jobs (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true check (singleton),
  status text not null check (status in ('queued', 'running', 'succeeded', 'partial', 'failed')),
  completed integer not null default 0,
  total integer not null default 17,
  phase text not null default 'queued',
  failed_instruments jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index if not exists fx_tracker_one_active_refresh
  on fx_tracker_refresh_jobs (singleton) where status in ('queued', 'running');

-- Shared market identity (migration 030); deploy definitions via ingestion/market_catalog.py.
-- Keep existing UUIDs and news/reaction foreign keys. Stable public identity is slug.
alter table market_instruments add column if not exists base_currency text;
alter table market_instruments add column if not exists quote_currency text;
create table if not exists market_instrument_aliases (
 namespace text not null,
 alias text not null,
 instrument_id uuid not null references market_instruments(id),
 primary key(namespace, alias)
);
create table if not exists market_instrument_exposures (
 instrument_id uuid not null references market_instruments(id),
 kind text not null check(kind in ('currency','country','policy-area','channel')),
 target text not null,
 role text not null,
 channel text not null,
 primary key(instrument_id, kind, target, role, channel)
);
create table if not exists market_price_series (
 slug text primary key,
 instrument_id uuid not null references market_instruments(id),
 provider_slug text not null,
 provider_symbol text,
 timeframe text not null,
 session_id text not null,
 unit text not null,
 series_kind text not null check(series_kind in ('provider-ohlc','futures-proxy','cash-index','derived')),
 selection_policy text not null,
 freshness_policy text not null,
 formula_version text,
 definition jsonb not null,
 catalog_version text not null,
 check((series_kind = 'derived') = (formula_version is not null))
);
create table if not exists market_price_series_dependencies (
 series_slug text not null references market_price_series(slug),
 dependency_slug text not null references market_price_series(slug),
 primary key(series_slug, dependency_slug),
 check(series_slug <> dependency_slug)
);
begin;
-- Provider snapshots and event revisions are append-only application records.
-- Existing economic_calendar_events/Tracker caches remain unchanged.
create table if not exists calendar_source_snapshots (
 id uuid primary key default gen_random_uuid(),
 source_slug text not null check(source_slug = 'forex-factory'),
 source_url text not null,
 acquired_at timestamptz not null,
 available_at timestamptz not null default now(),
 payload_hash text not null,
 raw_payload jsonb not null,
 event_count integer not null check(event_count > 0),
 unique(source_slug, acquired_at, payload_hash)
);
create table if not exists calendar_occurrences (
 id uuid primary key,
 source_slug text not null check(source_slug = 'forex-factory'),
 source_key text not null,
 identity_version text not null check(identity_version = 'ff-local-day-v1'),
 identity_quality text not null default 'provisional' check(identity_quality in ('provisional','ambiguous-source')),
 created_at timestamptz not null default now(),
 unique(source_slug, source_key)
);
alter table calendar_occurrences add column if not exists identity_quality text not null default 'provisional'
 check(identity_quality in ('provisional','ambiguous-source'));
create table if not exists calendar_event_revisions (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references calendar_occurrences(id),
 snapshot_id uuid not null references calendar_source_snapshots(id),
 observed_at timestamptz not null,
 available_at timestamptz not null default now(),
 content_hash text not null,
 title text not null,
 currency_code text not null,
 impact text not null check(impact in ('High','Medium','Low','Holiday')),
 provider_timestamp timestamptz not null,
 provider_local_date date not null,
 timing_precision text not null check(timing_precision = 'unverified'),
 forecast_text text,
 previous_text text,
 actual_text text check(actual_text is null),
 release_status text not null check(release_status = 'unknown'),
 raw_payload jsonb not null,
 unique(occurrence_id,snapshot_id)
);
create index if not exists calendar_revisions_latest_idx
 on calendar_event_revisions(occurrence_id,observed_at desc,available_at desc,id desc);
create index if not exists calendar_snapshots_latest_idx
 on calendar_source_snapshots(source_slug,acquired_at desc);
commit;

begin;
create table if not exists calendar_refresh_state (
 source_slug text primary key check(source_slug='forex-factory'),
 job_id uuid,
 status text not null default 'idle' check(status in ('idle','queued','running','succeeded','failed')),
 attempted_at timestamptz,
 updated_at timestamptz not null default now(),
 last_successful_check_at timestamptz,
 next_allowed_at timestamptz not null default now(),
 failure_count integer not null default 0,
 error_code text
);
insert into calendar_refresh_state(source_slug) values('forex-factory') on conflict do nothing;
alter table calendar_source_snapshots add column if not exists provider_week_start date;
alter table calendar_source_snapshots add column if not exists membership_complete boolean not null default false;
create table if not exists calendar_snapshot_members (
 snapshot_id uuid not null references calendar_source_snapshots(id),
 occurrence_id uuid not null references calendar_occurrences(id),
 primary key(snapshot_id,occurrence_id)
);
commit;

begin;
alter table calendar_refresh_state add column if not exists results_checked_at timestamptz;
alter table calendar_refresh_state add column if not exists results_successful_check_at timestamptz;
alter table calendar_refresh_state add column if not exists results_error_code text;
alter table calendar_refresh_state add column if not exists results_failure_count integer not null default 0;
create table if not exists calendar_result_source_snapshots (
 id uuid primary key default gen_random_uuid(),
 source_url text not null,
 acquired_at timestamptz not null,
 available_at timestamptz not null default now(),
 payload_hash text not null,
 raw_payload jsonb not null,
 unique(source_url,acquired_at,payload_hash)
);
create table if not exists calendar_result_event_links (
 occurrence_id uuid primary key references calendar_occurrences(id),
 provider_event_id text not null unique,
 created_at timestamptz not null default now()
);
create table if not exists calendar_event_results (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references calendar_occurrences(id),
 matched_revision_id uuid not null references calendar_event_revisions(id),
 forecast_revision_id uuid references calendar_event_revisions(id),
 snapshot_id uuid not null references calendar_result_source_snapshots(id),
 provider_event_id text not null,
 observed_at timestamptz not null,
 available_at timestamptz not null default now(),
 content_hash text not null,
 actual_text text not null,
 actual_numeric numeric not null,
 unit text not null check(unit in ('percent','thousands','millions','index')),
 measure text not null,
 reference_period text check(reference_period is null),
 reported_forecast_text text,
 reported_previous_text text,
 revised_previous_text text,
 raw_payload jsonb not null,
 unique(occurrence_id,snapshot_id)
);
create index if not exists calendar_results_latest_idx on calendar_event_results(occurrence_id,observed_at desc,available_at desc,id desc);
commit;

begin;
create table if not exists calendar_release_period_evidence (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references calendar_occurrences(id),
 matched_revision_id uuid not null references calendar_event_revisions(id),
 period_label text not null check(length(period_label) between 1 and 100),
 period_start date not null,
 period_end date not null check(period_end>=period_start),
 source_url text not null check(source_url like 'https://%'),
 evidence_note text not null check(length(evidence_note) between 1 and 1000),
 observed_at timestamptz not null,
 available_at timestamptz not null default now(),
 check(observed_at<=available_at)
);
create index if not exists calendar_release_period_latest_idx on calendar_release_period_evidence(occurrence_id,observed_at desc,available_at desc,id desc);
commit;

begin;
create table if not exists position_dashboards (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique,
 instrument_slug text not null references market_instruments(slug),
 owner_key text not null default 'local-owner',
 version integer not null default 1 check(version>0),
 content jsonb not null,
 status text not null check(status in ('waiting','active','completed')),
 create_key uuid unique,
 create_hash text,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp()
);
create table if not exists position_revisions (
 dashboard_id uuid not null references position_dashboards(id),
 version integer not null,
 content jsonb not null,
 status text not null,
 action text not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(dashboard_id,version)
);
create table if not exists position_context_snapshots (
 id uuid primary key default gen_random_uuid(),
 dashboard_id uuid not null references position_dashboards(id),
 payload jsonb not null,
 captured_at timestamptz not null default clock_timestamp()
);
create table if not exists position_follow_ups (
 id uuid primary key default gen_random_uuid(),
 dashboard_id uuid not null references position_dashboards(id),
 title text not null,
 note text not null,
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists position_commands (
 dashboard_id uuid not null references position_dashboards(id),
 request_key uuid not null,
 input_hash text not null,
 applied_version integer not null,
 primary key(dashboard_id,request_key)
);
create table if not exists position_attachments (
 id uuid primary key default gen_random_uuid(),
 dashboard_id uuid not null references position_dashboards(id),
 filename text not null,
 mime_type text not null,
 sha256 text not null,
 bytes bytea not null check(octet_length(bytes)<=8388608),
 created_at timestamptz not null default clock_timestamp(),
 unique(dashboard_id,sha256,filename)
);
create index if not exists position_status_updated_idx on position_dashboards(owner_key,status,updated_at desc,id);
insert into position_dashboards(slug,instrument_slug,status,content)
 select 'gold-17-sep-2026','xau-usd','active','{"title":"Gold · 17 Sep 2026","thesis":"THESIS TO BE ADDED.","description":"DESCRIPTION TO BE ADDED.","invalidation":"INVALIDATION TO BE DEFINED.","risk":"TBC","horizon":"TBC","direction":"TBC","notes":"","legacyCanvas":{"src":"/trades/gold-2026-09-17/canvas.svg","width":7051,"height":4988,"label":"Gold trade canvas"}}'::jsonb
 where exists(select 1 from market_instruments where slug='xau-usd') on conflict(slug) do nothing;
insert into position_revisions(dashboard_id,version,content,status,action)
 select id,version,content,status,'legacy-import' from position_dashboards where slug='gold-17-sep-2026' on conflict do nothing;
commit;

-- Single-owner authentication; no public account registration.
create table if not exists owner_sessions (
 token_hash text primary key, credential_hash text not null,
 expires_at timestamptz not null, revoked_at timestamptz,
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists owner_login_attempts (
 id bigserial primary key, attempted_at timestamptz not null default clock_timestamp()
);
create index if not exists owner_login_attempts_time on owner_login_attempts(attempted_at);

begin;
-- All existing publishers enter one archive in the same transaction as cache.
-- Bootstrap availability is NOW, never an old provider/bar/publication date.
create table if not exists market_input_revisions (
 id uuid primary key default gen_random_uuid(), cache_key text not null,
 fingerprint text not null, generated_at timestamptz not null,
 source_imported_at timestamptz not null, available_at timestamptz not null default clock_timestamp(),
 provider text not null, transport text not null, payload jsonb not null,
 series_slug text references market_price_series(slug), identity_valid boolean not null default true,
 series_definition jsonb, unique(cache_key,fingerprint)
);
create index if not exists market_input_known on market_input_revisions(cache_key,available_at desc,generated_at desc,id);
create table if not exists market_bar_revisions (
 input_revision_id uuid not null references market_input_revisions(id),
 series_slug text not null references market_price_series(slug), session_date date not null,
 open double precision not null, high double precision not null, low double precision not null, close double precision not null,
 primary key(input_revision_id,session_date),
 check(high>=greatest(open,low,close) and low<=least(open,high,close))
);
create index if not exists market_bar_series_date on market_bar_revisions(series_slug,session_date desc);
create table if not exists instrument_context_versions (
 id uuid primary key default gen_random_uuid(), fingerprint text not null unique,
 horizon text not null, rule_version text not null, as_of timestamptz not null,
 published_at timestamptz not null default clock_timestamp(), manifest jsonb not null, payload jsonb not null
);
create index if not exists instrument_context_recent on instrument_context_versions(published_at desc,id desc);
-- Parse defensively; malformed source data is retained as evidence but never OHLC.
create or replace function archive_market_input(k text,g timestamptz,i timestamptz,p text,t text,v jsonb) returns void language plpgsql as $$
declare revision uuid; definition jsonb; series text; valid boolean:=true; bar jsonb; d date; o float8; h float8; l float8; c float8;
begin
 if k like 'market:%' then
  select s.slug,s.definition into series,definition from market_price_series s join market_instrument_aliases a on a.instrument_id=s.instrument_id
   where a.namespace='terminal' and a.alias=upper(substr(k,8)) and s.selection_policy='tracker-legacy-v1' and s.series_kind<>'derived' limit 1;
  valid:=series is not null and (v->>'seriesId' is null or v->>'seriesId'=series) and (v->>'instrumentId' is null or v->>'instrumentId'=definition->>'instrumentId')
   and exists(select 1 from market_price_series s join market_instrument_aliases a on a.instrument_id=s.instrument_id where s.slug=series and a.namespace='terminal' and a.alias=upper(substr(k,8)))
   and (t<>'manual-refresh' or p=definition->>'providerLabel');
 end if;
 insert into market_input_revisions(cache_key,fingerprint,generated_at,source_imported_at,provider,transport,payload,series_slug,identity_valid,series_definition)
 values(k,md5(jsonb_build_array(extract(epoch from g),p,t,v)::text),g,i,p,t,v,series,valid,definition) on conflict do nothing returning id into revision;
 if revision is null or not valid or series is null then return;end if;
 if jsonb_typeof(v->'bars')<>'array' then return;end if;
 for bar in select value from jsonb_array_elements(v->'bars') loop
  begin
   if not (coalesce(bar->>'datetime','') ~ '^\d{4}-\d{2}-\d{2}') then continue;end if;
   d:=substr(bar->>'datetime',1,10)::date;
   o:=(bar->>'open')::float8;h:=(bar->>'high')::float8;l:=(bar->>'low')::float8;c:=(bar->>'close')::float8;
   if o is null or h is null or l is null or c is null or o in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or h in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or l in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or c in ('NaN'::float8,'Infinity'::float8,'-Infinity'::float8) or h<greatest(o,c,l) or l>least(o,c,h) then continue;end if;
   insert into market_bar_revisions values(revision,series,d,o,h,l,c) on conflict do nothing;
  exception when invalid_text_representation or datetime_field_overflow or numeric_value_out_of_range then continue;
  end;
 end loop;
end $$;
create or replace function archive_tracker_cache_row() returns trigger language plpgsql as $$
begin perform archive_market_input(new.key,new.generated_at,new.imported_at,new.provider,new.transport,new.payload);return new;end $$;
do $$ begin if not exists(select 1 from pg_trigger where tgrelid='fx_tracker_cache'::regclass and tgname='tracker_input_archive') then
 create trigger tracker_input_archive after insert or update on fx_tracker_cache for each row execute function archive_tracker_cache_row();end if;end $$;
select archive_market_input(key,generated_at,imported_at,provider,transport,payload) from fx_tracker_cache;
-- Historical rows are append-only even when an application bug attempts an update.
create or replace function prevent_context_rewrite() returns trigger language plpgsql as $$ begin raise exception 'Archived context evidence is immutable';end $$;
do $$ declare tbl text;begin foreach tbl in array array['market_input_revisions','market_bar_revisions','instrument_context_versions'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_evidence') then execute format('create trigger immutable_evidence before update or delete on %I for each row execute function prevent_context_rewrite()',tbl);end if;end loop;end $$;
commit;

begin;
-- A user-entered instrument does not create a canonical instrument/price series.
alter table position_dashboards add column if not exists instrument_label text;
update position_dashboards set instrument_label=upper(replace(instrument_slug,'-','/')) where instrument_label is null;
alter table position_dashboards alter column instrument_label set not null;
alter table position_dashboards alter column instrument_slug drop not null;
do $$ begin if not exists(select 1 from pg_constraint where conrelid='position_dashboards'::regclass and conname='position_instrument_label_valid') then
 alter table position_dashboards add constraint position_instrument_label_valid check(length(trim(instrument_label)) between 1 and 80);end if;end $$;
commit;

-- Automatic bounded CPI reporting-period evidence (039)
begin;
create table if not exists calendar_period_source_snapshots (
 id uuid primary key default gen_random_uuid(),
 source_url text not null check(source_url='https://www.bls.gov/news.release/cpi.nr0.htm'),
 payload_hash text not null,
 raw_payload text not null check(octet_length(raw_payload)<=2000000),
 rule_version text not null,
 published_at timestamptz not null,
 period_start date not null,
 period_end date not null check(period_end>=period_start),
 acquired_at timestamptz not null,
 available_at timestamptz not null default clock_timestamp(),
 check(published_at<=acquired_at and acquired_at<=available_at),
 unique(source_url,payload_hash,rule_version)
);
alter table calendar_release_period_evidence add column if not exists source_snapshot_id uuid references calendar_period_source_snapshots(id);
alter table calendar_release_period_evidence add column if not exists rule_version text;
create unique index if not exists calendar_automatic_period_unique on calendar_release_period_evidence(matched_revision_id,source_snapshot_id) where source_snapshot_id is not null;
create table if not exists calendar_period_refresh_state (
 source_slug text primary key check(source_slug='bls-cpi-period'),
 attempted_at timestamptz,
 last_successful_check_at timestamptz,
 next_allowed_at timestamptz not null default now(),
 failure_count integer not null default 0,
 error_code text
);
insert into calendar_period_refresh_state(source_slug) values('bls-cpi-period') on conflict do nothing;
create or replace function prevent_period_rewrite() returns trigger language plpgsql as $$ begin raise exception 'Reporting-period evidence is immutable';end $$;
do $$ declare tbl text;begin foreach tbl in array array['calendar_period_source_snapshots','calendar_release_period_evidence'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_period_evidence') then execute format('create trigger immutable_period_evidence before update or delete on %I for each row execute function prevent_period_rewrite()',tbl);end if;end loop;end $$;
commit;

-- Reproducible descriptive macro assessments (040)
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

-- Shared retained news evidence, migration041.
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


-- News acquisition reliability (migration042).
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

-- Primary case source registry (migration 045).
-- Narrow UK sanctions discovery; Treasury remains reviewed factual evidence.
-- No OFAC RSS: publisher retired it on 31 January 2025.
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('uk-government-sanctions','UK Government · Sanctions',1,'official','https://www.gov.uk','Open Government Licence v3.0; attributed feed metadata and reviewed facts, no image/body archive.'),
 ('us-treasury-reviewed','U.S. Treasury · Reviewed releases',1,'official','https://home.treasury.gov','Operator-reviewed public release facts and citations; no automatic OFAC/Treasury success claim or third-party text archive.')
 on conflict(slug) do nothing;
insert into news_feeds(source_id,name,feed_url,content_policy,country_scope,topics,language_code)
 select id,'UK Government · Sanctions news','https://www.gov.uk/search/news-and-communications.atom?topic%5B%5D=4b3a5f4d-b2c8-43f2-879f-2e74fa1a781c','metadata_only',array['GB','RU','UA','IR'],array['sanctions'],'en'
 from sources where slug='uk-government-sanctions' on conflict(feed_url) do nothing;

create table if not exists macro_dataset_refresh_state (
  dataset_key text primary key,
  attempted_at timestamptz,
  checked_at timestamptz,
  next_check_at timestamptz not null default now(),
  failures integer not null default 0,
  error_code text,
  status text not null default 'pending' check (status in ('pending','updated','unchanged','failed'))
);
create table if not exists macro_series_refresh_state (
  source_series_id uuid primary key references source_series(id),
  dataset_key text not null references macro_dataset_refresh_state(dataset_key),
  attempted_at timestamptz,
  checked_at timestamptz,
  next_check_at timestamptz,
  source_updated_at date,
  status text not null check (status in ('updated','unchanged','failed')),
  error_code text
);
create table if not exists macro_refresh_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  country_scope text,
  status text not null default 'started' check (status in ('started','completed','partial','failed','interrupted')),
  result jsonb
);


-- News refresh button (047)
-- Durable local UI job. Source cooldowns remain in news_feeds.
create table if not exists news_refresh_state (
 singleton boolean primary key default true check (singleton),
 job_id uuid,
 status text not null default 'idle' check(status in ('idle','queued','running','completed','partial','failed')),
 attempted_at timestamptz,
 updated_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 next_allowed_at timestamptz not null default 'epoch',
 error_code text,
 result jsonb not null default '{}'
);
insert into news_refresh_state(singleton) values(true) on conflict do nothing;

-- Reviewed factual synthesis only; no automated wire collection or subscription.
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('reuters-reviewed-energy','Reuters · Reviewed energy',2,'news','https://www.reuters.com','Manually checked facts and original synthesis linked to a licensed Reuters publication; no article body archive or automated wire service.'),
 ('ukraine-presidency','President of Ukraine',1,'official','https://www.president.gov.ua','Attributed official statements and original factual synthesis; wartime claims are not independent confirmation.')
on conflict(slug) do nothing;

begin;
-- H4/D1 POI revisions share canonical series and the existing immutable source archive.
create table if not exists market_interval_bar_revisions (
 id uuid primary key default gen_random_uuid(),
 input_revision_id uuid not null references market_input_revisions(id),
 series_slug text not null references market_price_series(slug),
 bar_start timestamptz not null, bar_end timestamptz not null,
 open double precision not null, high double precision not null,
 low double precision not null, close double precision not null,
 value_hash text not null,
 check(bar_end>bar_start),
 check(open>0 and low>0 and high>=greatest(open,low,close) and low<=least(open,high,close)),
 check(high<'Infinity'::float8 and low>'-Infinity'::float8),
 unique(input_revision_id,series_slug,bar_start)
);
create index if not exists market_interval_known on market_interval_bar_revisions(series_slug,bar_start desc,input_revision_id);
create or replace function archive_poi_cache_row() returns trigger language plpgsql as $$
declare revision uuid; series text; definition jsonb; b jsonb; t timestamptz; e timestamptz; o float8; h float8; l float8; c float8; digest text; prior text;
begin
 if new.key not like 'poi:%' then return new;end if;
 select s.slug,s.definition into series,definition from market_price_series s join market_instruments i on i.id=s.instrument_id
 where s.slug=new.payload->>'seriesId' and s.selection_policy='price-location-v1'
 and i.slug=new.payload->>'instrumentId' and new.key in ('poi:'||i.slug||':'||s.timeframe,'poi:'||i.slug||':'||s.timeframe||':history')
 and s.provider_symbol=new.payload->>'symbol' and s.timeframe=new.payload->>'timeframe'
 and new.payload->>'timezone'='UTC' and s.session_id=new.payload->>'sessionId'
 and new.provider=s.definition->>'providerLabel';
 if series is null or jsonb_typeof(new.payload->'bars')<>'array' then raise exception 'Invalid POI identity';end if;
 perform archive_market_input(new.key,new.generated_at,new.imported_at,new.provider,new.transport,new.payload);
 select id into revision from market_input_revisions where cache_key=new.key and fingerprint=md5(jsonb_build_array(extract(epoch from new.generated_at),new.provider,new.transport,new.payload)::text);
 for b in select value from jsonb_array_elements(new.payload->'bars') loop
  t:=(b->>'start')::timestamptz;e:=(b->>'end')::timestamptz;
  o:=(b->>'open')::float8;h:=(b->>'high')::float8;l:=(b->>'low')::float8;c:=(b->>'close')::float8;
  if t is null or e is null or o is null or h is null or l is null or c is null or t>new.generated_at or e-t<>(case definition->>'timeframe' when 'H4' then interval '4 hours' else interval '1 day' end) then raise exception 'Invalid POI bar interval';end if;
  digest:=md5(jsonb_build_array(e,o,h,l,c)::text);
  select v.value_hash into prior from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id
   where v.series_slug=series and v.bar_start=t order by r.generated_at desc,r.available_at desc,r.id desc limit 1;
  if prior is distinct from digest then
   insert into market_interval_bar_revisions(input_revision_id,series_slug,bar_start,bar_end,open,high,low,close,value_hash)
   values(revision,series,t,e,o,h,l,c,digest) on conflict do nothing;
  end if;
 end loop;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='fx_tracker_cache'::regclass and tgname='poi_input_archive') then
 create trigger poi_input_archive after insert or update on fx_tracker_cache for each row execute function archive_poi_cache_row();end if;
 if not exists(select 1 from pg_trigger where tgrelid='market_interval_bar_revisions'::regclass and tgname='immutable_evidence') then
 create trigger immutable_evidence before update or delete on market_interval_bar_revisions for each row execute function prevent_context_rewrite();end if;
end $$;
commit;

begin;
-- Add identities and links; retain every existing series/observation UUID.
create table if not exists currencies (
 code text primary key check(code ~ '^[A-Z]{3}$')
);
insert into currencies(code) values('USD'),('EUR') on conflict do nothing;
insert into currencies(code) select distinct currency_code from countries where currency_code is not null on conflict do nothing;

create table if not exists economies (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check(slug ~ '^[a-z][a-z0-9-]+$'),
 name text not null,
 kind text not null check(kind in ('country','currency-union')),
 country_id uuid unique references countries(id),
 currency_code text references currencies(code),
 created_at timestamptz not null default clock_timestamp(),
 check((kind='country')=(country_id is not null))
);
create or replace function register_country_economy() returns trigger language plpgsql as $$
begin
 if new.currency_code is not null then insert into currencies(code) values(new.currency_code) on conflict do nothing; end if;
 insert into economies(slug,name,kind,country_id,currency_code)
 values(lower(new.iso2),new.name,'country',new.id,new.currency_code) on conflict(country_id) do nothing;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='countries'::regclass and tgname='country_economy_identity') then
 create trigger country_economy_identity after insert on countries for each row execute function register_country_economy();
 end if;
end $$;
insert into economies(slug,name,kind,country_id,currency_code)
select lower(iso2),name,'country',id,currency_code from countries on conflict(country_id) do nothing;
insert into economies(slug,name,kind,currency_code) values('euro-area','Euro area','currency-union','EUR') on conflict(slug) do nothing;

-- Identity-only countries: no new desks, data collectors or LIVE coverage.
insert into countries(iso2,iso3,name,currency_code,active) values
 ('AT','AUT','Austria','EUR',false),('BE','BEL','Belgium','EUR',false),('BG','BGR','Bulgaria','EUR',false),
 ('CY','CYP','Cyprus','EUR',false),('EE','EST','Estonia','EUR',false),('FI','FIN','Finland','EUR',false),
 ('GR','GRC','Greece','EUR',false),('HR','HRV','Croatia','EUR',false),('IE','IRL','Ireland','EUR',false),
 ('LT','LTU','Lithuania','EUR',false),('LU','LUX','Luxembourg','EUR',false),('LV','LVA','Latvia','EUR',false),
 ('MT','MLT','Malta','EUR',false),('NL','NLD','Netherlands','EUR',false),('PT','PRT','Portugal','EUR',false),
 ('SI','SVN','Slovenia','EUR',false),('SK','SVK','Slovakia','EUR',false)
on conflict(iso2) do nothing;

create table if not exists economy_country_memberships (
 economy_id uuid not null references economies(id),country_id uuid not null references countries(id),
 valid_from date not null,valid_to date,source_url text not null,
 known_at timestamptz not null default clock_timestamp(),
 primary key(economy_id,country_id,valid_from),check(valid_to is null or valid_to>valid_from)
);
-- ECB membership dates, distinct from retrospective fixed-composition EA21 statistics.
insert into economy_country_memberships(economy_id,country_id,valid_from,source_url)
select e.id,c.id,v.joined::date,'https://www.ecb.europa.eu/euro/intro/html/index.en.html'
from (values ('AT','1999-01-01'),('BE','1999-01-01'),('DE','1999-01-01'),('ES','1999-01-01'),
 ('FI','1999-01-01'),('FR','1999-01-01'),('IE','1999-01-01'),('IT','1999-01-01'),('LU','1999-01-01'),
 ('NL','1999-01-01'),('PT','1999-01-01'),('GR','2001-01-01'),('SI','2007-01-01'),('CY','2008-01-01'),
 ('MT','2008-01-01'),('SK','2009-01-01'),('EE','2011-01-01'),('LV','2014-01-01'),('LT','2015-01-01'),
 ('HR','2023-01-01'),('BG','2026-01-01')) v(iso2,joined)
join countries c on c.iso2=v.iso2 cross join economies e where e.slug='euro-area'
on conflict do nothing;

-- Fresh bootstrap seeds its original country desks after schema.sql. Link them too.
create or replace function register_euro_area_member() returns trigger language plpgsql as $$
declare joined date;
begin
 joined:=case
 when new.iso2 in ('AT','BE','DE','ES','FI','FR','IE','IT','LU','NL','PT') then date '1999-01-01'
 when new.iso2='GR' then date '2001-01-01' when new.iso2='SI' then date '2007-01-01'
 when new.iso2 in ('CY','MT') then date '2008-01-01' when new.iso2='SK' then date '2009-01-01'
 when new.iso2='EE' then date '2011-01-01' when new.iso2='LV' then date '2014-01-01'
 when new.iso2='LT' then date '2015-01-01' when new.iso2='HR' then date '2023-01-01'
 when new.iso2='BG' then date '2026-01-01' else null end;
 if joined is not null then
 insert into economy_country_memberships(economy_id,country_id,valid_from,source_url)
 select id,new.id,joined,'https://www.ecb.europa.eu/euro/intro/html/index.en.html' from economies where slug='euro-area'
 on conflict do nothing;
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='countries'::regclass and tgname='euro_area_membership_identity') then
 create trigger euro_area_membership_identity after insert on countries for each row execute function register_euro_area_member();
 end if;
end $$;

-- Existing collectors keep their country scope. Aggregate rows have no fake country.
alter table source_series alter column country_id drop not null;
create unique index if not exists source_series_aggregate_identity on source_series(source_id,external_id) where country_id is null;
create table if not exists economy_source_series (
 source_series_id uuid primary key references source_series(id),economy_id uuid not null references economies(id),
 definition jsonb not null default '{}' check(jsonb_typeof(definition)='object')
);
insert into economy_source_series(source_series_id,economy_id)
select s.id,e.id from source_series s join economies e on e.country_id=s.country_id on conflict do nothing;
-- Describe retained US values without changing the source row or its history.
update economy_source_series x set definition=v.definition
from source_series ss join sources s on s.id=ss.source_id join countries c on c.id=ss.country_id,
 (values
 ('CPIAUCSL','{"nativeUnit":"Index 1982-1984=100, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('CPILFESL','{"nativeUnit":"Index 1982-1984=100, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('UNRATE','{"nativeUnit":"Percent of labour force, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('PAYEMS','{"nativeUnit":"Thousands of employees, SA","seasonalAdjustment":"SA"}'::jsonb),
 ('GDPC1','{"nativeUnit":"Billions of chained 2017 USD, SAAR","seasonalAdjustment":"SAAR"}'::jsonb),
 ('A191RL1Q225SBEA','{"nativeUnit":"Percent q/q, annualized (SAAR)","seasonalAdjustment":"SAAR","growthBasis":"annualized-qoq"}'::jsonb)
 ) v(external_id,definition)
where x.source_series_id=ss.id and c.iso2='US' and s.slug='fred' and ss.external_id=v.external_id and x.definition='{}'::jsonb;
create or replace function check_economy_series_link() returns trigger language plpgsql as $$
begin
 if tg_op='UPDATE' and (new.source_series_id<>old.source_series_id or new.economy_id<>old.economy_id) then
 raise exception 'Shared series scope cannot be reassigned';
 end if;
 if not exists(select 1 from source_series s join economies e on e.id=new.economy_id where s.id=new.source_series_id
 and ((s.country_id is null and e.kind='currency-union') or s.country_id=e.country_id)) then
 raise exception 'Inconsistent shared economy scope';
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='economy_source_series'::regclass and tgname='economy_scope_consistency') then
 create trigger economy_scope_consistency before insert or update on economy_source_series for each row execute function check_economy_series_link();
 end if;
end $$;
create or replace function register_country_series_economy() returns trigger language plpgsql as $$
begin
 if new.country_id is not null then
 insert into economy_source_series(source_series_id,economy_id)
 select new.id,e.id from economies e where e.country_id=new.country_id on conflict do nothing;
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='source_series'::regclass and tgname='series_economy_identity') then
 create trigger series_economy_identity after insert on source_series for each row execute function register_country_series_economy();
 end if;
end $$;
create or replace function validate_series_economy() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from source_series s join economy_source_series x on x.source_series_id=s.id
 join economies e on e.id=x.economy_id where s.id=new.id
 and ((s.country_id is null and e.kind='currency-union') or (s.country_id=e.country_id))) then
 raise exception 'Missing or inconsistent shared economy scope';
 end if;
 return new;
end $$;
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='source_series'::regclass and tgname='series_economy_required') then
 create constraint trigger series_economy_required after insert or update of country_id on source_series
 deferrable initially deferred for each row execute function validate_series_economy();
 end if;
end $$;

create table if not exists macro_dataset_snapshots (
 id uuid primary key default gen_random_uuid(),dataset_key text not null,source_url text not null,
 content_hash text not null,payload jsonb not null,known_at timestamptz not null default clock_timestamp(),
 hash_basis text not null default 'normalized-response-v1',unique(dataset_key,source_url,content_hash),
 check(source_url !~* '(api_key|token|password)=')
);
create or replace function preserve_economy_evidence() returns trigger language plpgsql as $$
begin raise exception 'Shared economy evidence is immutable';end $$;
do $$ declare tbl text; begin
 foreach tbl in array array['economy_country_memberships','macro_dataset_snapshots'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_economy_evidence') then
 execute format('create trigger immutable_economy_evidence before update or delete on %I for each row execute function preserve_economy_evidence()',tbl);
 end if;
 end loop;
end $$;

insert into indicators(slug,name,category,unit,frequency) values
 ('policy-target-lower','Fed target range · lower','policy','percent','daily'),
 ('policy-target-upper','Fed target range · upper','policy','percent','daily'),
 ('pce-index','PCE price index','inflation','index','monthly'),
 ('core-pce-index','Core PCE price index','inflation','index','monthly'),
 ('deposit-facility-rate','ECB deposit facility rate','policy','percent per annum','daily')
on conflict(slug) do nothing;
commit;

begin;
-- Retain public research evidence and independent review; no Position/context rewrite.
create table if not exists fundamental_assessment_runs (
 id uuid primary key default gen_random_uuid(), cutoff timestamptz not null,
 evidence_hash text not null check(evidence_hash ~ '^[0-9a-f]{64}$'),
 rubric_version text not null, packet jsonb not null check(jsonb_typeof(packet)='object'),
 created_at timestamptz not null default clock_timestamp(), unique(evidence_hash)
);
create table if not exists fundamental_analysis_candidates (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references fundamental_assessment_runs(id),
 economy_slug text not null references economies(slug),candidate_hash text not null check(candidate_hash ~ '^[0-9a-f]{64}$'),
 payload jsonb not null check(jsonb_typeof(payload)='object'),created_at timestamptz not null default clock_timestamp(),
 unique(run_id,economy_slug,candidate_hash)
);
create table if not exists fundamental_claim_reviews (
 id uuid primary key default gen_random_uuid(),candidate_id uuid not null references fundamental_analysis_candidates(id),
 review_hash text not null check(review_hash ~ '^[0-9a-f]{64}$'),payload jsonb not null check(jsonb_typeof(payload)='object'),
 gate_result jsonb not null check(jsonb_typeof(gate_result)='object'),created_at timestamptz not null default clock_timestamp(),
 unique(candidate_id,review_hash)
);
-- Publication binds exact candidate/review IDs inside its immutable payload.
create table if not exists fundamental_ranking_publications (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references fundamental_assessment_runs(id),
 content_hash text not null unique check(content_hash ~ '^[0-9a-f]{64}$'),payload jsonb not null check(jsonb_typeof(payload)='object'),
 published_at timestamptz not null default clock_timestamp()
);
create table if not exists fundamental_ai_budget_events (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references fundamental_assessment_runs(id),
 invocation_id uuid not null,phase text not null check(phase in ('reserved','completed','failed')),
 reserved_microusd bigint not null check(reserved_microusd>=0),actual_microusd bigint check(actual_microusd>=0),
 metadata jsonb not null default '{}',created_at timestamptz not null default clock_timestamp(),
 unique(invocation_id,phase),check((phase='reserved' and actual_microusd is null) or phase<>'reserved')
);
create unique index if not exists fundamental_ai_terminal_event on fundamental_ai_budget_events(invocation_id) where phase in ('completed','failed');
create index if not exists fundamental_publication_latest on fundamental_ranking_publications(published_at desc,id desc);
create or replace function preserve_fundamental_evidence() returns trigger language plpgsql as $$
begin raise exception 'Fundamental evidence and reviews are immutable';end $$;
do $$ declare tbl text;begin
 foreach tbl in array array['fundamental_assessment_runs','fundamental_analysis_candidates','fundamental_claim_reviews','fundamental_ranking_publications','fundamental_ai_budget_events'] loop
 if not exists(select 1 from pg_trigger where tgrelid=tbl::regclass and tgname='immutable_fundamental_evidence') then
 execute format('create trigger immutable_fundamental_evidence before update or delete on %I for each row execute function preserve_fundamental_evidence()',tbl);
 end if;
 end loop;
end $$;
commit;

-- Migration 052: primary statistical feeds and bound release checks.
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

-- Migration053: native Stats NZ data and release contracts.
begin;
insert into sources(slug,name,tier,source_type,base_url) values('stats-nz','Stats NZ',1,'official','https://www.stats.govt.nz') on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('current-account-gdp-ttm','Current account / trailing-year GDP','external','percent, trailing-year flows','quarterly'),
 ('niip-gdp-ttm','NIIP / trailing-year GDP','external','percent, stock / trailing-year flow','quarterly') on conflict(slug) do nothing;
do $$ declare constraint_name text; begin
 for constraint_name in select conname from pg_constraint where conrelid='macro_official_release_checks'::regclass and contype='c'
  and pg_get_constraintdef(oid) like '%method%' loop
 execute format('alter table macro_official_release_checks drop constraint %I',constraint_name);
 end loop;
 alter table macro_official_release_checks add constraint official_release_method check(jsonb_typeof(proof->'method')='string' and (proof->>'method') ~ '^[a-z][a-z0-9-]{1,79}$');
end $$;
create or replace function check_official_release_binding() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
   where o.id=new.observation_id and ss.id=new.source_series_id
   and o.period_start=(new.proof->>'latestPeriod')::date and o.period_end=(new.proof->>'latestPeriodEnd')::date
   and o.value=(new.proof->>'latestValue')::numeric and ss.external_id=new.proof->>'identity'
   and ((s.slug='ons' and new.proof->>'method'='ons-latest-edition-v1') or (s.slug='statcan' and new.proof->>'method'='statcan-latest-cube-v1') or (s.slug='stats-nz' and new.proof->>'method'='statsnz-latest-release-v1')))
 then raise exception 'Official release observation binding mismatch';end if;
 if exists(select 1 from unnest(new.snapshot_ids) x(id) left join macro_dataset_snapshots m on m.id=x.id
   where m.id is null or m.dataset_key<>new.dataset_key or m.known_at>new.checked_at)
 then raise exception 'Official release snapshot binding mismatch';end if;
 return new;
end $$;
commit;

-- Migration054: verified Japan national CPI editions, distinct from Tokyo.
begin;
insert into sources(slug,name,tier,source_type,base_url) values('statistics-bureau-japan','Statistics Bureau of Japan / e-Stat',1,'official','https://www.stat.go.jp') on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('core-cpi-ex-fresh-food-energy','CPI excluding fresh food and energy','inflation','percent y/y','monthly'),
 ('cpi-ex-food-ex-alcohol-and-energy','CPI excluding food except alcohol and energy','inflation','percent y/y','monthly') on conflict(slug) do nothing;
-- The source/method binding trigger remains the authoritative allowlist.
create or replace function check_official_release_binding() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
   where o.id=new.observation_id and ss.id=new.source_series_id
   and o.period_start=(new.proof->>'latestPeriod')::date and o.period_end=(new.proof->>'latestPeriodEnd')::date
   and o.value=(new.proof->>'latestValue')::numeric and ss.external_id=new.proof->>'identity'
   and ((s.slug='ons' and new.proof->>'method'='ons-latest-edition-v1') or (s.slug='statcan' and new.proof->>'method'='statcan-latest-cube-v1') or (s.slug='stats-nz' and new.proof->>'method'='statsnz-latest-release-v1') or (s.slug='statistics-bureau-japan' and new.proof->>'method'='sbj-estat-monthly-file-v1')))
 then raise exception 'Official release observation binding mismatch';end if;
 if exists(select 1 from unnest(new.snapshot_ids) x(id) left join macro_dataset_snapshots m on m.id=x.id
   where m.id is null or m.dataset_key<>new.dataset_key or m.known_at>new.checked_at)
 then raise exception 'Official release snapshot binding mismatch';end if;
 return new;
end $$;
commit;

-- 055 ABS current-release statistical workbooks
begin;
insert into sources(slug,name,tier,source_type,base_url) values('abs','Australian Bureau of Statistics',1,'official','https://www.abs.gov.au') on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('net-international-liability-position','Net international liability position','external','million AUD, liabilities minus assets','quarterly') on conflict(slug) do nothing;
-- Native liability sign is retained; no implicit conversion to assets minus liabilities.
create or replace function check_official_release_binding() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id
   where o.id=new.observation_id and ss.id=new.source_series_id
   and o.period_start=(new.proof->>'latestPeriod')::date and o.period_end=(new.proof->>'latestPeriodEnd')::date
   and o.value=(new.proof->>'latestValue')::numeric and ss.external_id=new.proof->>'identity'
   and ((s.slug='ons' and new.proof->>'method'='ons-latest-edition-v1') or (s.slug='statcan' and new.proof->>'method'='statcan-latest-cube-v1') or (s.slug='stats-nz' and new.proof->>'method'='statsnz-latest-release-v1') or (s.slug='abs' and new.proof->>'method'='abs-current-workbook-v1') or (s.slug='statistics-bureau-japan' and new.proof->>'method'='sbj-estat-monthly-file-v1')))
 then raise exception 'Official release observation binding mismatch';end if;
 if exists(select 1 from unnest(new.snapshot_ids) x(id) left join macro_dataset_snapshots m on m.id=x.id
   where m.id is null or m.dataset_key<>new.dataset_key or m.known_at>new.checked_at)
 then raise exception 'Official release snapshot binding mismatch';end if;
 return new;
end $$;
commit;

-- 056: additional policy benchmark histories, retaining all native rate identities.
insert into sources(slug,name,tier,source_type,base_url) values
 ('bis-policy-rates','BIS · central bank policy rates',1,'official','https://data.bis.org/topics/CBPOL') on conflict(slug) do nothing;
-- Separate benchmark identity: no replacement of targets, effective rates or current release proofs.
insert into indicators(slug,name,category,unit,frequency) values
 ('policy-benchmark-rate','BIS policy benchmark','policy','percent per annum','daily') on conflict(slug) do nothing;

-- 057: retain raw structured outputs before host validation.
create table if not exists fundamental_agent_responses (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references fundamental_assessment_runs(id),
 context_id uuid not null unique,role text not null check(role in ('analyst','verifier')),
 prompt_hash text not null check(prompt_hash ~ '^[0-9a-f]{64}$'),payload jsonb not null,
 invocation jsonb not null,created_at timestamptz not null default clock_timestamp()
);
do $$ begin
 if not exists(select 1 from pg_trigger where tgrelid='fundamental_agent_responses'::regclass and tgname='immutable_fundamental_evidence') then
 create trigger immutable_fundamental_evidence before update or delete on fundamental_agent_responses for each row execute function preserve_fundamental_evidence();
 end if;
end $$;

-- 058: Japanese nominal GDP source identity.
begin;
-- Register the official GDP owner only. Shared observation/edition tables are reused.
insert into sources(slug,name,tier,source_type,base_url) values
 ('cabinet-office-japan','Cabinet Office of Japan · ESRI',1,'official','https://www.esri.cao.go.jp') on conflict(slug) do nothing;
commit;

-- 059: market-implied overnight curve identity.
begin;
-- Native fitted OIS zero nodes. Existing sources/observations remain the owners.
insert into indicators(slug,name,category,unit,frequency) values
 ('ois-zero-rate','OIS zero rate','market','percent per annum, continuously compounded, ACT/365F','daily')
 on conflict(slug) do nothing;
commit;

-- 060: public overnight discount factors
begin;
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('eurex-clearing','Eurex Clearing',1,'market','https://www.eurex.com','Public settlement curves; local research. No redistribution grant asserted.')
 on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('ois-discount-factor','Overnight discount factor','market','discount factor','daily')
 on conflict(slug) do nothing;
commit;

-- 061: native daily OCR
begin;
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('reserve-bank-new-zealand-data','Reserve Bank of New Zealand',1,'official','https://www.rbnz.govt.nz','Published B2 statistics; attribution retained.')
 on conflict(slug) do nothing;
commit;

-- Migration 062: model-reviewed Daily pair research.
begin;
-- Reuse the shared fundamental assessment/budget ledger; this is a pair research run.
create table if not exists daily_pair_research_runs (
 id uuid primary key references fundamental_assessment_runs(id),
 refresh_job_id uuid references fx_tracker_refresh_jobs(id),
 context_id uuid not null references instrument_context_versions(id),
 fingerprint text not null unique check(fingerprint ~ '^[a-f0-9]{64}$'),
 status text not null check(status in ('running','reviewed','partial','rejected','budget','failed')),
 reason text not null default '', packet jsonb not null,
 prompts jsonb not null, model text not null,
 analyst jsonb, verifier jsonb, invocations jsonb not null default '{}', accepted jsonb not null default '[]',
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 finished_at timestamptz
);
create index if not exists daily_pair_research_latest on daily_pair_research_runs(created_at desc,id desc);
create or replace function preserve_daily_pair_research() returns trigger language plpgsql as $$
begin
 if TG_OP='DELETE' or old.status<>'running' then raise exception 'Completed pair research is immutable';end if;
 if new.packet is distinct from old.packet or new.prompts is distinct from old.prompts or new.model<>old.model or new.fingerprint<>old.fingerprint or new.context_id<>old.context_id or new.id<>old.id or new.created_at<>old.created_at or new.refresh_job_id is distinct from old.refresh_job_id then raise exception 'Pair research inputs are immutable';end if;
 return new;
end $$;
do $$begin
 if not exists(select 1 from pg_trigger where tgrelid='daily_pair_research_runs'::regclass and tgname='preserve_pair_research') then
 create trigger preserve_pair_research before update or delete on daily_pair_research_runs for each row execute function preserve_daily_pair_research();
 end if;
end $$;
commit;

begin;
create table if not exists daily_pair_research_withdrawals (
 run_id uuid not null references daily_pair_research_runs(id),pair_id text not null,
 reason text not null,created_at timestamptz not null default clock_timestamp(),primary key(run_id,pair_id)
);
do $$begin
 if not exists(select 1 from pg_trigger where tgrelid='daily_pair_research_withdrawals'::regclass and tgname='immutable_pair_withdrawal') then
 create trigger immutable_pair_withdrawal before update or delete on daily_pair_research_withdrawals for each row execute function preserve_fundamental_evidence();
 end if;
end $$;
commit;

begin;
-- Preserve the first post-close observation even when OHLC did not change.
create or replace function archive_poi_cache_row() returns trigger language plpgsql as $$
declare revision uuid; series text; definition jsonb; b jsonb; t timestamptz; e timestamptz; o float8; h float8; l float8; c float8; digest text; prior text; prior_collected timestamptz;
begin
 if new.key not like 'poi:%' then return new;end if;
 select s.slug,s.definition into series,definition from market_price_series s join market_instruments i on i.id=s.instrument_id
 where s.slug=new.payload->>'seriesId' and s.selection_policy='price-location-v1'
 and i.slug=new.payload->>'instrumentId' and new.key in ('poi:'||i.slug||':'||s.timeframe,'poi:'||i.slug||':'||s.timeframe||':history')
 and s.provider_symbol=new.payload->>'symbol' and s.timeframe=new.payload->>'timeframe'
 and new.payload->>'timezone'='UTC' and s.session_id=new.payload->>'sessionId'
 and new.provider=s.definition->>'providerLabel';
 if series is null or jsonb_typeof(new.payload->'bars')<>'array' then raise exception 'Invalid POI identity';end if;
 perform archive_market_input(new.key,new.generated_at,new.imported_at,new.provider,new.transport,new.payload);
 select id into revision from market_input_revisions where cache_key=new.key and fingerprint=md5(jsonb_build_array(extract(epoch from new.generated_at),new.provider,new.transport,new.payload)::text);
 for b in select value from jsonb_array_elements(new.payload->'bars') loop
  t:=(b->>'start')::timestamptz;e:=(b->>'end')::timestamptz;
  o:=(b->>'open')::float8;h:=(b->>'high')::float8;l:=(b->>'low')::float8;c:=(b->>'close')::float8;
  if t is null or e is null or o is null or h is null or l is null or c is null or t>new.generated_at or e-t<>(case definition->>'timeframe' when 'H4' then interval '4 hours' else interval '1 day' end) then raise exception 'Invalid POI bar interval';end if;
  digest:=md5(jsonb_build_array(e,o,h,l,c)::text);
  select v.value_hash,r.generated_at into prior,prior_collected from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id
   where v.series_slug=series and v.bar_start=t order by r.generated_at desc,r.available_at desc,r.id desc limit 1;
  if prior is distinct from digest or (prior_collected<e and new.generated_at>=e) then
   insert into market_interval_bar_revisions(input_revision_id,series_slug,bar_start,bar_end,open,high,low,close,value_hash)
   values(revision,series,t,e,o,h,l,c,digest) on conflict do nothing;
  end if;
 end loop;
 return new;
end $$;
-- Materialize confirmations from the same retained source batches. No source time/value changes.
update fx_tracker_cache set payload=payload where key like 'poi:%';
commit;
begin;
-- A fresh deterministic evidence check is not a new model analysis.
create table if not exists daily_pair_research_validations (
 run_id uuid not null references daily_pair_research_runs(id),
 pair_id text not null,
 context_id uuid not null references instrument_context_versions(id),
 contract_hash text not null check(contract_hash ~ '^[a-f0-9]{64}$'),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 evidence_hash text not null check(evidence_hash ~ '^[a-f0-9]{64}$'),
 validated_at timestamptz not null,
 primary key(run_id,pair_id,context_id,contract_hash,fingerprint)
);
do $$begin
 if not exists(select 1 from pg_trigger where tgrelid='daily_pair_research_validations'::regclass and tgname='immutable_pair_validation') then
 create trigger immutable_pair_validation before update or delete on daily_pair_research_validations for each row execute function preserve_fundamental_evidence();end if;
end $$;
commit;

-- Session plans (066); revision history is append-only.
create table if not exists daily_session_plans (
 day date primary key, version integer not null check(version>0), content jsonb not null,
 updated_at timestamptz not null default clock_timestamp()
);
create table if not exists daily_session_plan_revisions (
 day date not null,version integer not null,content jsonb not null,
 saved_at timestamptz not null default clock_timestamp(),primary key(day,version)
);
create or replace function preserve_session_plan() returns trigger language plpgsql as $$begin raise exception 'Session plan history is immutable';end $$;
do $$begin
 if not exists(select 1 from pg_trigger where tgrelid='daily_session_plan_revisions'::regclass and tgname='immutable_session_plan') then
 create trigger immutable_session_plan before update or delete on daily_session_plan_revisions for each row execute function preserve_session_plan();end if;
end $$;
