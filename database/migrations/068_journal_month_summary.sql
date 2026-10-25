-- Add one authored summary per existing instrument/month; approved for test55432 only.
-- No data rewrite, generated content or change to existing memberships.
begin;
alter table journal_months add column summary jsonb;
commit;
