"""Import bounded reviewed factual briefs; never backdate local knowledge.

This is operator-reviewed evidence, not an automated provider success. Store
original synthesis/numeric facts and citations, never copied article bodies.
"""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from datetime import date
import psycopg
from psycopg.rows import dict_row
from rss_news import canonicalize_url, published_at, store_item

HOSTS = {'ons':{'www.ons.gov.uk'}, 'reuters-reviewed-energy':{'www.marketscreener.com','live.euronext.com'}, 'ukraine-presidency':{'www.president.gov.ua'}, 'uk-government-sanctions':{'www.gov.uk'}, 'us-treasury-reviewed':{'home.treasury.gov','ofac.treasury.gov'}, 'us-bls-releases':{'www.bls.gov'}, 'eurostat-releases':{'ec.europa.eu'}, 'ism-releases':{'www.ismworld.org'}, 'bank-of-japan-communications':{'www.boj.or.jp'}, 'opec-releases':{'opec.org','www.opec.org'}, 'eu-council-communications':{'www.consilium.europa.eu'}, 'us-eia-energy':{'www.eia.gov'}, 'bbc-news-local':{'www.bbc.co.uk','www.bbc.com'}, 'iaea-news':{'www.iaea.org'}, 'reviewed-market-report':{'www.aol.com','www.reuters.com'}}

def validate(record):
    if not isinstance(record,dict) or set(record)-{'source','url','publishedAt','title','brief','reviewer','release','eventDate','admission','assetExposure'}:
        raise ValueError('Unknown reviewed-evidence fields')
    if record.get('source') not in HOSTS: raise ValueError('Unapproved reviewed source')
    url=urlsplit(record.get('url',''))
    if url.scheme!='https' or url.hostname not in HOSTS[record['source']] or url.username or url.password or url.port not in (None,443): raise ValueError('Unapproved citation URL')
    for key,limit in [('title',240),('brief',1200),('reviewer',100)]:
        if not isinstance(record.get(key),str) or not record[key].strip() or len(record[key])>limit: raise ValueError('Invalid bounded '+key)
    if record.get('publishedAt') is not None and published_at(record['publishedAt']) is None: raise ValueError('Publisher time requires a timezone, or null')
    if record.get('eventDate'):date.fromisoformat(record['eventDate'])
    admission=record.get('admission')
    if admission is not None:
        if not isinstance(admission,dict) or set(admission)!={'disposition','channel','phase','reason'}:
            raise ValueError('Invalid reviewed admission fields')
        if admission['disposition'] not in ('essential','watch','background') or admission['channel'] not in ('trade-policy','policy','energy-safety','security','energy-supply','shipping','financing','monetary-policy') or admission['phase'] not in ('decision','proposal','reported-finding','implementation','report'):
            raise ValueError('Invalid reviewed admission values')
        if not isinstance(admission['reason'],str) or not admission['reason'].strip() or len(admission['reason'])>500:
            raise ValueError('Bounded admission reason required')
    exposure=record.get('assetExposure')
    if exposure is not None:
        if not isinstance(exposure,dict) or set(exposure)!={'instrument','mechanism','scope','reason'} or exposure['instrument']!='wti-crude':
            raise ValueError('Invalid reviewed energy exposure')
        contract=json.loads((Path(__file__).resolve().parents[1]/'data/news-energy-contract.json').read_text())
        rule=next((item for item in contract['mechanisms'] if item['id']==exposure['mechanism']),None)
        if not rule or not admission or admission['disposition']!='essential' or admission['channel'] not in rule['channels'] or admission['phase'] not in rule['phases'] or exposure['scope'] not in rule['scopes']:
            raise ValueError('Energy exposure requires a supported reviewed channel and phase')
        if not isinstance(exposure['reason'],str) or not exposure['reason'].strip() or len(exposure['reason'])>350:
            raise ValueError('Bounded exposure reason required')
    release=record.get('release')
    if release:
        if set(release)!={'currency','kind','period','releaseDate'} or release['currency'] not in ('USD','EUR','JPY','GBP','CAD','AUD','NZD','CHF') or release['kind'] not in ('employment','inflation','services-pmi','manufacturing-pmi','tankan'): raise ValueError('Invalid reviewed release identity')
        if not re.fullmatch(r'\d{4}-(?:\d{2}|Q[1-4])',release['period']):raise ValueError('Explicit release period required')
        date.fromisoformat(release['releaseDate'])
    return record

def citation_identities(record):
    canonical=canonicalize_url(record['url'])
    # BoJ RSS supplies HTTP links; its reviewed HTTPS page is the same cited
    # publication. Keep the original raw identity and fail on any ambiguity.
    # Both official feeds publish HTTP links; reviewed HTTPS citations must adopt
    # the existing item, preserving raw origin and publisher timestamps.
    return [canonical,canonical.replace('https://','http://',1)] if record['source'] in ('bank-of-japan-communications','iaea-news') else [canonical]

def run(database_url,records):
    if not isinstance(records,list) or not 1<=len(records)<=25:raise ValueError('Import 1–25 reviewed briefs')
    records=[validate(r) for r in records] # Validate entire batch before writes.
    with psycopg.connect(database_url,row_factory=dict_row) as db:
        for r in records:
            source=db.execute('select id from sources where slug=%s',(r['source'],)).fetchone()
            if not source:raise ValueError('Install migration043 first')
            canonical=canonicalize_url(r['url'])
            matches=db.execute('select a.id,raw.source_id from news_articles a join raw_documents raw on raw.id=a.raw_document_id where raw.canonical_url=any(%s)',(citation_identities(r),)).fetchall()
            if len(matches)>1:raise ValueError('Ambiguous reviewed publication identity')
            article=matches[0] if matches else None
            if article and article['source_id']!=source['id']:raise ValueError('Citation source identity conflict')
            if not article:
                with db.cursor() as cursor:
                    result=store_item(cursor,{'id':None,'source_id':source['id'],'language_code':'en'},{'guid':canonical,'link':r['url'],'title':r['title'],'description':None,'pub_date':r.get('publishedAt'),'language':'en','acquisition':'reviewed-primary-link'})
                if result!='written':raise ValueError('Reviewed item identity conflict')
                article=db.execute('select a.id from news_articles a join raw_documents raw on raw.id=a.raw_document_id where raw.canonical_url=%s',(canonical,)).fetchone()
            payload={k:r[k] for k in ('title','brief','release','eventDate','admission','assetExposure') if k in r}
            payload.update(citationUrl=r['url'],method='manual-source-review',publisherTime=r.get('publishedAt'))
            digest=hashlib.sha256(json.dumps({'articleId':str(article['id']),'payload':payload,'reviewer':r['reviewer']},sort_keys=True).encode()).hexdigest()
            db.execute('insert into news_editorial_reviews(article_id,fingerprint,reviewer,payload) values(%s,%s,%s,%s::jsonb) on conflict(fingerprint) do nothing',(article['id'],digest,r['reviewer'],json.dumps(payload)))
    print('Reviewed facts retained; publish/classify separately. Local knowledge time is now.')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('file',type=Path);args=parser.parse_args()
    if args.file.stat().st_size>64000:raise ValueError('Review file exceeds 64KB')
    run(os.environ['DATABASE_URL'],json.loads(args.file.read_text()))
