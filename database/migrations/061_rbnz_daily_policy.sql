begin;
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('reserve-bank-new-zealand-data','Reserve Bank of New Zealand',1,'official','https://www.rbnz.govt.nz','Published B2 statistics; attribution retained.')
 on conflict(slug) do nothing;
commit;
