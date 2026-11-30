-- Journal-only FX identities. No series, provider bindings or source acquisition.
-- Preserve existing rows/UUIDs; incompatible existing definitions abort the transaction.
begin;
insert into market_instruments(slug,name,asset_class,quote_unit,base_currency,quote_currency)
values ('eur-gbp','EUR/GBP','fx','GBP','EUR','GBP'),
       ('eur-aud','EUR/AUD','fx','AUD','EUR','AUD'),
       ('gbp-aud','GBP/AUD','fx','AUD','GBP','AUD'),
       ('gbp-jpy','GBP/JPY','fx','JPY','GBP','JPY')
on conflict(slug) do nothing;
do $$
begin
 if exists (
  select 1 from (values ('eur-gbp','EUR/GBP','GBP','EUR','GBP'),
                       ('eur-aud','EUR/AUD','AUD','EUR','AUD'),
                       ('gbp-aud','GBP/AUD','AUD','GBP','AUD'),
                       ('gbp-jpy','GBP/JPY','JPY','GBP','JPY'))
   as wanted(slug,name,unit,base,quote)
  left join market_instruments i using(slug)
  where i.id is null or i.name is distinct from wanted.name or i.asset_class is distinct from 'fx'
   or i.quote_unit is distinct from wanted.unit or i.base_currency is distinct from wanted.base
   or i.quote_currency is distinct from wanted.quote
 ) then raise exception 'Journal FX instrument conflicts with existing definition; no existing data was changed';end if;
end $$;
commit;
