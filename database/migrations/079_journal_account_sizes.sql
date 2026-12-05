-- Private account sizes: journal results are shown as % of the account (owner decision, 5 Dec 2026).
-- The size in force on an entry's Warsaw day applies. New table only; no existing row changes. Idempotent.
begin;
create table if not exists journal_account_sizes(
 owner_key text not null default 'local-owner',
 account_id text not null check(account_id in ('prop','personal')),
 effective_from date not null,
 size_usd numeric not null check(size_usd>0 and size_usd<1e12),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(owner_key,account_id,effective_from));
commit;
