"""Transport fixture for the real collector; only guarded test55432 is reachable."""
import sys,os
from pathlib import Path
TEST_ROOT=Path(__file__).resolve().parents[2]
ROOT=Path(os.environ.get('SMA_RUNTIME_UNDER_TEST',TEST_ROOT)).resolve()
sys.path.insert(0,str(TEST_ROOT/'tests/_support'));from test_database import install;install()
sys.path.insert(0,str(ROOT/'ingestion'))
import json,os,socket,tempfile,time,io,urllib.parse,urllib.error,math
from contextlib import redirect_stdout
from unittest.mock import patch
from uuid import uuid4
from datetime import datetime,timedelta,timezone
from zoneinfo import ZoneInfo
import psycopg
import daily_sma
import twelve_data as provider
from provider_quota import Quota
original_connect=socket.socket.connect

def local_only(sock,address):
    if not isinstance(address,tuple) or address[:2]!=('127.0.0.1',55432):raise AssertionError('External transport forbidden')
    return original_connect(sock,address)
socket.socket.connect=local_only
UTC=timezone.utc;now=datetime.now(UTC);mode=sys.argv[2] if len(sys.argv)>2 else 'up'
class Fixture:
    calls=[]
    @staticmethod
    def failure_code(error):return 'fixture-source-failure'
    def response(self,symbols,**params):
        assert len(symbols)<=8 and params['outputsize'] in (150,24)
        assert set(params)=={'interval','outputsize','timezone','order'} and params['timezone']=='UTC'
        result={};tf=params['interval'];hours=4 if tf=='4h' else 24
        for symbol in symbols:
            if mode=='failed' or mode in ('btc-failed','btc-429') and symbol=='BTC/USD' or mode=='gbp-aud-failed' and symbol=='GBP/AUD':
                result[symbol]={'status':'error','code':429 if mode=='btc-429' else 403};continue
            crypto=symbol in ['BTC/USD','ETH/USD'];t=now.replace(minute=0,second=0,microsecond=0)-timedelta(days=60);starts=[]
            while t<=now:
                grid=t.astimezone(ZoneInfo('Australia/Sydney')).hour==0 if symbol=='XAU/USD' and hours==24 else t.hour%4==0 if crypto and hours==4 else t.astimezone(ZoneInfo('Australia/Sydney')).hour%4==3 if hours==4 else t.hour==0
                eligible=crypto or (t.weekday()!=5 and (t.weekday()!=6 or t.hour>=20)) if hours==4 else crypto or symbol=='XAU/USD' or t.weekday()<5
                if grid and (eligible or mode in ('xau-weekend','xau-weekend-gap') and symbol=='XAU/USD' and hours==4):starts.append(t)
                t+=timedelta(hours=1)
            starts=starts[-params['outputsize']:];closed=[t for t in starts if t+timedelta(hours=hours)<=now]
            if mode in ('xau-weekend','xau-weekend-gap') and symbol=='XAU/USD' and hours==4:
                closed=[t for t in closed if t.weekday()!=5 and (t.weekday()!=6 or t.hour>=20)]
            closes={t:100. for t in starts}
            if hours==4:
                pattern=[100.]+[10.]*18+[9.,12.]
                if mode=='down':pattern=[200-v for v in pattern]
                closes.update(zip(closed[-21:],pattern))
                if mode=='four-fx' and symbol in ('EUR/GBP','EUR/AUD','GBP/AUD','GBP/JPY'):
                    trend=[100+i*.06+4*math.sin(i*math.pi/6) for i in range(len(closed))]
                    trend[-3:]=[trend[-4]+1,trend[-4]+7,trend[-4]+8]
                    closes.update(zip(closed,trend))
            else:closes={t:7. for t in starts}
            values=[{'datetime':(t.astimezone(ZoneInfo('Australia/Sydney')).strftime('%Y-%m-%d') if symbol=='XAU/USD' and hours==24 else t.strftime('%Y-%m-%d %H:%M:%S')),'open':str(closes[t]),'high':str(closes[t]+.1),'low':str(closes[t]-.1),'close':str(closes[t])} for t in reversed(starts)]
            result[symbol]={'status':'ok','meta':{'symbol':symbol,'interval':tf,'exchange_timezone':'Australia/Sydney' if symbol=='XAU/USD' and hours==24 else 'UTC' if crypto or tf=='1day' else 'Australia/Sydney'},'values':values}
            if crypto and tf=='1day':
                # Documented Crypto UTC24/7 profile, not a fabricated echo.
                result[symbol]['meta'].pop('exchange_timezone')
                if mode=='crypto-null-zone':result[symbol]['meta']['exchange_timezone']=None
        if mode=='global-error':return {'status':'error','code':403,'message':'SECRET provider detail'}
        for node in result.values():
            if node.get('status')!='ok':continue
            if mode=='wrong-symbol':node['meta']['symbol']='GBP/USD'
            if mode=='wrong-interval':node['meta']['interval']='1h'
            if mode=='wrong-zone':node['meta']['exchange_timezone']='Australia/Sydney'
            if mode=='missing-zone':node['meta'].pop('exchange_timezone',None)
            if mode=='malformed-meta':node['meta']=[]
            if mode=='unknown-status':node['status']='changed'
            if mode=='offset':node['values'][0]['datetime']='2026-11-02T00:00:00+11:00'
            if mode=='gap' or mode=='xau-weekend-gap':del node['values'][2]
            if mode=='thin':node['values']=node['values'][:10]
            if mode=='future':node['values'][-1]['datetime']=(now+timedelta(days=1)).replace(minute=0,second=0,microsecond=0).isoformat()
        if mode=='missing-member' and len(symbols)>1:result.pop(symbols[0])
        return result[symbols[0]] if len(symbols)==1 else result
# Documented wire envelope/metadata; candle prices are explicitly synthetic.
# The only replaced external operation is urlopen. Parser, collector CLI,
# shared persistent Quota, SQL trigger/archive and later SMA are real.
fixture=Fixture();keys=sys.argv[1];job=os.environ.get('RESEARCH_DAILY_JOB_ID') or str(uuid4())
class Response:
    status=200
    def __init__(self,data,n):self.data=data;self.headers={'api-credits-used':str(n),'api-credits-left':str(8-n)}
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self):return b'not-json SECRET' if mode=='bad-json' else json.dumps(self.data).encode()
def http(request,**kwargs):
    query=urllib.parse.parse_qs(urllib.parse.urlsplit(request.full_url).query)
    assert set(query)=={'symbol','interval','outputsize','timezone','order'},query
    symbols=query.pop('symbol')[0].split(',');params={k:v[0] for k,v in query.items()};params['outputsize']=int(params['outputsize'])
    fixture.calls.append((symbols,params))
    if mode=='http-error':raise urllib.error.HTTPError('https://fixture/?apikey=SECRET',403,'SECRET',None,None)
    return Response(fixture.response(symbols,**params),len(symbols))
with tempfile.TemporaryDirectory(prefix='sma-fixture-quota-') as folder:
    os.environ.update(TWELVEDATA_STATE_DIR=folder,TWELVEDATA_API_KEY='fixture-private-key',RESEARCH_DAILY_MANUAL='1',RESEARCH_DAILY_JOB_ID=job)
    tick=[time.time()]
    with patch('provider_quota.time.time',side_effect=lambda:tick[0]),patch('provider_quota.time.sleep',side_effect=lambda n:tick.__setitem__(0,tick[0]+n)):
        quota=Quota();quota.initialize();tick[0]+=61;quota.enable_standing(800,41,0);assert quota.claim_manual(job)
        sys.argv=['ingestion/daily_sma.py','--job-id',job,'--inputs',keys]
        capture=io.StringIO()
        with patch('urllib.request.urlopen',side_effect=http),redirect_stdout(capture):daily_sma.main()
        result=json.loads(capture.getvalue());result['fixtureReservedCredits']=quota.read()['standingManual']['jobs'][job]['used']
result['fixtureCredits']=sum(len(symbols) for symbols,p in fixture.calls);result['fixtureRequests']=len(fixture.calls)
print(json.dumps(result))
