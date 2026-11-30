"""Owner SMA acquisition only. Bounded latest windows, no backfill or detectors.

The shared TypeScript calculator supplies the exact missing-input plan. Existing
Twelve Data credential, shared throttle, job allowance and credit cap are reused.
"""
from __future__ import annotations
import argparse
import json
import os
import re
from hashlib import sha256
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from datetime import datetime, timezone, timedelta
from pathlib import Path
from uuid import UUID, uuid4
import psycopg
from psycopg.types.json import Jsonb
from price_location import normalise, store
from market_catalog import deploy

ROOT=Path(__file__).resolve().parents[1]
SOURCES=json.loads((ROOT/'data/daily-sma-sources.json').read_text())
CATALOG=json.loads((ROOT/'data/market-catalog.json').read_text())
DAILY_IDS=set(json.loads((ROOT/'data/daily-scope.json').read_text())['instrumentIds'])
SERIES={s['id']:s for s in CATALOG['series']}
UTC=timezone.utc

def configured_input_keys():
    deferred=SOURCES.get('deferredInputs',{})
    return [s['id']+':'+tf for s in SOURCES['instruments'] if s['id'] in DAILY_IDS
            for tf in s['series'] if s['id']+':'+tf not in deferred]

def input_plan(keys):
    if len(keys)!=len(set(keys)):raise ValueError('Duplicate SMA input')
    scope={s['id']+':'+tf:(s,tf) for s in SOURCES['instruments'] if s['id'] in DAILY_IDS for tf in s['series']}
    if any(key not in scope for key in keys):raise ValueError('Unknown SMA input')
    if any(key in SOURCES.get('deferredInputs',{}) for key in keys):raise ValueError('Deferred SMA input')
    return [scope[key] for key in keys]

# GET /time_series only. Request timezone applies to intraday, NOT D1.
# Source/session identities and the common SMA calculator remain unchanged.
UTC_ZONES={'UTC','Etc/UTC','GMT','Etc/GMT'}
INTERVALS={'1min','5min','15min','30min','45min','1h','2h','4h','8h','1day','1week','1month'}
SYMBOLS={i['label'] for i in CATALOG['instruments']}
ISO_STAMP=re.compile(r'^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})?)?$')
CRYPTO_D1_PROFILES={
    'btc-usd':('BTC/USD','btc-usd.twelvedata.sma.d1.v1'),
    'eth-usd':('ETH/USD','eth-usd.twelvedata.sma.d1.v1'),
}


def crypto_d1_profile(source):
    # Twelve Data Crypto documents UTC/24x7. This is not a default for an
    # arbitrary crypto source, legacy requested-date series, FX or metals.
    known=CRYPTO_D1_PROFILES.get(source.get('id'))
    series_id=source.get('series',{}).get('D1')
    series=SERIES.get(series_id,{})
    expected={'instrumentId':source.get('id'),'providerId':'twelve-data',
              'providerSymbol':known[0] if known else None,'timeframe':'D1',
              'sessionId':'crypto-utc-24x7-v1','kind':'provider-ohlc'}
    if (not known or source.get('kind')!='crypto' or source.get('symbol')!=known[0]
            or series_id!=known[1] or any(series.get(k)!=v for k,v in expected.items())):
        raise InputFailure('time','source-profile','known BTC/ETH Twelve Data UTC24x7 D1 identity',series_id)
    return 'td-crypto-utc-24x7-v1'


def safe_value(value):
    # Never persist arbitrary server messages/strings, even in a mismatch.
    if value is None or type(value) in (int,bool):return value
    if isinstance(value,str):
        if value in SYMBOLS|INTERVALS|UTC_ZONES|{'ok','error','UTC','desc'}:return value
        try:
            ZoneInfo(value)
            return value if len(value)<=64 else {'type':'str'}
        except (ValueError,ZoneInfoNotFoundError):pass
        if ISO_STAMP.fullmatch(value):return value
        return {'type':'str','length':len(value),'sha256':sha256(value.encode()).hexdigest()}
    return {'type':type(value).__name__}


class DiagnosticFailure(ValueError):
    pass


class InputFailure(ValueError):
    def __init__(self,layer,field,expected,observed):
        self.detail={'layer':layer,'field':field,'expected':expected,'observed':safe_value(observed)}
        self.code='td-'+layer+'-'+field.replace('.','-')
        super().__init__(self.code)


def parse_node(raw,symbols,source,tf,params):
    if not isinstance(raw,dict):raise InputFailure('shape','root','object',raw)
    if raw.get('status')=='error':raise InputFailure('provider-global','code','ok',raw.get('code'))
    if len(symbols)>1:
        if 'status' in raw:raise InputFailure('shape','batch','GET symbol map',raw.get('status'))
        if source['symbol'] not in raw:raise InputFailure('shape','member','requested symbol node',None)
        node=raw[source['symbol']]
    else:node=raw
    if not isinstance(node,dict):raise InputFailure('shape','node','object',node)
    if node.get('status')=='error':raise InputFailure('provider-member','code','ok',node.get('code'))
    if node.get('status')!='ok':raise InputFailure('shape','status','ok',node.get('status'))
    meta=node.get('meta')
    if not isinstance(meta,dict):raise InputFailure('shape','meta','object',meta)
    for field,expected in [('symbol',source['symbol']),('interval',params['interval'])]:
        if meta.get(field)!=expected:raise InputFailure('metadata',field,expected,meta.get(field))
    if source['kind'] not in ('fx','crypto','metal'):raise InputFailure('time','profile','configured FX/crypto/XAU profile',source['kind'])
    zone=meta.get('exchange_timezone')
    if zone is not None:
        try:
            if not isinstance(zone,str):raise ValueError()
            ZoneInfo(zone)
        except (ValueError,TypeError,ZoneInfoNotFoundError):raise InputFailure('metadata','exchange_timezone','IANA timezone',zone) from None
    basis='request-timezone';source_profile=None
    if tf=='H4':
        if params['timezone']!='UTC':raise InputFailure('time','request-timezone','UTC',params['timezone'])
        effective='UTC'  # explicit intraday request, independent of exchange zone
    elif tf=='D1':
        if source['kind']=='crypto':
            source_profile=crypto_d1_profile(source)
            if zone is not None and zone not in UTC_ZONES:
                raise InputFailure('time','exchange_timezone','UTC compatible with known Crypto UTC24x7 D1 profile',zone)
            effective='UTC'
            basis='source-profile' if zone is None else 'exchange-timezone-and-source-profile'
        elif source['kind']=='metal':
            series=SERIES.get(source.get('series',{}).get('D1'),{})
            if source.get('id')!='xau-usd' or source.get('symbol')!='XAU/USD' or series.get('sessionId')!='td-xau-sydney-day-v1':
                raise InputFailure('time','source-profile','versioned XAU Sydney D1 source',source.get('series',{}).get('D1'))
            if zone!='Australia/Sydney':
                raise InputFailure('time','exchange_timezone','explicit Australia/Sydney required; missing metadata cannot prove daily boundary',zone)
            effective=zone;basis='exchange-timezone-and-xau-source-profile';source_profile='td-xau-sydney-day-v1'
        else:
            raise InputFailure('time','exchange_timezone','UTC daily boundary compatible with saved session',zone)
    else:raise InputFailure('time','timeframe','H4 or D1',tf)
    values=node.get('values')
    if not isinstance(values,list):raise InputFailure('shape','values','array',values)
    if len(values)>params['outputsize']:raise InputFailure('shape','values-count','at most requested outputsize',len(values))
    canonical=[];grid_rejections=[]
    for row in values:
        if not isinstance(row,dict):raise InputFailure('shape','values-row','object',row)
        stamp=row.get('datetime')
        if not isinstance(stamp,str) or not ISO_STAMP.fullmatch(stamp):raise InputFailure('time','datetime','ISO candle open',stamp)
        try:dt=datetime.fromisoformat(stamp)
        except ValueError:raise InputFailure('time','datetime','valid calendar timestamp',stamp) from None
        if tf=='H4' and len(stamp)==10:raise InputFailure('time','datetime','intraday open with time',stamp)
        if source_profile=='td-xau-sydney-day-v1':
            if dt.tzinfo is not None or dt.hour or dt.minute or dt.second or dt.microsecond:
                raise InputFailure('time','datetime','naive Sydney calendar date at00:00; no offset reinterpretation',stamp)
            dt=dt.replace(tzinfo=ZoneInfo(effective))
            canonical.append({k:row.get(k) for k in ('open','high','low','close')}|{'datetime':dt.isoformat(),'xauDate':dt.date().isoformat()})
            continue
        if dt.tzinfo is not None and dt.utcoffset().total_seconds()!=0:
            raise InputFailure('time','datetime-offset','UTC offset zero for selected output/session',stamp)
        dt=dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)
        # Same Sydney07 research H4 grid as the existing shared calculator.
        # UTC representation must not silently change it to UTC multiples of4.
        if tf=='H4' and source['kind']!='crypto' and dt.astimezone(ZoneInfo('Australia/Sydney')).hour%4!=3:
            grid_rejections.append({'reason':'session-grid-mismatch','datetime':dt.isoformat()});continue
        canonical.append({k:row.get(k) for k in ('open','high','low','close')}|{'datetime':dt.isoformat()})
    return canonical,{'symbol':source['symbol'],'interval':params['interval'],'exchangeTimezone':zone,
                      'exchangeTimezoneState':'absent' if 'exchange_timezone' not in meta else 'null' if zone is None else 'present',
                      'effectiveTimezone':effective,'timezoneBasis':basis,'sourceTimeProfile':source_profile,
                      'profile':'td-sma-time-v1','session':SERIES[source['series'][tf]]['sessionId'],'valuesCount':len(values)},grid_rejections


def normalise_xau_d1(values,acquired,rejected):
    out=[]
    for v in values:
        start=datetime.fromisoformat(v['datetime']);end=(start.replace(tzinfo=None)+timedelta(days=1)).replace(tzinfo=ZoneInfo('Australia/Sydney'))
        # Reuse OHLC/duplicate validation without imposing old UTC/weekday D1 grid.
        probe={**v,'datetime':start.astimezone(UTC).replace(hour=0).isoformat()}
        checked=normalise([probe],'D1',acquired,rejected,continuous=True)
        if not checked:continue
        out.append({**checked[0],'start':start.astimezone(UTC).isoformat(),'end':end.astimezone(UTC).isoformat()})
    grouped={}
    for b in out:
        if b['start'] in grouped and grouped[b['start']]!=b:raise InputFailure('candles','duplicate','consistent XAU day',b['start'])
        grouped[b['start']]=b
    return [grouped[t] for t in sorted(grouped)]

def store_xau_d1(conn,source,bars,stamp):
    # Separate immutable series/cache namespace: the legacy POI writer enforces
    # the old UTC identity. Never mutate that definition or reuse its cache key.
    series=SERIES[source['series']['D1']]
    if series['id']!='xau-usd.twelvedata.sydney.d1.v1' or series['sessionId']!='td-xau-sydney-day-v1':
        raise InputFailure('storage','series','versioned XAU Sydney D1',series['id'])
    key='daily:sma20:native:xau-usd:D1'
    payload={'instrumentId':'xau-usd','symbol':'XAU/USD','seriesId':series['id'],'timeframe':'D1','timezone':'UTC','sourceTimezone':'Australia/Sydney','sessionId':series['sessionId'],'acquiredAt':stamp.isoformat(),'bars':bars}
    row=conn.execute("""insert into market_input_revisions(cache_key,fingerprint,generated_at,source_imported_at,provider,transport,payload,series_slug,identity_valid,series_definition)
      values(%s,md5(jsonb_build_array(extract(epoch from %s::timestamptz),%s::text,'manual-refresh',%s::jsonb)::text),%s,clock_timestamp(),%s,'manual-refresh',%s,%s,true,%s) on conflict do nothing returning id""",
      (key,stamp,series['providerLabel'],Jsonb(payload),stamp,series['providerLabel'],Jsonb(payload),series['id'],Jsonb(series))).fetchone()
    if row:
        for b in bars:
            digest=sha256(json.dumps(b,sort_keys=True).encode()).hexdigest()
            conn.execute('insert into market_interval_bar_revisions(input_revision_id,series_slug,bar_start,bar_end,open,high,low,close,value_hash) values(%s,%s,%s,%s,%s,%s,%s,%s,%s) on conflict do nothing',(row[0],series['id'],b['start'],b['end'],b['open'],b['high'],b['low'],b['close'],digest))
    conn.execute("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values(%s,%s,%s,'manual-refresh',%s) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload,imported_at=clock_timestamp() where excluded.generated_at>fx_tracker_cache.generated_at",(key,stamp,series['providerLabel'],Jsonb(payload)))

def save_receipt(conn,key,payload):
    # Immutable, separate from accepted/current/history; never exported publicly.
    try:
        with conn.transaction():
            conn.execute("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values(%s,clock_timestamp(),'Research','sma-input-diagnostic',%s) on conflict(key) do nothing",(key,Jsonb(payload)))
    except Exception:
        raise DiagnosticFailure('Diagnostic storage failed') from None


def refresh(conn,mc,keys,clock=lambda:datetime.now(UTC),job_id=None):
    plan=input_plan(keys);results=[];request_groups=0;diagnostics_failed=False
    job_id=str(UUID(job_id or os.environ.get('RESEARCH_DAILY_JOB_ID') or str(uuid4())))
    crypto=[s for s,tf in plan if s['kind']=='crypto' or s['id']=='xau-usd']
    if crypto:
        ids={s['id'] for s in crypto};series_ids={v for s in crypto for v in s['series'].values()}
        with conn.transaction():
            deploy(conn,{**CATALOG,'instruments':[i for i in CATALOG['instruments'] if i['id'] in ids],
                         'series':[s for s in CATALOG['series'] if s['id'] in series_ids]})
    groups={}
    for source,tf in plan:
        # Raw provider rows can include weekend/forming slots. Metals need the
        # same bounded session-market window as FX, not crypto's 24 raw rows.
        # Equal sizes share the existing batches: no extra request/credit grant.
        window = source['kind']+'H4' if tf=='H4' and source['kind'] in ('fx','metal') else tf
        size=SOURCES['windows'][window]
        groups.setdefault((tf,size),[]).append(source)
    for (tf,size),items in groups.items():
        for offset in range(0,len(items),8):
            batch=items[offset:offset+8];symbols=[s['symbol'] for s in batch]
            request_groups+=1;request_id=str(uuid4());prefix='daily:sma20:receipt:'+job_id+':'+request_id
            params={'interval':'4h' if tf=='H4' else '1day','outputsize':size,'timezone':'UTC','order':'desc'}
            context={'jobId':job_id,'requestId':request_id,'ordinal':request_groups,'endpoint':'/time_series','symbols':symbols,**params}
            transport_events=[];members=[]
            def receipt(event):
                transport_events.append(event)
                save_receipt(conn,prefix+':transport:'+str(len(transport_events)),{'request':context,'transport':event})
            try:
                if diagnostics_failed:raise DiagnosticFailure('Diagnostic storage failed')
                save_receipt(conn,prefix+':planned',{'request':context,'plannedAt':clock().isoformat(),'reservedCredits':0,'reportedCreditsUsed':None})
                raw=mc.request_td(symbols,receipt=receipt,**params);failure=None
            except Exception as error:
                raw={};failure='td-diagnostic-storage-failed' if diagnostics_failed else mc.failure_code(error)
                if failure=='td-diagnostic-storage-failed' or isinstance(error,DiagnosticFailure):diagnostics_failed=True;failure='td-diagnostic-storage-failed'
            for source in batch:
                stamp=clock();result={'instrumentId':source['id'],'timeframe':tf,'finishedAt':stamp.isoformat(),'status':'failed','receiptKey':prefix+':final'}
                details={}
                try:
                    if failure:raise InputFailure('request','outcome','successful transport',None)
                    values,details,rejected=parse_node(raw,symbols,source,tf,params)
                    bars=normalise_xau_d1(values,stamp,rejected) if source['id']=='xau-usd' and tf=='D1' else normalise(values,tf,stamp,rejected,continuous=source['kind']=='crypto')
                    # Rejection evidence never includes provider raw strings/OHLC.
                    safe_rejected=[{'reason':r['reason'] if r.get('reason') in {'session-grid-mismatch','off-grid-time','future-bar','invalid-ohlc','conflicting-source-row'} else 'invalid-row'} for r in rejected]
                    details['rejections']=[{'field':'datetime' if r.get('reason') in {'session-grid-mismatch','off-grid-time','future-bar'} else 'ohlc-or-duplicate',
                        'expected':'valid candle on the configured grid, known at acquisition',
                        'observed':safe_value(r.get('datetime',(r.get('raw') or {}).get('datetime'))),**safe_rejected[i]} for i,r in enumerate(rejected[:3])]
                    forming_count=sum(datetime.fromisoformat(b['end'])>stamp for b in bars)
                    bars=[b for b in bars if datetime.fromisoformat(b['end'])<=stamp]
                    if not bars:raise InputFailure('candles','closed-count','at least one valid closed candle',0)
                    try:
                        with conn.transaction():
                            store_xau_d1(conn,source,bars,stamp) if source['id']=='xau-usd' and tf=='D1' else store(conn,source,tf,bars,stamp,datetime.fromisoformat(bars[0]['start']),stamp,safe_rejected,series=SERIES[source['series'][tf]])
                    except Exception:raise InputFailure('storage','archive','validated archive write',None) from None
                    result['status']='received';details.update(closedCount=len(bars),rejectedCount=len(rejected),formingCount=forming_count)
                except InputFailure as error:
                    result['reason']=failure or error.code;details['failure']=error.detail
                except Exception:
                    result['reason']=failure or 'td-candle-validation-or-storage-failed'
                    details['failure']={'layer':'storage-or-candles','field':'write','expected':'validated archive','observed':None}
                if result['status']=='failed':
                    d=details['failure'];result['reason']+='; '+d['field']+' expected '+str(d['expected'])+'; received '+json.dumps(d['observed'],separators=(',',':'))
                members.append({'instrumentId':source['id'],'timeframe':tf,'status':result['status'],**details})
                results.append(result)
            try:save_receipt(conn,prefix+':final',{'request':context,'transport':transport_events,'members':members,'finishedAt':clock().isoformat()})
            except Exception:
                diagnostics_failed=True
                for result in results[-len(batch):]:result.update(status='failed',reason='td-diagnostic-storage-failed')
    return {'inputs':results,'requestGroups':request_groups,'status':'succeeded' if all(r['status']=='received' for r in results) else 'partial'}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--job-id',required=True);parser.add_argument('--inputs',required=True)
    args=parser.parse_args();UUID(args.job_id);keys=json.loads(args.inputs);input_plan(keys)
    if os.environ.get('RESEARCH_DAILY_JOB_ID')!=args.job_id or os.environ.get('RESEARCH_DAILY_MANUAL')!='1':raise ValueError('Owner SMA worker scope required')
    import twelve_data as mc
    with psycopg.connect(os.environ['DATABASE_URL'],autocommit=True,connect_timeout=5) as conn:
        if not conn.execute('select pg_try_advisory_lock(87203941)').fetchone()[0]:raise ValueError('Price worker is active')
        try:
            job=conn.execute("select status from fx_tracker_refresh_jobs where id=%s",(args.job_id,)).fetchone()
            if not job or job[0]!='running':raise ValueError('Running owner job required')
            result=refresh(conn,mc,keys)
            print(json.dumps(result))
        finally:conn.execute('select pg_advisory_unlock(87203941)')

if __name__=='__main__':main()
