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
