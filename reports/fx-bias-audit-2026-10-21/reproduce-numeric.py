"""Frozen independent arithmetic; no network, database, or production calculations."""
import json
from decimal import Decimal as D
from statistics import median
from pathlib import Path
from datetime import datetime
p=json.loads(Path(__file__).with_name('evidence.json').read_text())
packet=p['plan']['packet'];bars={b['id']:b for b in p['maBars']['rows']}
parse=lambda t:datetime.fromisoformat(t.replace('Z','+00:00'))
ma=[]
for fact in packet['facts']:
    if fact['kind']!='technical':continue
    t=fact['data'];ids=t['ma20Window']['barIds'];bs=[bars[i] for i in ids]
    assert len(bs)==len(set(ids))==20
    assert all(parse(b['bar_end'])<=parse(b['collected'])<=parse(packet['cutoff']) and parse(b['available'])<=parse(packet['cutoff']) for b in bs)
    expected=sum(D(b['close']) for b in bs)/20
    assert abs(expected-D(str(t['ma20'])))<D('1e-12')
    ma.append(fact['id'])
fs=[f['data'] for f in packet['facts'] if f['kind']=='monetary']
levels={f['currency']:D(str(f['forward']['percent'] if f.get('forward') else f['policyRate'])) for f in fs}
changes={f['currency']:D(str(f['change6m'])) for f in fs}
mid=median(levels.values());change=median(changes.values())
for f in fs:
    expected=max(D(0),min(D(10),D(5)+D('1.5')*(levels[f['currency']]-mid)+D('.5')*(changes[f['currency']]-change)))
    assert abs(expected-D(str(f['unroundedScore'])))<D('1e-12')
assert len(ma)==14 and len(fs)==9
print('PASS:14 SMA20 windows/280 confirmed stored bars and9 monetary scores. Session identity and forecasting value are not established by arithmetic.')
