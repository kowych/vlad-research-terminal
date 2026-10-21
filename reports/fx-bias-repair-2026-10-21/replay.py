"""Independent numeric/session replay. Retained JSON only; no network or database."""
import json, math, statistics
from collections import defaultdict
from datetime import datetime,timedelta,time,timezone
from pathlib import Path
from zoneinfo import ZoneInfo
root=Path(__file__).parent
packet=json.loads((root/'packet.json').read_text());accept=json.loads((root/'acceptance.json').read_text());raw=json.loads((root/'intervals.json').read_text())
def dt(s):return datetime.fromisoformat(s.replace('Z','+00:00'))
cutoff=dt(packet['cutoff']);zone=ZoneInfo('Australia/Sydney');groups=defaultdict(list);native={}
for b in raw:
 start,end=dt(b['start']),dt(b['end'])
 if end>cutoff or dt(b['collectedAt'])<end or dt(b['availableAt'])>cutoff:continue
 pair=b['series'].split('.')[0]
 if '.d1.' in b['series']:native[pair,start.date()]=b;continue
 local=start.astimezone(zone);label=local.date()-(timedelta(days=1) if local.hour<7 else timedelta())
 if label.weekday()<5:groups[pair,label].append(b)
derived=defaultdict(list)
for (pair,label),bars in groups.items():
 bars.sort(key=lambda b:dt(b['start']));start=datetime.combine(label,time(7),zone).astimezone(timezone.utc);end=datetime.combine(label+timedelta(days=1),time(7),zone).astimezone(timezone.utc)
 if len(bars)!=6 or end-start!=timedelta(days=1) or any(dt(b['start'])!=start+timedelta(hours=4*i) or dt(b['end'])!=start+timedelta(hours=4*(i+1)) for i,b in enumerate(bars)):continue
 derived[pair].append(dict(label=label.isoformat(),id='fx-h4-sydney07-v1:'+','.join(b['id'] for b in bars),start=start,end=end,open=bars[0]['open'],high=max(b['high'] for b in bars),low=min(b['low'] for b in bars),close=bars[-1]['close']))
for bars in derived.values():bars.sort(key=lambda b:b['start'])
rows=[]
for p in packet['pairs']:
 pair=p['id'];bars=derived[pair];s=next(f['data'] for f in packet['facts'] if f['id']=='structure:'+pair);ma=sum(b['close'] for b in bars[-20:])/20;slope=ma-sum(b['close'] for b in bars[-25:-5])/20;closes=[b['close'] for b in bars];path=sum(abs(a-b) for a,b in zip(closes[-11:-1],closes[-10:]));er=abs(closes[-1]-closes[-11])/path if path else 0
 assert [b['id'] for b in bars[-20:]]==s['ma20Window']['barIds'],pair
 for value,actual in [(ma,s['ma20']),(slope,s['maSlope']),(er,s['efficiency'])]:assert math.isclose(value,actual,rel_tol=1e-12,abs_tol=1e-12),(pair,value,actual)
 old=[b for (i,_),b in sorted(native.items(),key=lambda x:x[0][1]) if i==pair][-20:];old_ma=sum(b['close'] for b in old)/20 if len(old)==20 else None
 matched=0;differences=[]
 for b in bars:
  n=native.get((pair,datetime.fromisoformat(b['label']).date()))
  if not n:continue
  if all(math.isclose(b[k],n[k],rel_tol=1e-12,abs_tol=1e-12) for k in ['open','high','low','close']):matched+=1
  else:differences.append(b['label'])
 rows.append(dict(pair=pair,ma20=ma,previousNativeMa20=old_ma,maDifference=None if old_ma is None else ma-old_ma,slope=slope,er10=er,completeSessions=len(bars),matchingNativeDays=matched,differingNativeDates=differences))
scores=accept['scores']['rows'];median_rate=statistics.median(r['rate'] for r in scores);median_change=statistics.median(r['change'] for r in scores);changes=[]
for row in scores:
 expected=max(0,min(10,5+1.5*(row['rate']-median_rate)+.5*(row['change']-median_change)))
 assert math.isclose(expected,row['unroundedScore'],abs_tol=1e-12)
 changes.append(dict(currency=row['currency'],rate=row['rate'],change6m=row['change'],score=expected))
gaps=[]
for p in packet['pairs']:
 a,b=p['symbol'].split('/');s={r['currency']:r['score'] for r in changes};gap=s[a]-s[b];expected='neutral' if abs(gap)<1 else 'long' if gap>0 else 'short';assert expected==p['monetary'];gaps.append(dict(pair=p['id'],gap=gap,direction=expected))
out=dict(cutoff=packet['cutoff'],session='fx-h4-sydney07-v1',pairs=rows,scores=changes,gaps=gaps,verified=dict(ma20=14,slope=14,er10=14,scores=9,pairGaps=14),limits='Research Sydney07 clock reconstructed from six H4. Native daily discrepancies remain; not a verified broker/New York session. Missing days are not interpolated.')
(root/'numeric-replay.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(out['verified']))
