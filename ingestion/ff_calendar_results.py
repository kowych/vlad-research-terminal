"""FF page results enrich existing occurrences only. No scripts are evaluated.

A scheduled timestamp is not a verified publication time. Reference periods
remain unknown; no surprise/directional scoring is introduced here.
"""
from __future__ import annotations
import json
import re
from datetime import UTC, datetime, date, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from decimal import Decimal
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from email.utils import parsedate_to_datetime
from psycopg.types.json import Jsonb
from ff_calendar_import import digest, normalize_cache, NEXT_HTML_SOURCE_URL

PAGE_URL='https://www.forexfactory.com/calendar?week=this'
MAX_BYTES=2_000_000
# One reviewed contract shared with the TypeScript readers; exact currency/title identity.
from pathlib import Path
CONTRACT=json.loads((Path(__file__).resolve().parents[1]/'data/calendar-result-contracts.json').read_text())
VERSION=CONTRACT['version']
MEASURES={(e['currency'],e['title']):(e['unit'],e['measure']) for e in CONTRACT['entries']}

class ResultsError(Exception):
    def __init__(self,code,retry_after=0):self.code=code;self.retry_after=retry_after

def page_days(page):
    """Decode the embedded JSON only; never execute page scripts."""
    if len(page.encode())>MAX_BYTES:raise ResultsError('results-payload-too-large')
    markers=list(re.finditer(r'window\.calendarComponentStates\[\d+\]\s*=\s*\{\s*days:\s*',page))
    if not markers:raise ResultsError('results-schema-unavailable')
    for marker in markers:
        try:days,_=json.JSONDecoder().raw_decode(page[marker.end():])
        except (ValueError,TypeError):raise ResultsError('results-schema-unavailable') from None
        if not isinstance(days,list) or not 1<=len(days)<=7:raise ResultsError('results-schema-unavailable')
        yield days

def parse_page(page,acquired_at):
    found={}
    for days in page_days(page):
        for day in days:
            if not isinstance(day,dict) or not isinstance(day.get('events'),list):raise ResultsError('results-schema-unavailable')
            for event in day['events']:
                if not isinstance(event,dict):raise ResultsError('results-schema-unavailable')
                if (event.get('currency'),event.get('name')) not in MEASURES:continue
                event_id=event.get('id');timestamp=event.get('dateline')
                if isinstance(event_id,bool) or not isinstance(event_id,int) or event_id<=0:raise ResultsError('results-schema-unavailable')
                if isinstance(timestamp,bool) or not isinstance(timestamp,int):raise ResultsError('results-schema-unavailable')
                if abs(timestamp-acquired_at.timestamp())>15*86400:raise ResultsError('results-wrong-week')
                raw={key:event.get(key) for key in ['id','name','currency','dateline','actual','forecast','previous','revision','timeMasked','leaked']}
                if any(not isinstance(raw[key],str) or len(raw[key])>500 for key in ['name','currency','actual','forecast','previous','revision']):raise ResultsError('results-schema-unavailable')
                if any(not isinstance(raw[key],bool) for key in ['timeMasked','leaked']):raise ResultsError('results-schema-unavailable')
                if event_id in found and found[event_id]!=raw:raise ResultsError('results-conflicting-rows')
                found[event_id]=raw
                if len(found)>2000:raise ResultsError('results-payload-too-large')
    if not found:raise ResultsError('results-empty-coverage')
    return list(found.values())

def parse_next_schedule(page,acquired_at,expected_week):
    """Full next-week schedule, independent of the narrower results contracts."""
    zones=set(re.findall(r"\btimezone_name:\s*'([^']+)'",page))
    if len(zones)!=1:raise ResultsError('schedule-timezone-unavailable')
    try:display_zone=ZoneInfo(zones.pop())
    except (ValueError,ZoneInfoNotFoundError):raise ResultsError('schedule-timezone-unavailable') from None
    start=date.fromisoformat(expected_week)
    if start.weekday()!=6:raise ResultsError('schedule-wrong-week')
    found=None
    for days in page_days(page):
        if len(days)!=7:raise ResultsError('schedule-incomplete-week')
        block={}
        for offset,day in enumerate(days):
            if not isinstance(day,dict) or type(day.get('dateline')) is not int or not isinstance(day.get('events'),list):raise ResultsError('schedule-schema-unavailable')
            local_day=datetime.fromtimestamp(day['dateline'],display_zone).date()
            if local_day!=start+timedelta(days=offset):raise ResultsError('schedule-wrong-week')
            for event in day['events']:
                if not isinstance(event,dict) or type(event.get('id')) is not int or event['id']<=0 or type(event.get('dateline')) is not int:raise ResultsError('schedule-schema-unavailable')
                if any(not isinstance(event.get(k),str) or len(event[k])>500 for k in ('name','currency','forecast','previous','actual')) or not event['name'].strip():raise ResultsError('schedule-schema-unavailable')
                if any(type(event.get(k)) is not bool for k in ('timeMasked','leaked')):raise ResultsError('schedule-schema-unavailable')
                impact={'high':'High','medium':'Medium','low':'Low','holiday':'Holiday'}.get(event.get('impactName'))
                if not impact:raise ResultsError('schedule-impact-unavailable')
                instant=datetime.fromtimestamp(event['dateline'],UTC)
                if instant.astimezone(display_zone).date()!=local_day:raise ResultsError('schedule-day-mismatch')
                # Match the JSON export's Eastern local-day identity, also used
                # by the existing CPI binding. Epoch time is never browser time.
                provider_time=instant.astimezone(ZoneInfo('America/New_York'))
                if not start<=provider_time.date()<start+timedelta(days=7):raise ResultsError('schedule-wrong-week')
                raw={'title':event['name'],'country':event['currency'],'date':provider_time.isoformat(),
                     'impact':impact,'forecast':event['forecast'],'previous':event['previous'],'actual':event['actual'],
                     'providerEventId':event['id'],'timeMasked':event['timeMasked'],'leaked':event['leaked'],
                     'displayTimezone':display_zone.key}
                if event['id'] in block:raise ResultsError('schedule-conflicting-rows')
                block[event['id']]=raw
                if len(block)>2000:raise ResultsError('results-payload-too-large')
        if found is not None and found!=block:raise ResultsError('schedule-conflicting-components')
        found=block
    if not found:raise ResultsError('schedule-empty-unconfirmed')
    cache={'fetched':acquired_at.timestamp(),'source_url':NEXT_HTML_SOURCE_URL,'data':list(found.values())}
    # Keep existing validation, actual-admission and duplicate-identity guards.
    # Masked times remain explicitly unverified.
    normalize_cache(cache,acquired_at)
    return cache

def numeric_actual(text,unit):
    pattern={'percent':r'([+-]?\d+(?:\.\d+)?)%', 'thousands':r'([+-]?\d+(?:\.\d+)?)K',
      'millions':r'([+-]?\d+(?:\.\d+)?)M','index':r'([+-]?\d+(?:\.\d+)?)'}[unit]
    match=re.fullmatch(pattern,text.strip())
    if not match:raise ResultsError('results-unit-unverified')
    return Decimal(match[1])

def fetch_results_page(week='this'):
    if week not in ('this','next','last'):raise ResultsError('results-invalid-week')
    url=PAGE_URL.replace('week=this','week='+week)
    request=Request(url,headers={'User-Agent':'MuklanovichResearch/1.0','Accept':'text/html'})
    try:
        with urlopen(request,timeout=25) as response:
            if response.status!=200:raise ResultsError('results-provider-http')
            raw=response.read(MAX_BYTES+1)
            if len(raw)>MAX_BYTES:raise ResultsError('results-payload-too-large')
            acquired=datetime.now(UTC)
            return {'acquired_at':acquired,'source_url':url,'page':raw.decode('utf-8')}
    except ResultsError:raise
    except HTTPError as error:
        retry=error.headers.get('Retry-After')
        try:seconds=int(retry)
        except (ValueError,TypeError):
            try:seconds=int((parsedate_to_datetime(retry)-datetime.now(UTC)).total_seconds())
            except (ValueError,TypeError,OverflowError):seconds=0
        raise ResultsError('results-rate-limited' if error.code==429 else 'results-provider-http-'+str(error.code),max(0,seconds)) from None
    except Exception:raise ResultsError('results-provider-unavailable') from None

def fetch_results(week='this'):
    page=fetch_results_page(week)
    return {'acquired_at':page['acquired_at'],'source_url':page['source_url'],'events':parse_page(page['page'],page['acquired_at'])}

def archive_results(conn,batch,now=None):
    now=now or datetime.now(UTC)
    acquired=batch['acquired_at'];events=batch['events'];source_url=batch['source_url']
    if acquired.tzinfo is None or acquired>now or source_url not in tuple(PAGE_URL.replace('week=this','week='+w) for w in ('this','next','last')) or not events:raise ResultsError('results-invalid-batch')
    # Shared archive lock serializes occurrence/revision changes and result binding.
    conn.execute('select pg_advisory_xact_lock(87203942)')
    payload_hash=digest(events)
    row=conn.execute("""insert into calendar_result_source_snapshots(source_url,acquired_at,payload_hash,raw_payload)
      values(%s,%s,%s,%s) on conflict do nothing returning id""",(source_url,acquired,payload_hash,Jsonb(events))).fetchone()
    if not row:return {'results':0,'duplicateSnapshot':True,'unmatched':0}
    if conn.execute('select count(*) from calendar_result_source_snapshots where source_url=%s and acquired_at=%s',(source_url,acquired)).fetchone()[0]!=1:
        raise ResultsError('results-conflicting-acquisition')
    snapshot_id=row[0];written=unmatched=0
    for event in events:
        if not event['actual'] or event['timeMasked'] or event['leaked'] or event['dateline']>acquired.timestamp():continue
        contract=MEASURES.get((event['currency'],event['name']))
        if contract is None:continue
        unit,measure=contract
        try:value=numeric_actual(event['actual'],unit)
        except ResultsError:continue # Unsupported formats cannot become a numeric result.
        scheduled=datetime.fromtimestamp(event['dateline'],UTC)
        matches=conn.execute("""with latest as (
          select distinct on (r.occurrence_id) r.*,o.identity_quality from calendar_event_revisions r
          join calendar_occurrences o on o.id=r.occurrence_id where o.source_slug='forex-factory'
          and r.observed_at<=%s and r.available_at<=%s order by r.occurrence_id,r.observed_at desc,r.available_at desc,r.id desc)
          select occurrence_id,id from latest where currency_code=%s and title=%s and provider_timestamp=%s
          and identity_quality='provisional'""",(acquired,acquired,event['currency'],event['name'],scheduled)).fetchall()
        if len(matches)!=1:unmatched+=1;continue
        occurrence_id,revision_id=matches[0]
        binding=conn.execute('select occurrence_id from calendar_result_event_links where provider_event_id=%s',(str(event['id']),)).fetchone()
        existing=conn.execute('select provider_event_id from calendar_result_event_links where occurrence_id=%s',(occurrence_id,)).fetchone()
        if (binding and binding[0]!=occurrence_id) or (existing and existing[0]!=str(event['id'])):unmatched+=1;continue
        conn.execute('insert into calendar_result_event_links(occurrence_id,provider_event_id) values(%s,%s) on conflict do nothing',(occurrence_id,str(event['id'])))
        previous=conn.execute('select content_hash,forecast_revision_id from calendar_event_results where occurrence_id=%s order by observed_at desc,available_at desc,id desc limit 1',(occurrence_id,)).fetchone()
        content_hash=digest(event)
        if previous and previous[0]==content_hash:continue
        if previous:forecast_id=previous[1]
        else:
            baseline=conn.execute("""select id from calendar_event_revisions where occurrence_id=%s and observed_at<%s and available_at<%s
              order by observed_at desc,available_at desc,id desc limit 1""",(occurrence_id,scheduled,scheduled)).fetchone()
            forecast_id=baseline[0] if baseline else None
        conn.execute("""insert into calendar_event_results(occurrence_id,matched_revision_id,forecast_revision_id,snapshot_id,provider_event_id,
          observed_at,content_hash,actual_text,actual_numeric,unit,measure,reported_forecast_text,reported_previous_text,revised_previous_text,raw_payload)
          values(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
          (occurrence_id,revision_id,forecast_id,snapshot_id,str(event['id']),acquired,content_hash,event['actual'],value,unit,measure,
           event['forecast'] or None,event['previous'] or None,event['revision'] or None,Jsonb(event)))
        written+=1
    return {'results':written,'duplicateSnapshot':False,'unmatched':unmatched}
