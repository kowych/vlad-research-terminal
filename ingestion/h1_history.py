"""Offline source normalization. Never fetch or modify a source file."""
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

WARSAW = ZoneInfo('Europe/Warsaw')

def timestamp(value):
    local = datetime.strptime(value, '%Y-%m-%d %H:%M:%S')
    a, b = local.replace(tzinfo=WARSAW, fold=0), local.replace(tzinfo=WARSAW, fold=1)
    if a.utcoffset() != b.utcoffset():
        return None  # ambiguous or nonexistent clock hour: never invent its fold
    if a.astimezone(timezone.utc).astimezone(WARSAW).replace(tzinfo=None) != local:
        return None
    return int(a.timestamp()*1000)

def read_history(vault):
    base = Path(vault)/'morning-digest'
    result, sources, audit = {}, [], {}
    for pair in ['XAU/USD', 'EUR/USD']:
        symbol = pair.replace('/', '')
        result[pair] = {}
        for kind, paths in [('h1', [base/'backtest_v11_data'/folder/(symbol+'.json') for folder in ['H1_hist', 'H1']]),
                            ('m5', [base/'backtest_m5_data'/(symbol+'.json')])]:
            merged, duplicates, ambiguous, invalid, weekend = {}, 0, 0, 0, 0
            for file in paths:
                raw = file.read_bytes(); rows = json.loads(raw)
                sources.append({'path':str(file),'sha256':hashlib.sha256(raw).hexdigest(),'rows':len(rows)})
                for row in rows:
                    ts, o, h, low, c = row
                    if datetime.fromisoformat(ts).weekday() >= 5:
                        weekend += 1; continue
                    t = timestamp(ts)
                    if t is None:
                        ambiguous += 1; continue
                    record = {'t':t,'o':o,'h':h,'l':low,'c':c}
                    if t in merged:
                        if merged[t] != record:
                            raise ValueError('Conflicting historical overlap: '+pair+' '+ts)
                        duplicates += 1
                    else:
                        merged[t] = record
            result[pair][kind] = [merged[t] for t in sorted(merged)]
            audit[pair+':'+kind] = {'duplicates':duplicates,'ambiguousClockRows':ambiguous,'invalid':invalid,'weekendRows':weekend,'rows':len(merged)}
    return {'series':result,'sources':sources,'audit':audit}

if __name__ == '__main__':
    print(json.dumps(read_history(sys.argv[1]),separators=(',',':')))
