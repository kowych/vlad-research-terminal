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
