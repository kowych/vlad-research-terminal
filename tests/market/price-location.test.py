"""Provider normalization and bounded paging; no live providers or working DB."""
import importlib.util
import unittest
from datetime import datetime,timezone,timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('poi',ROOT/'ingestion/price_location.py');poi=importlib.util.module_from_spec(spec);spec.loader.exec_module(poi)
UTC=timezone.utc

def row(t,o=1,h=2,l=.5,c=1.5):return {'datetime':t.strftime('%Y-%m-%d %H:%M:%S'),'open':str(o),'high':str(h),'low':str(l),'close':str(c)}
class Result:
 def __init__(self,r):self.r=r
 def fetchone(self):return self.r
class Connection:
 def __init__(self):self.calls=[]
 def execute(self,sql,params=()):
  self.calls.append((sql,params))
  return Result((None,None))
class PoiTests(unittest.TestCase):
 def test_fetch_page_preserves_utc_window_and_uses_one_credit_counted_request(self):
  start=datetime(2026,10,1,tzinfo=UTC);end=start+timedelta(days=1);calls=[]
  def request(symbols,**params):calls.append((symbols,params));return {'values':[]}
  mc=SimpleNamespace(TD_KEY=True,request_td=request)
  response,stamp=poi.fetch_page(mc,[{'id':'eur-usd','symbol':'EUR/USD'}],'H4',start,end)
  self.assertEqual(response,{'eur-usd':{'values':[]}})
  self.assertEqual(calls,[(['EUR/USD'],{'interval':'4h','outputsize':5000,'timezone':'UTC','start_date':'2026-10-01 00:00:00','end_date':'2026-10-02 00:00:00'})])
  self.assertEqual(stamp.tzinfo,UTC)

 def test_detector_version_does_not_change_source_series_identity(self):
  self.assertNotEqual(poi.POLICY['version'],poi.POLICY['seriesSelectionPolicy'])
  self.assertEqual(len(poi.SERIES),30)
  self.assertEqual(poi.SERIES[('eur-jpy','H4')]['id'],'eur-jpy.twelvedata.poi.h4.v1')
 def test_current_day_quarantine_is_rechecked_instead_of_treated_as_clean(self):
  now=datetime.now(UTC)
  class Cached(Connection):
   def __init__(self,rejected):super().__init__();self.rejected=rejected
   def execute(self,sql,params=()):
    if 'select min(bar_start)' in sql:return Result((now.replace(year=now.year-6),now-timedelta(days=1)))
    return Result((now,self.rejected))
  for rejected in (0,1):
   calls=[]
   def fetch(mc,batch,tf,start,end):calls.append(tf);return {},now
   with patch.object(poi,'fetch_page',side_effect=fetch):poi.refresh(Cached(rejected),SimpleNamespace(),lambda *a:None,pilot=True)
   self.assertEqual('D1' in calls,bool(rejected))
 def test_native_h4_phase_is_not_forced_to_midnight_utc(self):
  t=datetime(2026,10,15,13,tzinfo=UTC);bars=poi.normalise([row(t)],'H4',t+timedelta(hours=1));self.assertEqual(bars[0]['end'],'2026-10-15T17:00:00+00:00')
 def test_invalid_ohlc_is_quarantined_and_good_values_unchanged(self):
  t=datetime(2026,10,15,tzinfo=UTC);bad=row(t,l=1.6,c=1.5);good=row(t-timedelta(days=1));rejected=[]
  bars=poi.normalise([bad,good],'D1',t,rejected);self.assertEqual(len(bars),1);self.assertEqual(len(rejected),1);self.assertEqual(rejected[0]['raw'],bad);self.assertEqual(bars[0]['low'],.5)
 def test_forming_source_is_retained_but_future_start_is_rejected(self):
  t=datetime(2026,10,15,13,tzinfo=UTC);issues=[];bars=poi.normalise([row(t),row(t+timedelta(hours=4))],'H4',t+timedelta(hours=1),issues);self.assertEqual(len(bars),1);self.assertEqual(issues[0]['reason'],'future-bar')
 def test_weekend_daily_rows_cannot_form_swings(self):
  t=datetime(2026,10,17,tzinfo=UTC);self.assertEqual(poi.normalise([row(t)],'D1',t+timedelta(days=1)),[])
 def test_only_supported_higher_intervals_are_requested_and_provider_failures_are_explicit(self):
  calls=[];heart=[]
  def fetch(mc,batch,tf,start,end):
   calls.append(tf)
   if tf=='D1':self.assertEqual((end.hour,end.minute,end.second,end.microsecond),(0,0,0,0))
   return {},datetime.now(UTC)
  with patch.object(poi,'fetch_page',side_effect=fetch):
   result=poi.refresh(Connection(),SimpleNamespace(),lambda *a:heart.append(a),pilot=True)
  self.assertEqual(set(calls),{'D1','H4'});self.assertEqual(result['total'],4);self.assertEqual(len(result['failed']),4);self.assertEqual(result['success'],0)
 def test_metadata_carries_exact_series_and_rejected_evidence(self):
  t=datetime(2026,10,15,tzinfo=UTC);conn=Connection();bars=poi.normalise([row(t)],'D1',t)
  poi.store(conn,{'id':'eur-usd','symbol':'EUR/USD'},'D1',bars,t,t-timedelta(days=7),t,[{'reason':'invalid-ohlc','raw':{}}])
  payload=conn.calls[-1][1][-1].obj;self.assertEqual(payload['seriesId'],'eur-usd.twelvedata.poi.d1.v1');self.assertEqual(payload['timezone'],'UTC');self.assertEqual(payload['rejected'][0]['reason'],'invalid-ohlc')
 def test_request_failure_keeps_interval_reason_without_raw_exception(self):
  with patch.object(poi,'fetch_page',side_effect=ValueError('SECRET')):
   result=poi.refresh(Connection(),SimpleNamespace(failure_code=lambda _: 'td-account-budget-unconfirmed'),lambda *a:None,pilot=True)
  self.assertEqual(result['success'],0)
  self.assertEqual({e['input'] for e in result['errors'] if e['code']=='td-account-budget-unconfirmed'},{'Twelve Data D1','Twelve Data H4'})
  self.assertNotIn('SECRET',str(result))
 def test_conflicting_timestamp_quarantines_both_versions_and_later_duplicates(self):
  t=datetime(2026,10,15,tzinfo=UTC);issues=[];a=row(t);b=row(t,c=1.6)
  self.assertEqual(poi.normalise([a,b,a],'H4',t+timedelta(hours=1),issues),[])
  self.assertEqual(len(issues),3);self.assertTrue(all(x['reason']=='conflicting-source-row' for x in issues))
 def test_aware_timestamps_convert_to_utc_and_subseconds_are_off_grid(self):
  t=datetime(2026,10,15,13,tzinfo=UTC);a=row(t);a['datetime']='2026-10-15T15:00:00+02:00'
  self.assertEqual(poi.normalise([a],'H4',t+timedelta(hours=1))[0]['start'],t.isoformat())
  a['datetime']='2026-10-15T13:00:00.100+00:00';issues=[]
  self.assertEqual(poi.normalise([a],'H4',t+timedelta(hours=1),issues),[]);self.assertEqual(issues[0]['reason'],'off-grid-time')
if __name__=='__main__':unittest.main()
