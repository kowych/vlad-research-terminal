begin;
create table journal_notion_sources (
  page_id uuid primary key,
  source_title text not null,
  markdown text not null check(octet_length(markdown)<=65536),
  thought_at timestamptz,
  captured_at timestamptz not null default clock_timestamp()
);
create table journal_notion_item_results (
  draft_id uuid primary key,
  idea_id uuid,
  instrument text not null,
  month text,
  followup_id uuid,
  fingerprint text,
  result jsonb,
  check((idea_id is null and month is null and followup_id is null) or
        (idea_id is not null and month is not null))
);
insert into journal_notion_item_results(draft_id,idea_id,instrument,month)
select p.create_key,p.id,p.instrument_slug,p.content#>>'{idea,originMonth}'
from position_dashboards p join journal_notion_imports n on p.create_key=(n.drafts->0->>'id')::uuid
where p.content->>'kind'='journal-idea-v1';
revoke all on journal_notion_sources,journal_notion_item_results from public;
commit;
