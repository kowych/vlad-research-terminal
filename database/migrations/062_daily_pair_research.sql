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
