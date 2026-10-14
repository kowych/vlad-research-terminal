"""Bounded BLS CPI period evidence for existing USD Forex Factory occurrences.

BLS supplies only the explicit reporting month/release-day evidence. FF remains
calendar/expectation/Actual source. No inferred period and no backdated availability.
"""
import calendar
import hashlib
import re
from datetime import UTC, date, datetime
from html.parser import HTMLParser
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from zoneinfo import ZoneInfo
from email.utils import parsedate_to_datetime

SOURCE_URL='https://www.bls.gov/news.release/cpi.nr0.htm'
RULE='bls-cpi-period-v1'
TITLES=('CPI m/m','CPI y/y','Core CPI m/m')
MAX_BYTES=2_000_000
LOCK=87203943
INTERVAL=21600

class PeriodError(Exception):
    def __init__(self,code,retry_after=0):self.code=code;self.retry_after=retry_after

class Text(HTMLParser):
    def __init__(self):super().__init__();self.parts=[];self.hidden=0
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style'):self.hidden+=1
    def handle_endtag(self,tag):
        if tag in ('script','style') and self.hidden:self.hidden-=1
    def handle_data(self,data):
        if not self.hidden:self.parts.append(data)

def parse_page(raw,now):
    if not isinstance(raw,str) or len(raw.encode())>MAX_BYTES:raise PeriodError('period-payload-too-large')
    p=Text();p.feed(raw);text=' '.join(' '.join(p.parts).split())
    headings=list(re.finditer(r'CONSUMER PRICE INDEX\s*[-–]\s*([A-Z]+)\s+(20\d{2})\b',text,re.I))
    releases=list(re.finditer(r'8:30\s*a\.m\.\s*\(ET\)\s*(Monday|Tuesday|Wednesday|Thursday|Friday),\s*([A-Z]+)\s+(\d{1,2}),\s*(20\d{2})',text,re.I))
    if len(headings)!=1 or len(releases)!=1:raise PeriodError('period-schema-unverified')
    try:
        h=headings[0];month=datetime.strptime(h[1],'%B').month;year=int(h[2]);start=date(year,month,1);end=date(year,month,calendar.monthrange(year,month)[1])
        r=releases[0];release=datetime.strptime(f'{r[2]} {r[3]} {r[4]}','%B %d %Y').replace(hour=8,minute=30,tzinfo=ZoneInfo('America/New_York'))
    except ValueError:raise PeriodError('period-dates-unverified') from None
    if release.strftime('%A').lower()!=r[1].lower() or not 1<=(release.date()-end).days<=90 or release>now:raise PeriodError('period-dates-unverified')
    return {'published_at':release.astimezone(UTC),'period_start':start,'period_end':end,'label':start.strftime('%B %Y'),
      'excerpt':h[0]+' · '+r[0]}

def fetch_page():
    try:
        request=Request(SOURCE_URL,headers={'User-Agent':'MuklanovichResearch/1.0','Accept':'text/html'})
        with urlopen(request,timeout=25) as response:
            if response.status!=200 or response.geturl()!=SOURCE_URL:raise PeriodError('period-provider-http')
            raw=response.read(MAX_BYTES+1)
            if len(raw)>MAX_BYTES:raise PeriodError('period-payload-too-large')
            return raw.decode('utf-8')
    except PeriodError:raise
    except HTTPError as e:
        try:retry=max(0,int(e.headers.get('Retry-After',0)))
        except (ValueError,TypeError):
            try:retry=max(0,int((parsedate_to_datetime(e.headers.get('Retry-After'))-datetime.now(UTC)).total_seconds()))
            except (ValueError,TypeError,OverflowError):retry=0
        raise PeriodError('period-rate-limited' if e.code==429 else 'period-provider-http',retry) from None
    except Exception:raise PeriodError('period-provider-unavailable') from None

def candidates(conn):
    return conn.execute('''with known as(select distinct on(r.occurrence_id) r.* from calendar_event_revisions r
      join calendar_occurrences o on o.id=r.occurrence_id where o.source_slug='forex-factory'
      and r.available_at<=clock_timestamp() and r.observed_at<=clock_timestamp()
      order by r.occurrence_id,r.observed_at desc,r.available_at desc,r.id desc)
      select id,occurrence_id,title,provider_timestamp from known where currency_code='USD' and title=any(%s)
      and provider_timestamp<=clock_timestamp() and provider_timestamp>=clock_timestamp()-interval '45 days' ''',(list(TITLES),)).fetchall()

def archive(conn,raw):
    # Use the storage clock for acquisition/availability to avoid host/DB clock races.
    acquired=conn.execute('select clock_timestamp()').fetchone()[0];parsed=parse_page(raw,acquired)
    snapshot=conn.execute('''insert into calendar_period_source_snapshots(source_url,payload_hash,raw_payload,rule_version,published_at,period_start,period_end,acquired_at)
      values(%s,%s,%s,%s,%s,%s,%s,%s) on conflict(source_url,payload_hash,rule_version) do nothing returning id''',
      (SOURCE_URL,hashlib.sha256(raw.encode()).hexdigest(),raw,RULE,parsed['published_at'],parsed['period_start'],parsed['period_end'],acquired)).fetchone()
    if not snapshot:snapshot=conn.execute('select id from calendar_period_source_snapshots where source_url=%s and payload_hash=%s and rule_version=%s',(SOURCE_URL,hashlib.sha256(raw.encode()).hexdigest(),RULE)).fetchone()
    matches=[r for r in candidates(conn) if r[3].astimezone(ZoneInfo('America/New_York')).date()==parsed['published_at'].astimezone(ZoneInfo('America/New_York')).date()]
    linked=0
    for revision,occurrence,title,_ in matches:
        if sum(r[2]==title for r in matches)!=1:continue # ambiguous same-title/day identities cannot be linked
        inserted=conn.execute('''insert into calendar_release_period_evidence(occurrence_id,matched_revision_id,period_label,period_start,period_end,source_url,evidence_note,observed_at,source_snapshot_id,rule_version,available_at)
          values(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,clock_timestamp()) on conflict do nothing returning id''',
          (occurrence,revision,parsed['label'],parsed['period_start'],parsed['period_end'],SOURCE_URL,parsed['excerpt'],acquired,snapshot[0],RULE)).fetchone()
        linked+=bool(inserted)
    return {'linked':linked,'period':parsed['label'],'rule':RULE}

def refresh(conn,fetcher=fetch_page):
    if not conn.execute('select pg_try_advisory_lock(%s)',(LOCK,)).fetchone()[0]:return {'status':'busy'}
    try:
        if not candidates(conn):return {'status':'not-needed'} # no request without an eligible FF event
        state=conn.execute("select next_allowed_at<=clock_timestamp(),failure_count from calendar_period_refresh_state where source_slug='bls-cpi-period'").fetchone()
        if not state or not state[0]:return {'status':'cooldown'}
        conn.execute("update calendar_period_refresh_state set attempted_at=clock_timestamp(),next_allowed_at=clock_timestamp()+interval '6 hours' where source_slug='bls-cpi-period'")
        try:
            raw=fetcher()
            with conn.transaction():
                result=archive(conn,raw)
                conn.execute("update calendar_period_refresh_state set last_successful_check_at=clock_timestamp(),failure_count=0,error_code=null where source_slug='bls-cpi-period'")
            return result
        except Exception as e:
            code=e.code if isinstance(e,PeriodError) else 'period-archive-unavailable'
            delay=max(INTERVAL,min(86400,INTERVAL*2**min(state[1],3)),e.retry_after if isinstance(e,PeriodError) else 0)
            conn.execute("update calendar_period_refresh_state set failure_count=failure_count+1,error_code=%s,next_allowed_at=clock_timestamp()+make_interval(secs=>%s) where source_slug='bls-cpi-period'",(code,delay))
            return {'error':code}
    finally:conn.execute('select pg_advisory_unlock(%s)',(LOCK,))
