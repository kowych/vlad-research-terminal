"""Bounded conditional RSS collection; immutable revisions, no article-page fetch."""
from __future__ import annotations

import argparse
import hashlib
import html
import ipaddress
import json
import os
import random
import re
import socket
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit, urljoin
from urllib.request import HTTPRedirectHandler, Request, build_opener

import psycopg
from psycopg.rows import dict_row

MAX_BYTES = 2_000_000
MAX_ITEMS = 500


def canonicalize_url(url):
    parts = urlsplit(url.strip())
    if parts.scheme.lower() not in ('https', 'http') or not parts.hostname or parts.username or parts.password:
        raise ValueError('Invalid item URL')
    query = urlencode([(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if not k.lower().startswith('utm_')])
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path.rstrip('/') or '/', query, ''))


def plain_text(value):
    if not value:
        return None
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html.unescape(value))).strip() or None


def published_at(value):
    if not value:
        return None
    try:
        parsed = parsedate_to_datetime(value)
    except (TypeError, ValueError, OverflowError):
        try:
            parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        except (ValueError, TypeError):
            return None
    # No timezone is not a known instant. Do not guess a publisher's timezone.
    return parsed.astimezone(timezone.utc) if parsed.tzinfo else None


def parse_feed(data, base_url=None):
    if len(data) > MAX_BYTES or re.search(br'<!\s*(DOCTYPE|ENTITY)', data, re.I):
        raise ValueError('Unsafe or oversized XML')
    root = ET.fromstring(data)
    atom = '{http://www.w3.org/2005/Atom}'
    rss = '{http://purl.org/rss/1.0/}'
    dc = '{http://purl.org/dc/elements/1.1/}'
    rdf = '{http://www.w3.org/1999/02/22-rdf-syntax-ns#}'
    language = root.attrib.get('{http://www.w3.org/XML/1998/namespace}lang') or root.findtext('./channel/language')
    if root.tag == atom + 'feed':
        items = [{'guid': x.findtext(atom+'id'), 'link': next((y.get('href') for y in x.findall(atom+'link') if y.get('rel', 'alternate') == 'alternate'), None), 'title': x.findtext(atom+'title'), 'description': x.findtext(atom+'summary') or x.findtext(atom+'content'), 'pub_date': x.findtext(atom+'published'), 'updated': x.findtext(atom+'updated'), 'language': x.get('{http://www.w3.org/XML/1998/namespace}lang') or language} for x in root.findall(atom+'entry')]
    elif root.tag == rdf + 'RDF':
        items = [{'guid': x.get(rdf+'about'), 'link': x.findtext(rss+'link'), 'title': x.findtext(rss+'title'), 'description': x.findtext(rss+'description'), 'pub_date': x.findtext(dc+'date'), 'language': x.findtext(dc+'language') or language} for x in root.findall(rss+'item')]
    elif root.tag == 'rss' and root.find('channel') is not None:
        items = [{'guid': x.findtext('guid'), 'link': x.findtext('link'), 'title': x.findtext('title'), 'description': x.findtext('description'), 'pub_date': x.findtext('pubDate') or x.findtext(dc+'date'), 'language': x.findtext(dc+'language') or language} for x in root.findall('./channel/item')]
    else:
        raise ValueError('Unsupported feed document')
    if len(items) > MAX_ITEMS:
        raise ValueError('Feed item limit exceeded; retain previous publication')
    if base_url:
        for item in items:
            if item.get('link'):
                item['link']=urljoin(base_url,item['link'])
    return items  # A well-formed quiet/empty feed is a successful check.


UK_SANCTIONS_FEED = "https://www.gov.uk/search/news-and-communications.atom?topic%5B%5D=4b3a5f4d-b2c8-43f2-879f-2e74fa1a781c"

def selected_feed_items(items, feed_url, now=None):
    """Discovery window only: Atom updated is never an occurrence/publication time.

    GOV.UK's advertised sanctions feed includes many years of older notices.
    Keep recent updates, same-host news/speeches only; no general GOV.UK crawl.
    Unknown/future update dates cannot establish recent discovery eligibility.
    """
    if feed_url != UK_SANCTIONS_FEED:
        return items
    now = now or datetime.now(timezone.utc)
    out = []
    for item in items:
        url = urlsplit(item.get('link') or '')
        updated = published_at(item.get('updated'))
        if (url.scheme == 'https' and url.hostname == 'www.gov.uk'
                and not url.username and not url.password and url.port in (None,443)
                and url.path.startswith(('/government/news/','/government/speeches/'))
                and updated and 0 <= (now-updated).total_seconds() <= 45*86400):
            out.append(item)
    return out


def validate_endpoint(url):
    p = urlsplit(url)
    if p.scheme != 'https' or not p.hostname or p.username or p.password or p.port not in (None, 443):
        raise ValueError('Feed requires a public HTTPS endpoint')
    addresses = socket.getaddrinfo(p.hostname, 443, type=socket.SOCK_STREAM)
    if not addresses or any(not ipaddress.ip_address(x[4][0]).is_global for x in addresses):
        raise ValueError('Nonpublic feed destination')


class PublicRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        validate_endpoint(newurl)
        return super().redirect_request(request, fp, code, msg, headers, newurl)


def fetch_feed(feed):
    validate_endpoint(feed['feed_url'])
    headers = {'User-Agent': 'Muklanovich-Research/0.2 (RSS metadata reader)', 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml'}
    if feed.get('etag') and not feed.get('last_error'):
        headers['If-None-Match'] = feed['etag']
    if feed.get('last_modified') and not feed.get('last_error'):
        headers['If-Modified-Since'] = feed['last_modified']
    try:
        with build_opener(PublicRedirect()).open(Request(feed['feed_url'], headers=headers), timeout=20) as response:
            data = response.read(MAX_BYTES+1)
            from news_primary import enrich
            return enrich(selected_feed_items(parse_feed(data, response.geturl()),feed['feed_url']),feed['feed_url']), response.status, response.headers.get('ETag'), response.headers.get('Last-Modified')
    except HTTPError as error:
        if error.code == 304:
            return [], 304, error.headers.get('ETag') or feed.get('etag'), error.headers.get('Last-Modified') or feed.get('last_modified')
        raise


def revision_hash(item, language):
    data = {'url': canonicalize_url(item['link']), 'headline': plain_text(item['title']), 'summary': plain_text(item.get('description')), 'date': published_at(item.get('pub_date')).isoformat() if published_at(item.get('pub_date')) else None, 'language': language}
    if item.get('primary_facts'):
        data['primaryFacts'] = {k:v for k,v in item['primary_facts'].items() if k!='pageHash'}
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def store_item(cursor, feed, item):
    if not item.get('link') or not plain_text(item.get('title')):
        return 'skipped'
    try:
        canonical = canonicalize_url(item['link'])
    except ValueError:
        return 'skipped'
    external = item.get('guid') or canonical
    language = plain_text(item.get('language')) or feed.get('language_code')
    date = published_at(item.get('pub_date'))
    headline, summary = plain_text(item['title']), plain_text(item.get('description'))
    digest = revision_hash(item, language)
    cursor.execute('select * from raw_documents where canonical_url=%s or (source_id=%s and external_id=%s) order by retrieved_at,id for update', (canonical, feed['source_id'], external))
    matches = cursor.fetchall()
    # A conflicting identity is not permission to rewrite another source/item.
    if len(matches) > 1 or (matches and matches[0]['source_id'] != feed['source_id']):
        return 'skipped'
    if matches:
        raw = matches[0]
        cursor.execute('select * from news_articles where raw_document_id=%s for update', (raw['id'],))
        article = cursor.fetchone()
        if not article:
            return 'skipped'
        if article['current_revision_id'] is None:
            cursor.execute("insert into news_item_revisions(article_id,feed_id,external_id,original_url,headline,summary,language_code,published_at,date_quality,content_hash,raw_payload,known_at) values(%s,%s,%s,%s,%s,%s,%s,%s,'legacy_unverified',%s,%s::jsonb,%s)", (article['id'], raw['feed_id'], raw['external_id'], raw['original_url'], article['headline'], article['summary'], article['language_code'], article['published_at'], 'legacy:'+raw['content_hash'], json.dumps(raw['raw_payload']), raw['retrieved_at']))
    else:
        cursor.execute('insert into raw_documents(source_id,feed_id,external_id,original_url,canonical_url,title_raw,summary_raw,language_code,source_published_at,content_hash,raw_payload) values(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb) on conflict do nothing returning id', (feed['source_id'], feed['id'], external, item['link'], canonical, headline, summary, language, date, digest, json.dumps(item)))
        raw = cursor.fetchone()
        if raw is None:
            return 'skipped'
        cursor.execute('insert into news_articles(raw_document_id,headline,summary,language_code,published_at) values(%s,%s,%s,%s,%s) returning *', (raw['id'], headline, summary, language, date))
        article = cursor.fetchone()
    cursor.execute('select raw_payload from news_item_revisions where id=%s', (article['current_revision_id'],))
    current = cursor.fetchone()
    if current and (current['raw_payload'].get('_normalized_hash') == digest or (current['raw_payload'].get('title') and current['raw_payload'].get('link') and revision_hash(current['raw_payload'],language)==digest)):
        return 'unchanged'
    # A content hash can recur after a correction; use a transition hash so that
    # A→B→A remains three known revisions instead of pointing back in time.
    transition = hashlib.sha256((digest+'|'+str(article['current_revision_id'])).encode()).hexdigest()
    cursor.execute('insert into news_item_revisions(article_id,feed_id,external_id,original_url,headline,summary,language_code,published_at,date_quality,content_hash,raw_payload) values(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s::jsonb) returning id', (article['id'], feed['id'], external, item['link'], headline, summary, language, date, 'publisher' if date else 'unknown', transition, json.dumps({**item, '_normalized_hash': digest})))
    revision = cursor.fetchone()['id']
    cursor.execute('update news_articles set headline=%s,summary=%s,language_code=%s,published_at=%s,normalized_at=clock_timestamp(),current_revision_id=%s where id=%s', (headline, summary, language, date, revision, article['id']))
    return 'written'


def retry_seconds(error, failures, now):
    retry = error.headers.get('Retry-After') if isinstance(error, HTTPError) and error.headers else None
    seconds = int(retry) if retry and retry.isdigit() else None
    date = published_at(retry) if retry and seconds is None else None
    if date:
        seconds = max(0, int((date-now).total_seconds()))
    return min(86400, max(900, seconds or min(21600, 900 * 2**min(failures,5))) + random.randint(0,60))


def run(database_url, feed_slug=None, fetcher=fetch_feed):
    completed = failed = skipped = 0
    with psycopg.connect(database_url, row_factory=dict_row) as connection:
        feeds = connection.execute('select f.* from news_feeds f join sources s on s.id=f.source_id where f.active and s.active and (%s::text is null or s.slug=%s) order by f.name limit 26', (feed_slug, feed_slug)).fetchall()
        connection.commit()
        if not feeds:
            raise RuntimeError('No active permitted news feeds matched')
        if len(feeds)>25:
            raise RuntimeError('Curated feed budget exceeded; reduce the active registry before acquisition')
        for feed in feeds:
            now = datetime.now(timezone.utc)
            if feed['next_check_at'] and feed['next_check_at'] > now:
                skipped += 1
                continue
            locked = connection.execute("select pg_try_advisory_lock(hashtextextended('news-feed:'||%s,0)) ok", (str(feed['id']),)).fetchone()['ok']
            connection.commit()
            if not locked:
                skipped += 1
                continue
            run_id = None
            try:
                # Re-read after lock; another collector may have just committed.
                feed = connection.execute('select * from news_feeds where id=%s', (feed['id'],)).fetchone()
                if feed['next_check_at'] and feed['next_check_at'] > now:
                    skipped += 1
                    continue
                run_id = connection.execute("insert into ingestion_runs(source_id,feed_id,status) values(%s,%s,'started') returning id", (feed['source_id'],feed['id'])).fetchone()['id']
                connection.execute('update news_feeds set last_attempt_at=clock_timestamp() where id=%s', (feed['id'],))
                connection.commit()
                items, status, etag, modified = fetcher(feed)
                written = rejected = 0
                with connection.cursor() as cursor:
                    for item in items:
                        result = store_item(cursor, feed, item)
                        written += result == 'written'
                        rejected += result == 'skipped'
                    enrichment_failures=sum(bool(i.get('enrichment_error')) for i in items)
                    warning=f'{enrichment_failures} primary-page enrichments unavailable' if enrichment_failures else f'{rejected} invalid or conflicting items' if rejected else feed.get('last_error') if status==304 else None
                    cursor.execute('update news_feeds set last_checked_at=clock_timestamp(),last_success_at=clock_timestamp(),next_check_at=clock_timestamp()+cadence_seconds*interval \'1 second\',etag=%s,last_modified=%s,last_http_status=%s,last_error=%s,failure_count=0 where id=%s', (None if warning else etag,None if warning else modified,status,warning,feed['id']))
                    cursor.execute("update ingestion_runs set status='completed',completed_at=clock_timestamp(),records_read=%s,records_written=%s,records_skipped=%s where id=%s", (len(items),written,rejected,run_id))
                connection.commit()
                completed += 1
                print(f"{feed['name']}: checked {status}; {written} revisions, {rejected} skipped")
            except Exception as error:
                connection.rollback()
                code = error.code if isinstance(error,HTTPError) else None
                message = f'HTTP {code}' if code else 'Invalid feed or acquisition/storage failure'
                delay = retry_seconds(error,feed['failure_count']+1,now)
                connection.execute('update news_feeds set failure_count=failure_count+1,last_error=%s,last_http_status=%s,next_check_at=clock_timestamp()+%s*interval \'1 second\' where id=%s', (message,code,delay,feed['id']))
                if run_id:
                    connection.execute("update ingestion_runs set status='failed',completed_at=clock_timestamp(),error_message=%s where id=%s", (message,run_id))
                connection.commit()
                failed += 1
                print(f"{feed['name']}: {message}; bounded retry scheduled")
            finally:
                connection.execute("select pg_advisory_unlock(hashtextextended('news-feed:'||%s,0))", (str(feed['id']),))
                connection.commit()
    return {'completed':completed,'failed':failed,'skipped':skipped}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',help='Only check one configured source slug')
    args = parser.parse_args()
    if not os.environ.get('DATABASE_URL'):
        sys.exit('DATABASE_URL must be set')
    result = run(os.environ['DATABASE_URL'], args.source)
    if result['failed'] and not result['completed'] and not result['skipped']:
        sys.exit('All due news feeds failed; previous evidence remains available')
