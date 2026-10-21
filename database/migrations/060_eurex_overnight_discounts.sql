begin;
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('eurex-clearing','Eurex Clearing',1,'market','https://www.eurex.com','Public settlement curves; local research. No redistribution grant asserted.')
 on conflict(slug) do nothing;
insert into indicators(slug,name,category,unit,frequency) values
 ('ois-discount-factor','Overnight discount factor','market','discount factor','daily')
 on conflict(slug) do nothing;
commit;
