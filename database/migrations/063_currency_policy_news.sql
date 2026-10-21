begin;
insert into sources(slug,name,tier,source_type,base_url,license_note) values
 ('bank-of-england-communications','Bank of England Communications',1,'official','https://www.bankofengland.co.uk','Official RSS headlines and summaries only; source attribution retained.'),
 ('swiss-national-bank-communications','Swiss National Bank Communications',1,'official','https://www.snb.ch','Official monetary-policy RSS metadata; source attribution retained.') on conflict(slug) do nothing;
insert into news_feeds(source_id,name,feed_url,content_policy,country_scope,topics,language_code)
 select s.id,v.name,v.url,'metadata_only',v.scope,array['monetary-policy'],'en' from sources s join(values
 ('bank-of-england-communications','Bank of England · News','https://www.bankofengland.co.uk/rss/news',array['GB']),
 ('swiss-national-bank-communications','SNB · Monetary Policy','https://www.snb.ch/public/rss/en/mopo',array['CH'])
 )v(slug,name,url,scope) on s.slug=v.slug on conflict(feed_url) do nothing;
commit;
