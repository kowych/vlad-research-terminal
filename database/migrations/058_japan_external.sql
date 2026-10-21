begin;
-- Register the official GDP owner only. Shared observation/edition tables are reused.
insert into sources(slug,name,tier,source_type,base_url) values
 ('cabinet-office-japan','Cabinet Office of Japan · ESRI',1,'official','https://www.esri.cao.go.jp') on conflict(slug) do nothing;
commit;
