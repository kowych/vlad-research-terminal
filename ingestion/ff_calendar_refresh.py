"""Independent FF weekly calendar owner. No vault, market or AI dependencies.

Run --once for an owner-triggered due check. All entry points
share persisted cooldown and one PostgreSQL session lock. No force bypass.
"""
from __future__ import annotations
import argparse
import json
import os
import time
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import UUID, uuid4
import psycopg
from ff_calendar_import import archive, normalize_cache, SOURCE_URL, NEXT_SOURCE_URL, LAST_SOURCE_URL
from ff_calendar_results import fetch_results, fetch_results_page, parse_next_schedule, parse_page, archive_results, ResultsError

LOCK = 87203943
INTERVAL = 3600
MAX_BYTES = 2_000_000

class FeedError(Exception):
    def __init__(self, code, retry_after=0):
        self.code, self.retry_after = code, retry_after

def retry_seconds(value, now=None):
    now = now or datetime.now(UTC)
    try:
        seconds = int(value)
    except (ValueError, TypeError):
        try:
            seconds = int((parsedate_to_datetime(value)-now).total_seconds())
        except (ValueError, TypeError, OverflowError):
            return 0
    return max(0, seconds)

def fetch_feed(week='this'):
    # Fixed public endpoint, TLS verification, bounded response and timeout.
    if week not in ('this','next','last'):raise FeedError('invalid-week')
    url={'this':SOURCE_URL,'next':NEXT_SOURCE_URL,'last':LAST_SOURCE_URL}[week]
    request = Request(url, headers={'User-Agent':'MuklanovichResearch/1.0', 'Accept':'application/json'})
    try:
        with urlopen(request, timeout=25) as response:
            if response.status != 200:
                raise FeedError('provider-http')
            raw = response.read(MAX_BYTES+1)
            if len(raw)>MAX_BYTES:
                raise FeedError('payload-too-large')
            data = json.loads(raw)
            return {'fetched':datetime.now(UTC).timestamp(), 'data':data,'source_url':url}
    except HTTPError as error:
        raise FeedError('rate-limited' if error.code==429 else 'provider-http-'+str(error.code), retry_seconds(error.headers.get('Retry-After'))) from None
    except FeedError:
        raise
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise FeedError('invalid-payload') from None
    except Exception:
        raise FeedError('provider-unavailable') from None

def enqueue(conn):
    job_id = uuid4()
    row = conn.execute("""update calendar_refresh_state set job_id=%s,status='queued',attempted_at=clock_timestamp(),
        updated_at=clock_timestamp(),next_allowed_at=clock_timestamp()+interval '1 hour',error_code=null
        where source_slug='forex-factory' and next_allowed_at<=clock_timestamp()
        and (status not in ('queued','running') or updated_at<clock_timestamp()-interval '2 minutes') returning job_id""", (job_id,)).fetchone()
    return row[0] if row else None

def full_week_fetchers(now=None):
    """Resolve FF Sunday rollover against the unchanged Warsaw UI week."""
    now=now or datetime.now(UTC)
    day=now.astimezone(ZoneInfo('Europe/Warsaw')).date()
    current=day-timedelta(days=day.weekday()+1)
    upcoming=current+timedelta(days=7)
    state={}
    def week(cache):
        # An empty export supplies no week identity. Do not invent coverage or
        # infer that the market has no scheduled events from this response.
        if cache.get('data')==[]:raise FeedError('week-export-empty-unconfirmed')
        _,events,_=normalize_cache(cache)
        first=min(e['date'] for e in events)
        return first-timedelta(days=(first.weekday()+1)%7)
    def first():
        cache=fetch_feed()
        observed=week(cache)
        if observed not in (current,upcoming):raise FeedError('unexpected-calendar-week')
        state['other']='last' if observed==upcoming else 'next'
        state['expected']=current if observed==upcoming else upcoming
        return cache
    def second():
        try:cache=fetch_feed(state['other'])
        except FeedError as error:
            # The known absent JSON export only. No retry, 403/429 bypass or
            # fallback to another source; reuse this HTML for release results.
            if state['other']!='next' or error.code!='provider-http-404':raise
            page=fetch_results_page('next')
            cache=parse_next_schedule(page['page'],page['acquired_at'],state['expected'].isoformat())
            state['htmlResults']={'acquired_at':page['acquired_at'],'source_url':page['source_url'],'events':parse_page(page['page'],page['acquired_at'])}
        if week(cache)!=state['expected']:raise FeedError('unexpected-calendar-week')
        return cache
    return first,second,lambda:state['htmlResults'] if 'htmlResults' in state else fetch_results(state['other'])

def run(conn, job_id, fetcher=fetch_feed, results_fetcher=None, period_fetcher=None,next_fetcher=None,next_results_fetcher=None):
    if not conn.execute('select pg_try_advisory_lock(%s)', (LOCK,)).fetchone()[0]:
        return 'busy'
    try:
        row = conn.execute("""update calendar_refresh_state set status='running',updated_at=clock_timestamp()
            where source_slug='forex-factory' and job_id=%s and status='queued' returning failure_count""", (job_id,)).fetchone()
        if not row:
            return 'skipped'
        try:
            cache = fetcher()
            # Archive and success health publish together, never erase last-good.
            with conn.transaction():
                result = archive(conn, cache)
                conn.execute("""update calendar_refresh_state set status='succeeded',updated_at=clock_timestamp(),
                    last_successful_check_at=%s,next_allowed_at=clock_timestamp()+interval '1 hour',failure_count=0,error_code=null
                    where source_slug='forex-factory' and job_id=%s""", (datetime.fromtimestamp(cache['fetched'],UTC),job_id))
            if results_fetcher is not None:
                try:
                    batch=results_fetcher()
                    with conn.transaction():
                        result['releaseResults']=archive_results(conn,batch)
                        conn.execute("""update calendar_refresh_state set results_checked_at=clock_timestamp(),
                            results_successful_check_at=%s,results_error_code=null,results_failure_count=0 where source_slug='forex-factory' and job_id=%s""",(batch['acquired_at'],job_id))
                except Exception as error:
                    code=error.code if isinstance(error,ResultsError) else 'results-archive-unavailable'
                    failures=conn.execute("select results_failure_count from calendar_refresh_state where source_slug='forex-factory'").fetchone()[0]
                    delay=max(INTERVAL,min(86400,INTERVAL*2**min(failures,5)),error.retry_after if isinstance(error,ResultsError) else 0)
                    conn.execute("""update calendar_refresh_state set results_checked_at=clock_timestamp(),results_error_code=%s,
                        results_failure_count=results_failure_count+1,next_allowed_at=greatest(next_allowed_at,clock_timestamp()+make_interval(secs=>%s))
                        where source_slug='forex-factory' and job_id=%s""",(code,delay,job_id))
                    result['resultsError']=code
            if period_fetcher is not None:
                from ff_calendar_cpi_period import refresh
                try:result['periodEvidence']=refresh(conn,period_fetcher)
                except Exception:result['periodEvidence']={'error':'period-archive-unavailable'}
            if next_fetcher is not None:
                try:
                    with conn.transaction():result['nextWeek']=archive(conn,next_fetcher())
                except Exception as error:
                    code=error.code if isinstance(error,(FeedError,ResultsError)) else 'invalid-payload' if isinstance(error,(ValueError,KeyError,TypeError)) else 'archive-unavailable'
                    result['nextWeekError']='next-week-'+code
            if next_results_fetcher is not None and 'nextWeekError' not in result:
                try:
                    with conn.transaction():result['nextWeekResults']=archive_results(conn,next_results_fetcher())
                except Exception as error:
                    result['nextWeekError']='next-week-'+(error.code if isinstance(error,ResultsError) else 'results-archive-unavailable')
            return result
        except Exception as error:
            code = error.code if isinstance(error,FeedError) else 'invalid-payload' if isinstance(error,(ValueError,KeyError,TypeError)) else 'archive-unavailable'
            delay = max(INTERVAL, min(86400, INTERVAL*2**min(row[0],5)), error.retry_after if isinstance(error,FeedError) else 0)
            conn.execute("""update calendar_refresh_state set status='failed',updated_at=clock_timestamp(),
                failure_count=failure_count+1,error_code=%s,next_allowed_at=clock_timestamp()+make_interval(secs=>%s)
                where source_slug='forex-factory' and job_id=%s""", (code,delay,job_id))
            return {'error':code}
    finally:
        conn.execute('select pg_advisory_unlock(%s)', (LOCK,))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--once',action='store_true')
    # Unattended collection is disabled; this worker is owner-triggered only.
    parser.set_defaults(watch=False)
    parser.add_argument('--full-weeks',action='store_true')
    mode.add_argument('--job-id',type=UUID)
    args=parser.parse_args()
    while True:
        try:
            with psycopg.connect(os.environ['DATABASE_URL'],autocommit=True) as conn:
                job_id=args.job_id or enqueue(conn)
                from ff_calendar_cpi_period import fetch_page
                first,second,second_results=full_week_fetchers() if args.full_weeks else (fetch_feed,None,None)
                result=run(conn,job_id,fetcher=first,results_fetcher=fetch_results,period_fetcher=fetch_page,
                    next_fetcher=second,next_results_fetcher=second_results) if job_id else {'status':'cooldown-or-busy'}
                if job_id or not args.watch:
                    print(json.dumps(result),flush=True)
                if not args.watch and isinstance(result,dict) and 'error' in result:
                    raise SystemExit(1)
        except Exception:
            print(json.dumps({'error':'database-or-worker-unavailable'}),flush=True)
            if not args.watch:
                raise SystemExit(1) from None
        if not args.watch:
            break
        time.sleep(60)

if __name__=='__main__':
    main()
