insert into countries (iso2, iso3, name, capital, currency_code, wikidata_id) values
  ('US', 'USA', 'United States', 'Washington, D.C.', 'USD', 'Q30'),
  ('IR', 'IRN', 'Iran', 'Tehran', 'IRR', 'Q794'),
  ('GB', 'GBR', 'United Kingdom', 'London', 'GBP', 'Q145'),
  ('FR', 'FRA', 'France', 'Paris', 'EUR', 'Q142'),
  ('DE', 'DEU', 'Germany', 'Berlin', 'EUR', 'Q183'),
  ('UA', 'UKR', 'Ukraine', 'Kyiv', 'UAH', 'Q212'),
  ('RU', 'RUS', 'Russia', 'Moscow', 'RUB', 'Q159'),
  ('AU', 'AUS', 'Australia', 'Canberra', 'AUD', 'Q408'),
  ('CA', 'CAN', 'Canada', 'Ottawa', 'CAD', 'Q16'),
  ('NZ', 'NZL', 'New Zealand', 'Wellington', 'NZD', 'Q664'),
  ('CN', 'CHN', 'China', 'Beijing', 'CNY', 'Q148'),
  ('JP', 'JPN', 'Japan', 'Tokyo', 'JPY', 'Q17'),
  ('IT', 'ITA', 'Italy', 'Rome', 'EUR', 'Q38'),
  ('ES', 'ESP', 'Spain', 'Madrid', 'EUR', 'Q29'),
  ('CH', 'CHE', 'Switzerland', 'Bern', 'CHF', 'Q39'),
  ('NO', 'NOR', 'Norway', 'Oslo', 'NOK', 'Q20'),
  ('SE', 'SWE', 'Sweden', 'Stockholm', 'SEK', 'Q34'),
  ('TR', 'TUR', 'Turkey', 'Ankara', 'TRY', 'Q43'),
  ('IN', 'IND', 'India', 'New Delhi', 'INR', 'Q668'),
  ('KR', 'KOR', 'South Korea', 'Seoul', 'KRW', 'Q884'),
  ('PL', 'POL', 'Poland', 'Warsaw', 'PLN', 'Q36')
on conflict (iso2) do update set
  iso3 = excluded.iso3, name = excluded.name, capital = excluded.capital,
  currency_code = excluded.currency_code, wikidata_id = excluded.wikidata_id,
  updated_at = now();

insert into sources (slug, name, tier, source_type, base_url, license_note) values
  ('fred', 'FRED / ALFRED', 1, 'official', 'https://fred.stlouisfed.org/', 'Federal Reserve Bank of St. Louis data service'),
  ('boj', 'Bank of Japan Time-Series Data Search', 1, 'official', 'https://www.stat-search.boj.or.jp/', 'Official Bank of Japan time-series API'),
  ('bank-of-england', 'Bank of England Statistical Database', 1, 'official', 'https://www.bankofengland.co.uk/boeapps/database/', 'Official Bank of England statistical time-series database'),
  ('ecb-data-portal', 'ECB Data Portal', 1, 'official', 'https://data.ecb.europa.eu/', 'Official ECB SDMX data service'),
  ('eurostat-data', 'Eurostat Data API', 1, 'official', 'https://ec.europa.eu/eurostat/api/dissemination/', 'Official European statistics API. National observations retain dataset, query and Eurostat update vintage.'),
  ('federal-reserve-board', 'Board of Governors of the Federal Reserve System', 1, 'official', 'https://www.federalreserve.gov/', 'Official Federal Reserve Board communications'),
  ('ecb-communications', 'European Central Bank Communications', 1, 'official', 'https://www.ecb.europa.eu/', 'Official ECB press and statistical releases'),
  ('bank-of-canada-communications', 'Bank of Canada Communications', 1, 'official', 'https://www.bankofcanada.ca/', 'Official press releases and speeches; metadata-only RSS ingestion.'),
  ('reserve-bank-australia-communications', 'Reserve Bank of Australia Communications', 1, 'official', 'https://www.rba.gov.au/', 'Official media releases and speeches; metadata-only RSS ingestion.'),
  ('reserve-bank-australia-data', 'Reserve Bank of Australia Statistical Tables', 1, 'official', 'https://www.rba.gov.au/statistics/tables/', 'Official RBA statistical-table CSV files. Individual observations retain the table publication date and series identifier.'),
  ('bank-of-canada-valet-fx', 'Bank of Canada Valet · Daily FX Rates', 1, 'official', 'https://www.bankofcanada.ca/valet/docs/', 'Public daily indicative reference rates. Raw CAD quotations and the USD cross-rate calculation are retained per observation.'),
  ('national-bank-ukraine-fx', 'National Bank of Ukraine · Official FX Rate', 1, 'official', 'https://bank.gov.ua/en/markets/exchangerates', 'Official UAH/USD reference rate. It is labelled as a reference rate, not an executable market quote.'),
  ('bank-of-russia-fx', 'Bank of Russia · Official FX Rate', 1, 'official', 'https://www.cbr.ru/eng/currency_base/daily/', 'Official RUB/USD reference rate. It is labelled as a reference rate, not an executable market quote.'),
  ('eu-council-communications', 'Council of the European Union Communications', 1, 'official', 'https://www.consilium.europa.eu/', 'Official Council and European Council press releases; metadata-only RSS ingestion.'),
  ('gdelt-discovery', 'GDELT Discovery Monitor', 4, 'news', 'https://www.gdeltproject.org/', 'Discovery only; preserve and display the original publisher URL. Never use as sole support for a published claim.'),
  ('alpha-vantage-market-news', 'Alpha Vantage Market News & Sentiment', 3, 'market', 'https://www.alphavantage.co/', 'Provider-authorised metadata only; retain the original publisher URL and do not store article body text.'),
  ('us-eia-energy', 'U.S. Energy Information Administration', 1, 'official', 'https://www.eia.gov/', 'Official EIA RSS metadata only; preserve original links and do not fetch article pages.'),
  ('iaea-news', 'International Atomic Energy Agency', 1, 'official', 'https://www.iaea.org/', 'Official IAEA RSS metadata only; retain the original item URL and do not fetch article pages.'),
  ('federal-register-risk', 'Federal Register · U.S. Policy & Export Controls', 1, 'official', 'https://www.federalregister.gov/', 'Official Federal Register API metadata for Executive Orders and Bureau of Industry and Security notices; public API, no key required.'),
  ('bbc-news-local', 'BBC News · World & Business', 3, 'news', 'https://www.bbc.co.uk/news/', 'LOCAL-ONLY: publisher RSS metadata (headline, supplied summary and original URL). Obtain BBC permission before any public or commercial deployment.'),
  ('businessquant-us-calendar', 'BusinessQuant US Economic Calendar', 3, 'market', 'https://data.businessquant.com/', 'Provider-authorised US calendar metadata; preserve provider provenance and do not infer release times when only a date is supplied.'),
  ('federal-reserve-fomc-calendar', 'Federal Reserve · FOMC Calendar', 1, 'official', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', 'Official FOMC meeting schedule and policy-decision calendar.'),
  ('bank-of-japan-policy-calendar', 'Bank of Japan · Monetary Policy Meeting Calendar', 1, 'official', 'https://www.boj.or.jp/en/mopo/mpmsche_minu/index.htm', 'Official BOJ Monetary Policy Meeting schedule. Meeting end date is recorded; do not infer a release time when BOJ has not confirmed one.'),
  ('reserve-bank-australia-policy-calendar', 'Reserve Bank of Australia · Monetary Policy Board Calendar', 1, 'official', 'https://www.rba.gov.au/schedules-events/board-meeting-schedules.html', 'Official RBA Monetary Policy Board meeting schedule. Meeting end date is recorded; do not infer a decision time from the schedule alone.'),
  ('reserve-bank-new-zealand-policy-calendar', 'Reserve Bank of New Zealand · OCR Decision Calendar', 1, 'official', 'https://www.rbnz.govt.nz/news-and-events/how-we-release-information/ocr-decision-dates-and-financial-stability-report-dates-to-feb-2028', 'Official RBNZ OCR decision schedule. Current bootstrap dates are captured from the public schedule; refresh against the source before its published horizon expires.'),
  ('trading-economics-calendar', 'Trading Economics Economic Calendar', 3, 'market', 'https://api.tradingeconomics.com/', 'Licensed API required; preserve the linked official source where supplied.'),
  ('wikidata', 'Wikidata', 4, 'bootstrap', 'https://www.wikidata.org/', 'CC0; structural seed facts only'),
  ('world-bank-wdi', 'World Bank World Development Indicators', 2, 'international', 'https://api.worldbank.org/', 'Cross-country structural series'),
  ('imf-sdmx', 'IMF SDMX', 2, 'international', 'https://data.imf.org/', 'Cross-country macroeconomic series'),
  ('gdelt', 'GDELT', 4, 'news', 'https://www.gdeltproject.org/', 'Discovery only; preserve original publisher URL')
on conflict (slug) do update set name = excluded.name, tier = excluded.tier, source_type = excluded.source_type, base_url = excluded.base_url, license_note = excluded.license_note;

insert into news_feeds (source_id, name, feed_url, content_policy, country_scope, topics, language_code)
select sources.id, feeds.name, feeds.feed_url, 'metadata_only',
 case sources.slug
 when 'federal-reserve-board' then array['US']
 when 'ecb-communications' then array['DE','FR','IT','ES']
 when 'bank-of-canada-communications' then array['CA']
 when 'reserve-bank-australia-communications' then array['AU']
 when 'iaea-news' then array['IR','RU','UA']
 when 'eu-council-communications' then array['DE','FR','IT','ES','RU','UA','IR']
 when 'us-eia-energy' then array['US','IR','RU']
 when 'bbc-news-local' then array['US','GB','RU','UA','IR','CN','JP','CA','AU']
 else array[]::text[] end,
 case when sources.slug in ('federal-reserve-board','ecb-communications','bank-of-canada-communications','reserve-bank-australia-communications') then array['monetary-policy']
 when sources.slug='iaea-news' then array['nuclear-safety'] when sources.slug='eu-council-communications' then array['policy','sanctions']
 when sources.slug='us-eia-energy' then array['energy'] else array['editorial-discovery'] end, 'en'
from sources join (values
  ('federal-reserve-board', 'Federal Reserve · Monetary Policy', 'https://www.federalreserve.gov/feeds/press_monetary.xml'),
  ('ecb-communications', 'ECB · Press Releases', 'https://www.ecb.europa.eu/rss/press.html'),
  ('ecb-communications', 'ECB · Statistical Press Releases', 'https://www.ecb.europa.eu/rss/statpress.html')
  ,('bank-of-canada-communications', 'Bank of Canada · Press Releases', 'https://www.bankofcanada.ca/content_type/press-releases/feed/')
  ,('bank-of-canada-communications', 'Bank of Canada · Speeches & Appearances', 'https://www.bankofcanada.ca/content_type/speeches/feed/')
  ,('reserve-bank-australia-communications', 'RBA · Media Releases', 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml')
  ,('reserve-bank-australia-communications', 'RBA · Speeches', 'https://www.rba.gov.au/rss/rss-cb-speeches.xml')
  ,('eu-council-communications', 'Council of the EU · Press Releases', 'https://www.consilium.europa.eu/en/rss/pressreleases.ashx')
  ,('us-eia-energy', 'EIA · Today in Energy', 'https://www.eia.gov/rss/todayinenergy.xml')
  ,('us-eia-energy', 'EIA · Press Releases', 'https://www.eia.gov/rss/press_rss.xml')
  ,('iaea-news', 'IAEA · Top Stories', 'https://www.iaea.org/feeds/news')
  ,('bbc-news-local', 'BBC News · World', 'https://feeds.bbci.co.uk/news/world/rss.xml')
  ,('bbc-news-local', 'BBC News · Business', 'https://feeds.bbci.co.uk/news/business/rss.xml')
) as feeds(source_slug, name, feed_url) on sources.slug = feeds.source_slug
on conflict (feed_url) do update set name = excluded.name, content_policy = excluded.content_policy;

-- Canonical market vocabulary. It is deliberately independent of a pricing
-- vendor, so provider tickers can be added later without changing events.
insert into market_instruments (slug, name, asset_class, quote_unit) values
  ('brent-crude', 'Brent crude oil', 'commodity', 'USD/barrel'),
  ('wti-crude', 'WTI crude oil', 'commodity', 'USD/barrel'),
  ('ttf-natural-gas', 'TTF natural gas', 'commodity', 'EUR/MWh'),
  ('eur-usd', 'EUR / USD', 'fx', 'USD'),
  ('usd-jpy', 'USD / JPY', 'fx', 'JPY'),
  ('usd-cny', 'USD / CNY', 'fx', 'CNY'),
  ('us-10y', 'US Treasury 10-year yield', 'rates', '%'),
  ('bund-10y', 'German Bund 10-year yield', 'rates', '%'),
  ('msci-china', 'MSCI China', 'equity', 'index'),
  ('semiconductor-index', 'Global semiconductor index', 'equity', 'index')
on conflict (slug) do update set name = excluded.name, asset_class = excluded.asset_class, quote_unit = excluded.quote_unit;

insert into indicators (slug, name, category, unit, frequency) values
  ('policy-rate', 'Policy Rate', 'policy', 'percent', 'daily'),
  ('cpi', 'Consumer Price Index', 'inflation', 'index', 'monthly'),
  ('core-cpi', 'Core Consumer Price Index', 'inflation', 'index', 'monthly'),
  ('unemployment-rate', 'Unemployment Rate', 'labour', 'percent', 'monthly'),
  ('nonfarm-payrolls', 'All Employees: Total Nonfarm', 'labour', 'thousands of persons', 'monthly'),
  ('real-gdp', 'Real Gross Domestic Product', 'growth', 'billions of chained dollars', 'quarterly'),
  ('real-gdp-growth', 'Real GDP Growth', 'growth', 'percent', 'quarterly'),
  ('treasury-2y', '2-Year Treasury Constant Maturity Rate', 'market', 'percent', 'daily'),
  ('treasury-10y', '10-Year Treasury Constant Maturity Rate', 'market', 'percent', 'daily'),
  ('sovereign-10y', '10-Year Sovereign Yield', 'market', 'percent', 'daily'),
  ('fx-usd', 'Exchange Rate vs US Dollar', 'market', 'USD per local currency', 'daily'),
  ('gdp-current-usd', 'GDP (current US$)', 'growth', 'current US dollars', 'annual'),
  ('gdp-growth-annual', 'GDP growth (annual %)', 'growth', 'percent', 'annual'),
  ('inflation-cpi-annual', 'Inflation, consumer prices (annual %)', 'inflation', 'percent', 'annual'),
  ('unemployment-total', 'Unemployment, total (% of total labor force)', 'labour', 'percent', 'annual'),
  ('trade-gdp', 'Trade (% of GDP)', 'external', 'percent', 'annual')
on conflict (slug) do update set name = excluded.name, category = excluded.category, unit = excluded.unit, frequency = excluded.frequency;

-- Additional verified policy publishers (063).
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
