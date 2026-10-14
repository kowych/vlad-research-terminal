"""Import bounded case/occurrence reviews from retained metadata, no acquisition.

Each occurrence snapshot retains its own attributed claims and exact inputs.
Unknown actors/dates stay unknown; same-case membership is never a merge rule.
"""
import argparse
import hashlib
import json
import os
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
import psycopg
from psycopg.rows import dict_row

def canonicalize_url(value):
    # Match retained RSS identity; resolving a URL never fetches its content.
    p=urlsplit(value)
    if p.scheme!='https' or not p.hostname or p.username or p.password or p.port not in (None,443):raise ValueError('Invalid evidence URL')
    query=urlencode([(k,v) for k,v in parse_qsl(p.query,keep_blank_values=True) if not k.lower().startswith('utm_')])
    return urlunsplit((p.scheme,p.netloc.lower(),p.path.rstrip('/') or '/',query,''))

def text(value, limit):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError('Invalid bounded review text')
    return value.strip()

def keys(obj, required, optional=()):
    if not isinstance(obj, dict) or not set(required) <= set(obj) or set(obj) - set(required) - set(optional):
        raise ValueError('Invalid case review fields')

def slug(value):
    if not isinstance(value, str) or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', value) or len(value) > 180:
        raise ValueError('Invalid stable key')
    return value

def country(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Z]{2}', value):
        raise ValueError('Invalid country code')

def validate(batch):
    keys(batch, ['schemaVersion', 'reviewer', 'cases', 'occurrences'])
    if batch['schemaVersion'] != 1:
        raise ValueError('Unsupported case review version')
    text(batch['reviewer'], 100)
    if not isinstance(batch['cases'], list) or not 1 <= len(batch['cases']) <= 10:
        raise ValueError('Review 1–10 cases')
    if not isinstance(batch['occurrences'], list) or not 1 <= len(batch['occurrences']) <= 50:
        raise ValueError('Review 1–50 occurrences')
    case_keys = set()
    for case in batch['cases']:
        keys(case, ['slug', 'title', 'description', 'countries', 'status'])
        key = slug(case['slug'])
        if key in case_keys:
            raise ValueError('Duplicate case key')
        case_keys.add(key)
        text(case['title'], 160); text(case['description'], 1000)
        if case['status'] not in ('open', 'closed') or not isinstance(case['countries'], list) or not 1 <= len(case['countries']) <= 10:
            raise ValueError('Invalid case scope')
        for code in case['countries']:
            country(code)
    occurrence_keys = set()
    for event in batch['occurrences']:
        keys(event, ['key', 'title', 'summary', 'actionType', 'phase', 'date', 'channel', 'cases', 'claims', 'roles'], ['correctionReason'])
        key = slug(event['key'])
        if key in occurrence_keys:
            raise ValueError('Duplicate occurrence key')
        occurrence_keys.add(key)
        text(event['title'], 240); text(event['summary'], 1200); text(event['actionType'], 100); text(event['phase'], 80)
        # This bounded case review cannot independently promote a global Essential alert.
        if event['channel'] != 'context':
            raise ValueError('Case review admission is Context only; Essential belongs to the shared editorial selector')
        if not isinstance(event['cases'], list) or not event['cases'] or set(event['cases']) - case_keys:
            raise ValueError('Unknown case membership')
        keys(event['date'], ['precision', 'day', 'basis'])
        text(event['date']['basis'], 300)
        if event['date']['precision'] == 'date':
            date.fromisoformat(event['date']['day'])
        elif event['date']['precision'] != 'unknown' or event['date']['day'] is not None:
            raise ValueError('Unknown occurrence time cannot have an invented day')
        if not isinstance(event['claims'], list) or not 1 <= len(event['claims']) <= 12:
            raise ValueError('Review 1–12 attributed claims')
        claim_keys = {slug(c.get('key')) for c in event['claims'] if isinstance(c, dict)}
        if len(claim_keys) != len(event['claims']):
            raise ValueError('Duplicate/invalid claim key')
        for claim in event['claims']:
            keys(claim, ['key', 'speaker', 'text', 'state'], ['contradicts','articleIds','articleUrls'])
            if ('articleIds' in claim)==('articleUrls' in claim):raise ValueError('Use one evidence identity type')
            text(claim['speaker'], 200); text(claim['text'], 1200)
            if claim['state'] not in ('reported', 'contested', 'corrected', 'retracted'):
                raise ValueError('Unsupported claim state; no independent corroboration is inferred')
            if claim['state'] in ('corrected', 'retracted'):
                text(event.get('correctionReason'), 500)
            if claim.get('contradicts') and (claim['contradicts'] not in claim_keys or claim['contradicts'] == claim['key']):
                raise ValueError('Invalid contradictory claim reference')
            if claim['state'] == 'contested' and not claim.get('contradicts'):
                raise ValueError('Contested claim needs the retained contrary proposition')
            references=claim.get('articleIds',claim.get('articleUrls'))
            if not isinstance(references,list) or not 1<=len(references)<=5:raise ValueError('Claim evidence required')
            for reference in references:
                if 'articleIds' in claim:
                    if not isinstance(reference,str) or not re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}',reference):raise ValueError('Invalid retained article ID')
                elif not isinstance(reference,str) or not reference.startswith('https://') or len(reference)>2000:
                    raise ValueError('Invalid retained evidence URL')
                else:canonicalize_url(reference)

        if not isinstance(event['roles'], list) or len(event['roles']) > 15:
            raise ValueError('Invalid occurrence roles')
        for role in event['roles']:
            keys(role, ['role', 'label', 'claimKey'], ['country', 'entitySlug'])
            if role['role'] not in ('actor', 'target', 'location', 'claimant', 'affected', 'policy-area') or role['claimKey'] not in claim_keys:
                raise ValueError('Role requires a supported claim')
            text(role['label'], 200)
            if role.get('country'):
                country(role['country'])
            if role.get('entitySlug'):
                slug(role['entitySlug'])
    return batch

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

def iso(value):
    return value.isoformat() if value else None

def run(database_url, batch, pipeline_locked=False):
    validate(batch)
    with psycopg.connect(database_url, row_factory=dict_row) as db:
        if not pipeline_locked:db.execute("select pg_advisory_xact_lock(hashtextextended('news-pipeline',0))")
        countries = {r['iso2'] for r in db.execute('select iso2 from countries')}
        batch=json.loads(json.dumps(batch)) # Resolve references without mutating the caller's batch.
        for event in batch['occurrences']:
            for claim in event['claims']:
                if 'articleUrls' in claim:
                    ids=[]
                    for url in claim.pop('articleUrls'):
                        matches=db.execute('select a.id from news_articles a join raw_documents r on r.id=a.raw_document_id where r.canonical_url=%s',(canonicalize_url(url),)).fetchall()
                        if len(matches)!=1:raise ValueError('Retained URL must resolve to one existing article')
                        ids.append(str(matches[0]['id']))
                    claim['articleIds']=sorted(set(ids))
        for case in batch['cases']:
            if set(case['countries']) - countries:
                raise ValueError('Country is not in the existing registry')
            db.execute('insert into news_cases(slug) values(%s) on conflict(slug) do nothing', (case['slug'],))
            case_id = db.execute('select id from news_cases where slug=%s', (case['slug'],)).fetchone()['id']
            payload = {k: case[k] for k in ('title', 'description', 'countries', 'status')}
            db.execute('insert into news_case_revisions(case_id,fingerprint,reviewer,payload) values(%s,%s,%s,%s::jsonb) on conflict(fingerprint) do nothing',
                       (case_id, digest({'caseId': str(case_id), 'payload': payload, 'reviewer': batch['reviewer']}), batch['reviewer'], json.dumps(payload)))
        for event in batch['occurrences']:
            article_ids = sorted({a for c in event['claims'] for a in c['articleIds']})
            rows = db.execute('''select a.id,a.headline,a.summary,a.published_at,a.normalized_at,a.current_revision_id,
              raw.id raw_id,raw.original_url,raw.retrieved_at,raw.feed_id,s.id source_id,s.name source,s.source_type,
              rv.headline revision_title,rv.summary revision_summary,rv.published_at revision_published_at,rv.known_at,rv.date_quality,
              er.id editorial_review_id,er.payload editorial_payload,er.checked_at editorial_known_at
              from news_articles a join raw_documents raw on raw.id=a.raw_document_id join sources s on s.id=raw.source_id
              left join news_item_revisions rv on rv.id=a.current_revision_id
              left join lateral(select id,payload,checked_at from news_editorial_reviews where article_id=a.id
                order by checked_at desc,id desc limit 1) er on true
              where a.id=any(%s::uuid[]) and a.review_status<>'rejected' ''', (article_ids,)).fetchall()
            if len(rows) != len(article_ids):
                raise ValueError('Claim references unavailable retained evidence')
            evidence = []
            for r in rows:
                if not r['original_url'].startswith(('https://', 'http://')):
                    raise ValueError('Invalid retained citation')
                evidence.append({'articleId': str(r['id']), 'rawId': str(r['raw_id']), 'sourceId': str(r['source_id']),
                                 'source': r['source'], 'sourceType': r['source_type'], 'url': r['original_url'],
                                 'title': r['revision_title'] or r['headline'], 'summary': r['revision_summary'] if r['current_revision_id'] else r['summary'],
                                 'publishedAt': iso(r['revision_published_at'] if r['current_revision_id'] else r['published_at']),
                                 'retrievedAt': iso(r['retrieved_at']), 'normalizedAt': iso(r['normalized_at']),
                                 'revisionId': str(r['current_revision_id']) if r['current_revision_id'] else None,
                                 'reviewId': None, 'feedId': str(r['feed_id']) if r['feed_id'] else None,
                                 'dateQuality': r['date_quality'] or 'legacy_unverified',
                                 'knownAt': iso(r['known_at'] or r['normalized_at']),
                                 'basis': 'item-revision' if r['current_revision_id'] else 'legacy-snapshot'})
                if r['editorial_review_id']:
                    # Freeze exact reviewed facts as well as the retained publisher
                    # input. Later review corrections cannot change this snapshot.
                    reviewed = r['editorial_payload']
                    evidence[-1].update(reviewId=str(r['editorial_review_id']),
                        title=reviewed['title'], summary=reviewed['brief'],
                        url=reviewed['citationUrl'], knownAt=iso(r['editorial_known_at']),
                        basis='editorial-review')
            evidence.sort(key=lambda item: item['articleId'])
            threads = [str(r['thread_id']) for r in db.execute('''select distinct tc.thread_id from news_event_articles ea
              join news_event_clusters c on c.id=ea.event_id join news_event_thread_clusters tc on tc.cluster_id=c.id
              where ea.article_id=any(%s::uuid[]) and c.status='open' order by tc.thread_id''', (article_ids,))]
            candidates = db.execute('''select id from news_occurrences where identity_key=%s
              union select occurrence_id id from news_occurrence_reviews where payload->>'reviewKey'=%s''',
              ('review:' + event['key'], event['key'])).fetchall()
            if len(candidates) > 1:
                raise ValueError('Ambiguous reviewed stable key')
            old = candidates[0] if candidates else None
            mapped = {r['occurrence_id'] for r in db.execute('select occurrence_id from news_occurrence_legacy_links where thread_id=any(%s::uuid[])', (threads,))}
            if len(mapped) > 1 or (old and mapped and old['id'] not in mapped):
                raise ValueError('Ambiguous existing occurrence mapping; merge review is deferred')
            if old:
                occurrence_id = old['id']
            elif mapped:
                occurrence_id = next(iter(mapped))
            else:
                occurrence_id = db.execute('insert into news_occurrences(identity_key) values(%s) returning id', ('review:' + event['key'],)).fetchone()['id']
            for thread in threads:
                db.execute('insert into news_occurrence_legacy_links(occurrence_id,thread_id) values(%s,%s) on conflict(thread_id) do nothing', (occurrence_id, thread))
            roles = []
            for original_role in event['roles']:
                role = dict(original_role)
                if role.get('country') and role['country'] not in countries:
                    raise ValueError('Role country is not registered')
                if role.get('entitySlug'):
                    entity = db.execute('select id from news_entities where slug=%s', (role.pop('entitySlug'),)).fetchone()
                    if not entity:
                        raise ValueError('Role must reuse an existing entity')
                    role['entityId'] = str(entity['id'])
                roles.append(role)
            states = {c['state'] for c in event['claims']}
            published = sorted(e['publishedAt'] for e in evidence if e['publishedAt'])
            payload = {'reviewKey': event['key'], 'title': event['title'], 'summary': event['summary'], 'actionType': event['actionType'], 'phase': event['phase'],
                       'date': event['date'], 'reportedAt': published[0] if published else None, 'channel': event['channel'],
                       'state': next((s for s in ('retracted', 'contested', 'corrected', 'reported') if s in states), 'reported'),
                       'caseSlugs': event['cases'], 'countries': sorted({r['country'] for r in roles if r.get('country')}),
                       'roles': roles, 'claims': event['claims'], 'evidence': evidence, 'legacyThreadIds': threads, 'reviewed': True}
            if event.get('correctionReason'):
                payload['correctionReason'] = event['correctionReason']
            db.execute('insert into news_occurrence_reviews(occurrence_id,fingerprint,reviewer,payload) values(%s,%s,%s,%s::jsonb) on conflict(fingerprint) do nothing',
                       (occurrence_id, digest({'occurrenceId': str(occurrence_id), 'payload': payload, 'reviewer': batch['reviewer'], 'correctionReason': event.get('correctionReason')}), batch['reviewer'], json.dumps(payload)))
    print('Retained case review imported; knowledge time is now. No providers contacted.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file', type=Path);parser.add_argument('--pipeline-locked',action='store_true',help='Internal: coordinator holds the pipeline lock')
    args = parser.parse_args()
    if args.file.stat().st_size > 128000:
        raise ValueError('Case review exceeds 128KB')
    run(os.environ['DATABASE_URL'], json.loads(args.file.read_text()),args.pipeline_locked)
