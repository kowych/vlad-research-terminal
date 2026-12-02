-- A Notion card can be sent again after new blocks are appended. Every send that changes the text is a numbered submission:
-- the source keeps the latest text, every version stays in journal_notion_source_versions, and a pair can get one draft per submission.
-- Idempotent, so a fixture that recreates the pre-075 tables can replay it after 075 and 076.
begin;
alter table journal_notion_imports add column if not exists submission integer not null default 1 check(submission>0);
alter table journal_notion_imports drop constraint if exists journal_notion_imports_pkey;
alter table journal_notion_imports add constraint journal_notion_imports_pkey primary key(page_id,instrument,submission);
alter table journal_notion_sources add column if not exists submission integer not null default 1 check(submission>0);
create table if not exists journal_notion_source_versions (
  page_id uuid not null,
  submission integer not null check(submission>0),
  markdown text not null check(octet_length(markdown)<=65536),
  captured_at timestamptz not null,
  primary key(page_id,submission)
);
insert into journal_notion_source_versions(page_id,submission,markdown,captured_at)
select page_id,submission,markdown,captured_at from journal_notion_sources on conflict do nothing;
revoke all on journal_notion_source_versions from public;
commit;
