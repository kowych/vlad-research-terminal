"""Offline bounded SMA collector contract; no DB/provider calls."""
import sys,socket,unittest
from pathlib import Path
from contextlib import nullcontext
from datetime import datetime,timedelta,timezone
from types import SimpleNamespace
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'ingestion'))
import daily_sma as sma
from price_location import normalise
UTC=timezone.utc
class Connection:
 def transaction(self):return nullcontext()
 def execute(self,*args):pass
class CollectorTests(unittest.TestCase):
 def setUp(self):
  self.block=patch.object(socket.socket,'connect',side_effect=AssertionError('No external sockets'));self.block.start();self.addCleanup(self.block.stop)
 def test_continuous_normalization_keeps_weekends_flat_prices_but_rejects_off_grid_future_and_conflicts(self):
  at=datetime(2026,11,1,12,tzinfo=UTC)
  def row(t,c=10):return {'datetime':t.isoformat(),'open':str(c),'high':str(c),'low':str(c),'close':str(c)}
  rows=[row(at.replace(hour=0)),row(at.replace(hour=0)-timedelta(days=1))]
  self.assertEqual(len(normalise(rows,'D1',at,continuous=True)),2)
  self.assertEqual(normalise(rows,'D1',at),[])
  bad=[row(at+timedelta(hours=1)),row(at-timedelta(hours=1))];rejected=[]
  self.assertEqual(normalise(bad,'H4',at,rejected,continuous=True),[]);self.assertEqual(len(rejected),2)
  rejected=[];self.assertEqual(normalise([row(at),row(at,11)],'H4',at,rejected,continuous=True),[])
 def test_bounded_latest_plan_has_no_pagination_duplicates_or_fx_native_d1(self):
  keys=sma.configured_input_keys();self.assertEqual(len(keys),23)
  self.assertNotIn('eur-usd:D1',keys);self.assertNotIn('xau-usd:D1',keys)
  with self.assertRaises(ValueError):sma.input_plan(['xau-usd:D1'])
  with self.assertRaises(ValueError):sma.input_plan(['btc-usd:H4','btc-usd:H4'])
  with self.assertRaises(ValueError):sma.input_plan(['sp500:H4'])
  calls=[];saved=[];at=datetime(2026,11,2,10,tzinfo=UTC)
  def request(symbols,**params):
   params.pop('receipt');calls.append((symbols,params));out={}
   for symbol in symbols:
    tf=params['interval'];t=datetime(2026,10,30,tzinfo=UTC);values=[{'datetime':t.isoformat(),'open':'1','high':'2','low':'.5','close':'1.5'}]
    if symbol=='XAU/USD' and tf=='1day':values[0]['datetime']='2026-10-30'
    out[symbol]={'status':'ok','meta':{'symbol':symbol,'interval':tf,'exchange_timezone':'Australia/Sydney' if symbol=='XAU/USD' and tf=='1day' else 'UTC'},'values':values}
   return out[symbols[0]] if len(symbols)==1 else out
  with patch.object(sma,'deploy') as deploy,patch.object(sma,'store_xau_d1',side_effect=lambda *a,**k:saved.append((a,k))),patch.object(sma,'store',side_effect=lambda *a,**k:saved.append((a,k))):
   result=sma.refresh(Connection(),SimpleNamespace(request_td=request,failure_code=lambda e:'redacted'),keys,clock=lambda:at)
  self.assertEqual(sum(len(s) for s,p in calls),23);self.assertEqual(len(calls),5);self.assertTrue(all(len(s)<=8 for s,p in calls));self.assertEqual(len(saved),23);deploy.assert_called_once()
  for symbols,params in calls:
   self.assertEqual(set(params),{'interval','outputsize','timezone','order'});self.assertIn(params['outputsize'],[24,150]);self.assertLessEqual(params['outputsize'],150)
  self.assertEqual(result['status'],'succeeded')
 def test_removed_candidates_cannot_reenter_daily_acquisition_even_if_added_to_source_config(self):
  removed=['sp500','nas100','ger40','eu50','wti-crude','xag-usd','dxy']
  expanded={**sma.SOURCES,'instruments':sma.SOURCES['instruments']+[{'id':id,'symbol':id,'series':{'H4':'unused'}} for id in removed]}
  with patch.object(sma,'SOURCES',expanded):
   for id in removed:
    with self.assertRaises(ValueError):sma.input_plan([id+':H4'])
 def test_wrong_identity_and_empty_or_failed_source_are_not_success_and_do_not_write(self):
  at=datetime(2026,11,2,tzinfo=UTC)
  for node in [{},{'meta':{'symbol':'ETH/USD','interval':'4h','exchange_timezone':'UTC'},'values':[]}, {'meta':{'symbol':'BTC/USD','interval':'4h','exchange_timezone':'UTC'},'values':[]}]:
   with patch.object(sma,'deploy'),patch.object(sma,'store') as save:
    result=sma.refresh(Connection(),SimpleNamespace(request_td=lambda *a,**k:node,failure_code=lambda e:'safe-failure'),['btc-usd:H4'],clock=lambda:at)
   self.assertEqual(result['inputs'][0]['status'],'failed');save.assert_not_called()
  def fail(*a,**k):raise ValueError('SECRET URL')
  with patch.object(sma,'deploy'),patch.object(sma,'store') as save:
   result=sma.refresh(Connection(),SimpleNamespace(request_td=fail,failure_code=lambda e:'safe-failure'),['btc-usd:H4'],clock=lambda:at)
  self.assertNotIn('SECRET',str(result));save.assert_not_called()
if __name__=='__main__':unittest.main()
