begin;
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
commit;
