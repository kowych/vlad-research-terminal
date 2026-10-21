begin;
-- Native fitted OIS zero nodes. Existing sources/observations remain the owners.
insert into indicators(slug,name,category,unit,frequency) values
 ('ois-zero-rate','OIS zero rate','market','percent per annum, continuously compounded, ACT/365F','daily')
 on conflict(slug) do nothing;
commit;
