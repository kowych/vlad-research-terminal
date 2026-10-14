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
