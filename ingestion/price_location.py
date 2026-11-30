"""Bounded H4/D1 acquisition. Existing Twelve Data key/throttle; no lower intervals."""
from __future__ import annotations
import json
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path
from psycopg.types.json import Jsonb

ROOT=Path(__file__).resolve().parents[1]
POLICY=json.loads((ROOT/'data/price-location.json').read_text())
CATALOG=json.loads((ROOT/'data/market-catalog.json').read_text())
SERIES={(s['instrumentId'],s['timeframe']):s for s in CATALOG['series'] if s['selectionPolicy']==POLICY['seriesSelectionPolicy'] and s['instrumentId'] in {i['id'] for i in POLICY['instruments']}}
UTC=timezone.utc

def normalise(values,tf,acquired,rejected=None,continuous=False):
    bars={};raw_rows={};conflicted=set()
    duration=timedelta(hours=4) if tf=='H4' else timedelta(days=1)
    for v in values:
        try:
            parsed=datetime.fromisoformat(v['datetime'])
            dt=parsed.replace(tzinfo=UTC) if parsed.tzinfo is None else parsed.astimezone(UTC)
            if dt.minute or dt.second or dt.microsecond or (tf=='D1' and dt.hour):raise ValueError('off-grid-time')
            if dt>acquired:raise ValueError('future-bar')
            o,h,l,c=[float(v[k]) for k in ('open','high','low','close')]
            if not all(math.isfinite(x) and x>0 for x in (o,h,l,c)) or h<max(o,l,c) or l>min(o,h,c):raise ValueError('invalid-ohlc')
            if continuous and tf=='H4' and dt.hour%4:raise ValueError('off-grid-time')
            if not continuous:
                if tf=='D1' and dt.weekday()>=5:continue
                if tf=='H4' and (dt.weekday()==5 or dt.weekday()==6 and dt.hour<20):continue
                if tf=='H4' and dt.weekday()>=5 and h==l:continue
            b={'start':dt.isoformat(),'end':(dt+duration).isoformat(),'open':o,'high':h,'low':l,'close':c}
            key=b['start']
            if key in conflicted:raise ValueError('conflicting-source-row')
            if key in bars and bars[key]!=b:
                del bars[key];conflicted.add(key)
                if rejected is not None:rejected.append({'reason':'conflicting-source-row','raw':raw_rows[key]})
                raise ValueError('conflicting-source-row')
            bars[key]=b;raw_rows[key]=v
        except (ValueError,KeyError,TypeError) as error:
            if rejected is None:raise
            rejected.append({'reason':str(error) if isinstance(error,ValueError) else 'invalid-row','raw':v})
    return [bars[t] for t in sorted(bars)]


def store(conn,item,tf,bars,stamp,window_start,window_end,rejected=None,series=None):
    s=series or SERIES[(item['id'],tf)]
    history=bars[-1]['end']<(stamp-timedelta(days=2)).isoformat()
    payload={'instrumentId':item['id'],'symbol':item['symbol'],'seriesId':s['id'],'timeframe':tf,
      'timezone':'UTC','sessionId':s['sessionId'],'acquiredAt':stamp.isoformat(),
      'requestedFrom':window_start.isoformat(),'requestedTo':window_end.isoformat(),'rejected':rejected or [],'bars':bars}
    conn.execute("""insert into fx_tracker_cache(key,generated_at,provider,transport,payload)
      values(%s,%s,%s,'manual-refresh',%s) on conflict(key) do update set
      generated_at=excluded.generated_at,provider=excluded.provider,transport=excluded.transport,payload=excluded.payload,imported_at=now()
      where excluded.generated_at>fx_tracker_cache.generated_at""",('poi:'+item['id']+':'+tf+(':history' if history else ''),stamp,s['providerLabel'],Jsonb(payload)))

def fetch_page(mc,batch,tf,start,end):
    if not mc.TD_KEY:raise ValueError('Provider not configured')
    params={'interval':'4h' if tf=='H4' else '1day',
      'outputsize':5000,'timezone':'UTC','start_date':start.strftime('%Y-%m-%d %H:%M:%S'),
      'end_date':end.strftime('%Y-%m-%d %H:%M:%S')}
    raw=mc.request_td([item['symbol'] for item in batch],**params)
    stamp=datetime.now(UTC)
    return {item['id']:(raw if len(batch)==1 else raw.get(item['symbol'],{})) for item in batch},stamp

def refresh(conn,mc,heartbeat,pilot=False,force=False):
    now=datetime.now(UTC);items=[x for x in POLICY['instruments'] if not pilot or x['id'] in ['eur-usd','eur-jpy']]
    total=len(items)*2;completed=0;failed=[];success=0;updated=0;errors=[]
    for tf in ['D1','H4']:
        # D1 uses the UTC date boundary; H4 supplies the live quote. A late-session
        # D1 request can otherwise include the provider's next labelled day.
        request_end=now.replace(hour=0,minute=0,second=0,microsecond=0) if tf=='D1' else now
        years=POLICY['d1Years'] if tf=='D1' else POLICY['h4Years'];target=now.replace(year=now.year-years,hour=0,minute=0,second=0,microsecond=0)
        for offset in range(0,len(items),8):
            batch=items[offset:offset+8];heartbeat('Checking '+tf,completed,failed,total)
            pending={}
            for item in batch:
                s=SERIES[(item['id'],tf)]
                known=conn.execute("select min(bar_start),max(bar_start) from market_interval_bar_revisions where series_slug=%s",(s['id'],)).fetchone()
                # A restart resumes the missing older window; complete history only asks a short overlap.
                if not force and known[0] and known[0]<=target+timedelta(days=4):
                    latest=conn.execute("select generated_at,jsonb_array_length(coalesce(payload->'rejected','[]'::jsonb)) from fx_tracker_cache where key=%s",('poi:'+item['id']+':'+tf,)).fetchone()
                    if tf=='D1' and latest and latest[0].date()==now.date() and latest[1]==0:completed+=1;success+=1;continue
                    pending[item['id']]={'start':max(target,known[1]-timedelta(days=7)),'end':request_end,'item':item,'ok':True}
                else:
                    pending[item['id']]={'start':target,'end':known[0]-timedelta(seconds=1) if known[0] and not force else request_end,'item':item,'ok':True}
            # Per-symbol pagination makes no completeness claim from requested outputsize.
            rounds=0
            while pending and rounds<8:
                rounds+=1
                # Equal endpoints can share a credit-bounded request; individual follow-ups retain exact cutoffs.
                groups={}
                for state in pending.values():groups.setdefault((state['start'],state['end']),[]).append(state['item'])
                next_pending={}
                for (start,end),group in groups.items():
                    heartbeat('Loading '+tf,completed,failed,total)
                    try:responses,stamp=fetch_page(mc,group,tf,start,end)
                    except Exception as error:
                        errors.append({'input':'Twelve Data '+tf,'code':getattr(mc,'failure_code',lambda _: 'price-request-failed')(error)})
                        responses={};stamp=datetime.now(UTC)
                    for item in group:
                        try:
                            node=responses.get(item['id'],{});values=node.get('values',[])
                            if not values:raise ValueError('Empty source window')
                            rejected=[]
                            bars=normalise(values,tf,stamp,rejected)
                            if not bars:raise ValueError('No usable source bars')
                            store(conn,item,tf,bars,stamp,start,end,rejected);updated+=1
                            earliest=datetime.fromisoformat(bars[0]['start'])
                            if earliest>start+timedelta(days=4) and len(values)>=5000:
                                next_pending[item['id']]={'start':start,'end':earliest-timedelta(seconds=1),'item':item,'ok':True}
                            else:
                                if earliest>start+timedelta(days=4):raise ValueError('History is truncated')
                                completed+=1;success+=1
                        except Exception as error:
                            code=str(error) if str(error) in ('Empty source window','No usable source bars','History is truncated') else 'candle-validation-or-storage-failed'
                            errors.append({'input':item['symbol']+' '+tf,'code':code})
                            completed+=1;failed.append(item['symbol']+' '+tf)
                    heartbeat('Saved '+tf,completed,failed,total)
                pending=next_pending
            for state in pending.values():completed+=1;failed.append(state['item']['symbol']+' '+tf)
    heartbeat('Screening updated' if not failed else 'Some screening data unavailable',completed,failed,total)
    return {'completed':completed,'failed':failed,'success':success,'total':total,'pages':updated,'errors':errors}
