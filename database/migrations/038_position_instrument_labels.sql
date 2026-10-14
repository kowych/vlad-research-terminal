begin;
-- A user-entered instrument does not create a canonical instrument/price series.
alter table position_dashboards add column if not exists instrument_label text;
update position_dashboards set instrument_label=upper(replace(instrument_slug,'-','/')) where instrument_label is null;
alter table position_dashboards alter column instrument_label set not null;
alter table position_dashboards alter column instrument_slug drop not null;
do $$ begin if not exists(select 1 from pg_constraint where conrelid='position_dashboards'::regclass and conname='position_instrument_label_valid') then
 alter table position_dashboards add constraint position_instrument_label_valid check(length(trim(instrument_label)) between 1 and 80);end if;end $$;
commit;
