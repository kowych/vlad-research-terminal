"""Documented GET wire contract; pure/offline with real parser and transport."""
import sys,json,socket,copy,unittest,urllib.error
from pathlib import Path
from datetime import datetime,timezone
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import daily_sma as sma
import twelve_data as td
WIRE=json.loads((Path(__file__).parent/'fixtures/twelve-data-sma-wire.json').read_text())
UTC=timezone.utc
class ContractTests(unittest.TestCase):
 def setUp(self):
  self.block=patch.object(socket.socket,'connect',side_effect=AssertionError('External sockets forbidden'));self.block.start();self.addCleanup(self.block.stop)
 def source(self,id='eur-usd'):return next(s for s in sma.SOURCES['instruments'] if s['id']==id)
 def node(self,id='eur-usd',tf='H4',zone='Australia/Sydney',stamp='2026-11-02 00:00:00'):
  n=copy.deepcopy(WIRE['single']);n['meta'].update(symbol=self.source(id)['symbol'],interval='4h' if tf=='H4' else '1day',exchange_timezone=zone);n['values'][0]['datetime']=stamp;return n
 def parse(self,n,id='eur-usd',tf='H4',symbols=None):
  source=self.source(id);return sma.parse_node(n,symbols or [source['symbol']],source,tf,{'interval':'4h' if tf=='H4' else '1day','timezone':'UTC','outputsize':24,'order':'desc'})
 def test_documented_single_and_get_batch_have_no_invented_timezone_echo(self):
  n=self.node();values,meta,rejected=self.parse(n);self.assertEqual(meta['effectiveTimezone'],'UTC');self.assertEqual(meta['exchangeTimezone'],'Australia/Sydney');self.assertEqual(values[0]['datetime'],'2026-11-02T00:00:00+00:00');self.assertFalse(rejected)
  del n['meta']['exchange_timezone'];self.assertEqual(self.parse(n)[1]['effectiveTimezone'],'UTC','explicit intraday request determines naive output; no exchange fallback')
  eth=self.node('eth-usd',zone='UTC');raw={'EUR/USD':self.node(),'ETH/USD':eth}
  self.assertEqual(self.parse(raw,symbols=list(raw))[1]['symbol'],'EUR/USD');self.assertEqual(self.parse(raw,'eth-usd',symbols=list(raw))[1]['symbol'],'ETH/USD')
 def test_errors_shapes_status_and_each_metadata_field_are_distinct(self):
  n=self.node();bad=[]
  for field,value in [('symbol','GBP/USD'),('interval','1h'),('exchange_timezone','invalid/secret?apikey=SECRET')]:
   x=copy.deepcopy(n);x['meta'][field]=value;bad.append((x,'metadata',field))
  for field,value in [('meta',[]),('values',{}),('status','changed'),('status',None)]:
   x=copy.deepcopy(n);x[field]=value;bad.append((x,'shape',field))
  bad.extend([(WIRE['memberError'],'provider-global','code'),([], 'shape','root')])
  for raw,layer,field in bad:
   with self.subTest(layer=layer,field=field):
    with self.assertRaises(sma.InputFailure) as e:self.parse(raw)
    self.assertEqual(e.exception.detail['layer'],layer);self.assertEqual(e.exception.detail['field'],field);self.assertNotIn('SECRET',str(e.exception.detail))
  for code in [403,429]:
   with self.assertRaises(sma.InputFailure) as e:self.parse({'EUR/USD':{'status':'error','code':code},'ETH/USD':self.node('eth-usd')},symbols=['EUR/USD','ETH/USD'])
   self.assertEqual(e.exception.detail,{'layer':'provider-member','field':'code','expected':'ok','observed':code})
  for raw in [{}, {'data':[n]}, {'EUR/USD':None}]:
   with self.assertRaises(sma.InputFailure) as e:self.parse(raw,symbols=['EUR/USD','ETH/USD'])
   self.assertIn(e.exception.detail['field'],['member','node'])
 def test_h4_is_request_utc_not_exchange_time_and_keeps_sydney_dst_grid(self):
  for stamp in ['2026-07-01 21:00:00','2026-10-04 20:00:00','2026-11-02T00:00:00Z','2026-11-02T00:00:00+00:00']:
   rows,meta,rejected=self.parse(self.node(stamp=stamp));self.assertEqual(len(rows),1);self.assertFalse(rejected);self.assertEqual(meta['effectiveTimezone'],'UTC')
  rows,_,rejected=self.parse(self.node(stamp='2026-07-01 20:00:00'));self.assertFalse(rows);self.assertEqual(rejected[0]['reason'],'session-grid-mismatch')
  for stamp in ['2026-11-02T00:00:00+11:00','2026-11-02','not-a-date']:
   with self.assertRaises(sma.InputFailure):self.parse(self.node(stamp=stamp))
 def test_d1_ignores_override_crypto_utc_and_versioned_xau_sydney(self):
  for id in ['btc-usd','eth-usd']:
   for stamp in ['2026-11-01','2026-11-01T00:00:00+00:00']:
    rows,meta,_=self.parse(self.node(id,'D1','UTC',stamp),id,'D1');self.assertEqual(meta['session'],sma.SERIES[self.source(id)['series']['D1']]['sessionId']);self.assertTrue(rows)
   for zone in ['Australia/Sydney','Europe/London']+([None] if id=='xau-usd' else []):
    n=self.node(id,'D1',zone);n['meta'].pop('exchange_timezone',None) if zone is None else None
    with self.assertRaises(sma.InputFailure) as e:self.parse(n,id,'D1')
    self.assertEqual(e.exception.detail['field'],'exchange_timezone')
   with self.assertRaises(sma.InputFailure):self.parse(self.node(id,'D1','UTC','2026-11-01T00:00:00-04:00'),id,'D1')
  rows,meta,_=self.parse(self.node('xau-usd','D1','Australia/Sydney','2026-11-01'),'xau-usd','D1');self.assertTrue(rows);self.assertEqual(meta['session'],'td-xau-sydney-day-v1')
  for zone in [None,'UTC','Europe/London']:
   with self.assertRaises(sma.InputFailure):self.parse(self.node('xau-usd','D1',zone,'2026-11-01'),'xau-usd','D1')
 def test_crypto_d1_missing_null_metadata_uses_only_exact_documented_profile(self):
  for id in ['btc-usd','eth-usd']:
   for state in ['absent','null','present']:
    n=self.node(id,'D1','UTC','2026-11-01')
    if state=='absent':del n['meta']['exchange_timezone']
    elif state=='null':n['meta']['exchange_timezone']=None
    rows,meta,_=self.parse(n,id,'D1')
    self.assertEqual(rows[0]['datetime'],'2026-11-01T00:00:00+00:00')
    self.assertEqual(meta['exchangeTimezoneState'],state)
    self.assertEqual(meta['sourceTimeProfile'],'td-crypto-utc-24x7-v1')
    self.assertEqual(meta['timezoneBasis'],'exchange-timezone-and-source-profile' if state=='present' else 'source-profile')
    self.assertEqual(meta['exchangeTimezone'],'UTC' if state=='present' else None)
   for field,value in [('providerId','unknown'),('providerSymbol','OTHER/USD'),('sessionId','crypto-warsaw-requested-date'),('timeframe','H4'),('instrumentId','other'),('kind','derived')]:
    source=self.source(id);series_id=source['series']['D1'];changed={**sma.SERIES[series_id],field:value}
    with patch.dict(sma.SERIES,{series_id:changed}):
     with self.assertRaises(sma.InputFailure) as e:self.parse(self.node(id,'D1',None,'2026-11-01'),id,'D1')
     self.assertEqual(e.exception.detail['field'],'source-profile')
   for field,value in [('id','unknown-crypto'),('series',{'D1':'legacy-series'})]:
    source={**self.source(id),field:value}
    with self.assertRaises(sma.InputFailure):sma.parse_node(self.node(id,'D1',None,'2026-11-01'),[source['symbol']],source,'D1',{'interval':'1day','timezone':'UTC','outputsize':24})
  for zone in [None,'Europe/London',123,'invalid/SECRET']:
   with self.assertRaises(sma.InputFailure):self.parse(self.node('xau-usd','D1',zone,'2026-11-01'),'xau-usd','D1')
 def test_crypto_d1_midnight_weekends_and_forming_are_not_relaxed(self):
  at=datetime(2026,11,2,16,10,tzinfo=UTC);n=self.node('btc-usd','D1',None,'2026-11-01')
  n['values'] += [{**n['values'][0],'datetime':day} for day in ['2026-10-31','2026-11-02','2026-11-03']]
  rows,_,rej=self.parse(n,'btc-usd','D1');bars=sma.normalise(rows,'D1',at,rej,continuous=True)
  closed=[b for b in bars if datetime.fromisoformat(b['end'])<=at]
  self.assertEqual([b['start'][:10] for b in closed],['2026-10-31','2026-11-01'])
  self.assertTrue(any(r['reason']=='future-bar' for r in rej))
  for stamp in ['2026-11-01T01:00:00','2026-11-01T00:00:00+01:00']:
   with self.subTest(stamp=stamp):
    try:rows,_,rej=self.parse(self.node('btc-usd','D1',None,stamp),'btc-usd','D1')
    except sma.InputFailure:continue
    self.assertFalse(sma.normalise(rows,'D1',at,rej,continuous=True))
 def test_forming_future_bad_ohlc_and_conflicts_do_not_supply_closed_rows(self):
  at=datetime(2026,11,1,12,tzinfo=UTC)
  n=self.node('btc-usd',zone='UTC',stamp='2026-11-01T12:00:00Z');n['values']+=[{**n['values'][0],'datetime':'2026-11-01T16:00:00Z'},{**n['values'][0],'datetime':'2026-11-01T08:00:00Z','close':'SECRET'}]
  rows,_,rej=self.parse(n,'btc-usd');bars=sma.normalise(rows,'H4',at,rej,continuous=True);self.assertFalse([b for b in bars if datetime.fromisoformat(b['end'])<=at]);self.assertGreaterEqual(len(rej),2)
  x=self.node('btc-usd',zone='UTC',stamp='2026-11-01T08:00:00Z');x['values'].append({**x['values'][0],'close':'1.16'});rows,_,rej=self.parse(x,'btc-usd');self.assertEqual(sma.normalise(rows,'H4',at,rej,continuous=True),[])
 def test_receipt_credit_headers_are_not_reservations_and_local_options_never_reach_query(self):
  from urllib.parse import parse_qs,urlsplit
  events=[]
  class Response:
   status=200;headers={'api-credits-used':'2','api-credits-left':'6'}
   def __enter__(self):return self
   def __exit__(self,*a):pass
   def read(self):return json.dumps(WIRE['single']).encode()
  def http(request,**kw):
   query=parse_qs(urlsplit(request.full_url).query);self.assertNotIn('receipt',query);self.assertNotIn('max_attempts',query);return Response()
  with patch.object(td,'api_key',return_value='SECRET'),patch.object(td,'Quota') as q,patch('urllib.request.urlopen',side_effect=http):
   td.request_td(['EUR/USD'],interval='4h',timezone='UTC',receipt=events.append,max_attempts=1);q.return_value.reserve.assert_called_once_with(1)
  self.assertEqual(events[0]['reservedCredits'],1);self.assertIsNone(events[0]['reportedCreditsUsed']);self.assertEqual(events[-1]['reportedCreditsUsed'],2);self.assertEqual(len(events[-1]['bodySha256']),64);self.assertNotIn('SECRET',json.dumps(events))
  Response.headers={};events=[]
  with patch.object(td,'api_key',return_value='SECRET'),patch.object(td,'Quota'),patch('urllib.request.urlopen',side_effect=http):td.request_td(['EUR/USD'],receipt=events.append)
  self.assertIsNone(events[-1]['reportedCreditsUsed']);self.assertIsNone(events[-1]['reportedCreditsLeft'])
 def test_receipt_failure_stops_before_http_without_refund_or_retry(self):
  def fail(event):raise RuntimeError('SECRET')
  with patch.object(td,'api_key',return_value='SECRET'),patch.object(td,'Quota') as q,patch('urllib.request.urlopen') as http:
   with self.assertRaises(td.DiagnosticStorageError):td.request_td(['EUR/USD'],receipt=fail)
   q.return_value.reserve.assert_called_once_with(1);http.assert_not_called()
 def test_response_receipt_failure_never_retries_even_for_429(self):
  class Response:
   status=200;headers={}
   def __enter__(self):return self
   def __exit__(self,*a):pass
   def read(self):return b'{"status":"error","code":429}'
  def persist(event):
   if event['event']=='response':raise RuntimeError('SECRET')
  with patch.object(td,'api_key',return_value='SECRET'),patch.object(td,'Quota') as q,patch('urllib.request.urlopen',return_value=Response()) as http:
   with self.assertRaises(td.DiagnosticStorageError):td.request_td(['EUR/USD'],receipt=persist)
   self.assertEqual(http.call_count,1);q.return_value.reserve.assert_called_once_with(1)
 def test_missing_diagnostic_storage_blocks_every_group_before_http(self):
  class BrokenConnection:
   def transaction(self):
    from contextlib import nullcontext
    return nullcontext()
   def execute(self,*a):raise RuntimeError('SECRET storage')
  with patch.object(sma,'deploy'),patch.object(td,'request_td') as http:
   result=sma.refresh(BrokenConnection(),td,['eur-usd:H4','btc-usd:D1'])
   self.assertTrue(all(r['status']=='failed' and 'diagnostic-storage-failed' in r['reason'] for r in result['inputs']));http.assert_not_called();self.assertNotIn('SECRET',str(result))
 def test_global_and_http_errors_preserve_safe_layer_and_one_attempt_bound(self):
  for error in [urllib.error.HTTPError('https://secret?apikey=SECRET',403,'SECRET',None,None),urllib.error.HTTPError('https://secret?apikey=SECRET',429,'SECRET',None,None)]:
   events=[]
   with patch.object(td,'api_key',return_value='SECRET'),patch.object(td,'Quota'),patch('urllib.request.urlopen',side_effect=error) as http:
    with self.assertRaises(td.ProviderUnavailable) as e:td.request_td(['EUR/USD'],receipt=events.append,max_attempts=1)
    self.assertEqual(http.call_count,1);self.assertEqual(events[-1]['httpStatus'],error.code);self.assertNotIn('SECRET',json.dumps(events)+str(e.exception))
if __name__=='__main__':unittest.main()
