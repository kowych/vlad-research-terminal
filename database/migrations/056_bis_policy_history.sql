begin;
insert into sources(slug,name,tier,source_type,base_url) values
 ('bis-policy-rates','BIS · central bank policy rates',1,'official','https://data.bis.org/topics/CBPOL') on conflict(slug) do nothing;
-- Separate benchmark identity: no replacement of targets, effective rates or current release proofs.
insert into indicators(slug,name,category,unit,frequency) values
 ('policy-benchmark-rate','BIS policy benchmark','policy','percent per annum','daily') on conflict(slug) do nothing;
commit;
