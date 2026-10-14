-- Reviewed factual synthesis only; no automated wire collection or subscription.
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('reuters-reviewed-energy','Reuters · Reviewed energy',2,'news','https://www.reuters.com','Manually checked facts and original synthesis linked to a licensed Reuters publication; no article body archive or automated wire service.'),
 ('ukraine-presidency','President of Ukraine',1,'official','https://www.president.gov.ua','Attributed official statements and original factual synthesis; wartime claims are not independent confirmation.')
on conflict(slug) do nothing;
