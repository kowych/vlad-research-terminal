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
