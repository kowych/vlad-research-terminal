begin;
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
commit;
