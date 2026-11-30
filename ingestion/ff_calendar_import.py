"""Archive the existing FF cache; no network, provider refresh or source-file writes.

DATABASE_URL is server-only. --cache must be the existing {fetched, data} cache.
FF has no stable IDs: local-day identity tolerates same-day time/forecast changes.
Cross-day moves are deliberately not auto-merged; the reader flags candidates.
Actual/result ingestion is a separate capability, not inferred from elapsed time.
"""
from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import json
import math
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import psycopg
from psycopg.types.json import Jsonb

SOURCE_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'
NEXT_SOURCE_URL = 'https://nfs.faireconomy.media/ff_calendar_nextweek.json'
NEXT_HTML_SOURCE_URL = 'https://www.forexfactory.com/calendar?week=next'
LAST_SOURCE_URL = 'https://nfs.faireconomy.media/ff_calendar_lastweek.json'
SOURCE = 'forex-factory'
IDENTITY_VERSION = 'ff-local-day-v1'


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':'), allow_nan=False).encode()).hexdigest()


def normalize_cache(cache, now=None):
    now = now or datetime.now(UTC)
    if not isinstance(cache, dict):
        raise ValueError('Expected cache object')
    fetched = cache.get('fetched')
    if isinstance(fetched, bool) or not isinstance(fetched, (int, float)) or not math.isfinite(fetched):
        raise ValueError('Missing valid source acquisition time')
    acquired = datetime.fromtimestamp(fetched, UTC)
    if acquired.year < 2000 or acquired > now:
        raise ValueError('Invalid/future source acquisition time')
    data = cache.get('data')
    if not isinstance(data, list) or not data or len(data) > 2000:
        raise ValueError('Expected nonempty bounded weekly event list')
    events = []
    for raw in data:
        if not isinstance(raw, dict):
            raise ValueError('Invalid event object')
        title, currency = raw.get('title'), raw.get('country')
        if not isinstance(title, str) or not title.strip() or len(title) > 500:
            raise ValueError('Invalid title')
        if currency not in {'USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD','CNY','All'}:
            raise ValueError('Unknown currency; review source schema')
        if raw.get('impact') not in {'High','Medium','Low','Holiday'}:
            raise ValueError('Unknown impact; review source schema')
        timestamp = datetime.fromisoformat(raw['date'])
        if timestamp.tzinfo is None or timestamp.utcoffset() is None:
            raise ValueError('Timezone offset required')
        if abs((timestamp - acquired).total_seconds()) > 15 * 86400:
            raise ValueError('Event outside cache acquisition horizon; review input')
        for field in ('forecast', 'previous'):
            if not isinstance(raw.get(field), str) or len(raw[field]) > 500:
                raise ValueError('Expected forecast/previous source text')
        # Actual must never be silently discarded if the provider adds the field.
        if raw.get('actual') not in (None, ''):
            raise ValueError('Actual requires a verified results adapter')
        key = json.dumps([currency, ' '.join(title.split()).casefold(), timestamp.date().isoformat()],
                         ensure_ascii=False, separators=(',', ':'))
        events.append({'key': key, 'hash': digest(raw), 'title': title.strip(), 'currency': currency,
                       'impact': raw['impact'], 'timestamp': timestamp, 'date': timestamp.date(),
                       'forecast': raw['forecast'] or None, 'previous': raw['previous'] or None,
                       'raw': raw})
    families = Counter(event['key'] for event in events)
    keys = set()
    for event in events:
        ambiguous = families[event['key']] > 1
        if ambiguous:
            # Preserve repeated release rows (e.g. FF ADP period rows). The
            # timestamp is only a discriminator, never evidence of precision.
            event['key'] = json.dumps([*json.loads(event['key']), event['timestamp'].isoformat()],
                                      ensure_ascii=False, separators=(',', ':'))
        if event['key'] in keys:
            raise ValueError('Indistinguishable duplicate source rows; review input')
        keys.add(event['key'])
        event['quality'] = 'ambiguous-source' if ambiguous else 'provisional'
        event['id'] = uuid5(NAMESPACE_URL, f"{SOURCE}/{IDENTITY_VERSION}/{event['key']}")
    return acquired, events, digest(data)


def archive(conn, cache, now=None):
    acquired, events, payload_hash = normalize_cache(cache, now)
    source_url=cache.get('source_url',SOURCE_URL)
    if source_url not in (SOURCE_URL,NEXT_SOURCE_URL,LAST_SOURCE_URL,NEXT_HTML_SOURCE_URL):raise ValueError('Unknown calendar endpoint')
    # Caller owns the transaction; all records become visible together.
    conn.execute('select pg_advisory_xact_lock(87203942)')
    snapshot = conn.execute('''insert into calendar_source_snapshots
        (source_slug,source_url,acquired_at,payload_hash,raw_payload,event_count)
        values(%s,%s,%s,%s,%s,%s) on conflict do nothing returning id''',
        (SOURCE, source_url, acquired, payload_hash, Jsonb(cache['data']), len(events))).fetchone()
    duplicate = not snapshot
    if duplicate:
        snapshot = conn.execute('select id from calendar_source_snapshots where source_slug=%s and acquired_at=%s and payload_hash=%s', (SOURCE, acquired, payload_hash)).fetchone()
    snapshot_id, written = snapshot[0], 0
    # Immutable source acquisition must not have two conflicting payloads.
    variants = conn.execute('''select count(*) from calendar_source_snapshots
        where source_slug=%s and acquired_at=%s''', (SOURCE, acquired)).fetchone()[0]
    if variants != 1:
        raise ValueError('Conflicting payloads at the same source acquisition time')
    week_start = min(event['date'] for event in events)
    week_start -= timedelta(days=(week_start.weekday()+1)%7)
    if any(not week_start <= event['date'] < week_start+timedelta(days=7) for event in events):
        raise ValueError('Weekly export spans multiple provider weeks')
    for event in events:
        conn.execute('''insert into calendar_occurrences(id,source_slug,source_key,identity_version,identity_quality)
            values(%s,%s,%s,%s,%s) on conflict do nothing''',
            (event['id'], SOURCE, event['key'], IDENTITY_VERSION, event['quality']))
        conn.execute('insert into calendar_snapshot_members(snapshot_id,occurrence_id) values(%s,%s) on conflict do nothing', (snapshot_id,event['id']))
        # Do not suppress a later A->B->A revision; compare against its chronological predecessor.
        previous = conn.execute('''select content_hash from calendar_event_revisions
            where occurrence_id=%s and observed_at<=%s
            order by observed_at desc,available_at desc,id desc limit 1''',
            (event['id'], acquired)).fetchone()
        if previous and previous[0] == event['hash']:
            continue
        conn.execute('''insert into calendar_event_revisions
            (occurrence_id,snapshot_id,observed_at,content_hash,title,currency_code,impact,
             provider_timestamp,provider_local_date,timing_precision,forecast_text,previous_text,
             release_status,raw_payload)
            values(%s,%s,%s,%s,%s,%s,%s,%s,%s,'unverified',%s,%s,'unknown',%s)''',
            (event['id'],snapshot_id,acquired,event['hash'],event['title'],event['currency'],
             event['impact'],event['timestamp'],event['date'],event['forecast'],event['previous'],
             Jsonb(event['raw'])))
        written += 1
    conn.execute('update calendar_source_snapshots set provider_week_start=%s,membership_complete=true where id=%s', (week_start,snapshot_id))
    return {'events': len(events), 'revisions': written, 'duplicateSnapshot': duplicate,'weekStart':week_start.isoformat()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--cache', type=Path)
    mode.add_argument('--backfill-membership', action='store_true')
    args = parser.parse_args()
    with psycopg.connect(os.environ['DATABASE_URL']) as conn:
        if args.backfill_membership:
            rows = conn.execute('select acquired_at,raw_payload from calendar_source_snapshots where not membership_complete order by acquired_at').fetchall()
            for acquired, data in rows:
                archive(conn, {'fetched':acquired.timestamp(), 'data':data})
            result = {'backfilledSnapshots':len(rows)}
        else:
            result = archive(conn, json.loads(args.cache.read_text()))
    print(json.dumps(result))


if __name__ == '__main__':
    main()
