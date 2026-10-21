begin;
-- Preserve the first post-close observation even when OHLC did not change.
create or replace function archive_poi_cache_row() returns trigger language plpgsql as $$
declare revision uuid; series text; definition jsonb; b jsonb; t timestamptz; e timestamptz; o float8; h float8; l float8; c float8; digest text; prior text; prior_collected timestamptz;
begin
 if new.key not like 'poi:%' then return new;end if;
 select s.slug,s.definition into series,definition from market_price_series s join market_instruments i on i.id=s.instrument_id
 where s.slug=new.payload->>'seriesId' and s.selection_policy='price-location-v1'
 and i.slug=new.payload->>'instrumentId' and new.key in ('poi:'||i.slug||':'||s.timeframe,'poi:'||i.slug||':'||s.timeframe||':history')
 and s.provider_symbol=new.payload->>'symbol' and s.timeframe=new.payload->>'timeframe'
 and new.payload->>'timezone'='UTC' and s.session_id=new.payload->>'sessionId'
 and new.provider=s.definition->>'providerLabel';
 if series is null or jsonb_typeof(new.payload->'bars')<>'array' then raise exception 'Invalid POI identity';end if;
 perform archive_market_input(new.key,new.generated_at,new.imported_at,new.provider,new.transport,new.payload);
 select id into revision from market_input_revisions where cache_key=new.key and fingerprint=md5(jsonb_build_array(extract(epoch from new.generated_at),new.provider,new.transport,new.payload)::text);
 for b in select value from jsonb_array_elements(new.payload->'bars') loop
  t:=(b->>'start')::timestamptz;e:=(b->>'end')::timestamptz;
  o:=(b->>'open')::float8;h:=(b->>'high')::float8;l:=(b->>'low')::float8;c:=(b->>'close')::float8;
  if t is null or e is null or o is null or h is null or l is null or c is null or t>new.generated_at or e-t<>(case definition->>'timeframe' when 'H4' then interval '4 hours' else interval '1 day' end) then raise exception 'Invalid POI bar interval';end if;
  digest:=md5(jsonb_build_array(e,o,h,l,c)::text);
  select v.value_hash,r.generated_at into prior,prior_collected from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id
   where v.series_slug=series and v.bar_start=t order by r.generated_at desc,r.available_at desc,r.id desc limit 1;
  if prior is distinct from digest or (prior_collected<e and new.generated_at>=e) then
   insert into market_interval_bar_revisions(input_revision_id,series_slug,bar_start,bar_end,open,high,low,close,value_hash)
   values(revision,series,t,e,o,h,l,c,digest) on conflict do nothing;
  end if;
 end loop;
 return new;
end $$;
-- Materialize confirmations from the same retained source batches. No source time/value changes.
update fx_tracker_cache set payload=payload where key like 'poi:%';
commit;
