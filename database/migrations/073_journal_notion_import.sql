begin;
create table journal_notion_imports (
  page_id uuid not null,
  instrument text not null,
  source_title text not null,
  source_markdown text not null check (octet_length(source_markdown) <= 65536),
  captured_at timestamptz not null default clock_timestamp(),
  drafts jsonb not null check (jsonb_typeof(drafts) = 'array' and jsonb_array_length(drafts)=1),
  primary key(page_id,instrument)
);
revoke all on journal_notion_imports from public;
commit;
