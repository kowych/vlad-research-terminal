-- Narrow UK sanctions discovery; Treasury remains reviewed factual evidence.
-- No OFAC RSS: publisher retired it on 31 January 2025.
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('uk-government-sanctions','UK Government · Sanctions',1,'official','https://www.gov.uk','Open Government Licence v3.0; attributed feed metadata and reviewed facts, no image/body archive.'),
 ('us-treasury-reviewed','U.S. Treasury · Reviewed releases',1,'official','https://home.treasury.gov','Operator-reviewed public release facts and citations; no automatic OFAC/Treasury success claim or third-party text archive.')
 on conflict(slug) do nothing;
insert into news_feeds(source_id,name,feed_url,content_policy,country_scope,topics,language_code)
 select id,'UK Government · Sanctions news','https://www.gov.uk/search/news-and-communications.atom?topic%5B%5D=4b3a5f4d-b2c8-43f2-879f-2e74fa1a781c','metadata_only',array['GB','RU','UA','IR'],array['sanctions'],'en'
 from sources where slug='uk-government-sanctions' on conflict(feed_url) do nothing;
