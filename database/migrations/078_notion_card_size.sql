-- The agent appends every dictation to one daily Notion card, so a card outgrew 64 KB. Matches the 256 KB limit in notion-import.server.ts.
-- Only widens checks; existing rows already satisfy them. Idempotent.
begin;
alter table journal_notion_imports drop constraint if exists journal_notion_imports_source_markdown_check;
alter table journal_notion_imports add constraint journal_notion_imports_source_markdown_check check(octet_length(source_markdown)<=262144);
alter table journal_notion_sources drop constraint if exists journal_notion_sources_markdown_check;
alter table journal_notion_sources add constraint journal_notion_sources_markdown_check check(octet_length(markdown)<=262144);
alter table journal_notion_source_versions drop constraint if exists journal_notion_source_versions_markdown_check;
alter table journal_notion_source_versions add constraint journal_notion_source_versions_markdown_check check(octet_length(markdown)<=262144);
commit;
