-- Add one authored summary per existing instrument/month.
-- Tested on55432; working application separately approved on2026-10-27 (see checkpoint).
-- No data rewrite, generated content or change to existing memberships.
begin;
alter table journal_months add column summary jsonb;
commit;
