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
