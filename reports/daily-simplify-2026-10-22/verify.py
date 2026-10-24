from pathlib import Path
import json,hashlib
p=Path(__file__).resolve().parent
m=json.loads((p/'manifest.json').read_text())
for name,digest in m['artifacts'].items():assert hashlib.sha256((p/name).read_bytes()).hexdigest()==digest,name
s=json.loads((p/'summary.json').read_text())
assert 'PASS full quality gate; no live provider calls.' in (p/'full-check.log').read_text()
assert 'PASS 24 process checks' in (p/'lifecycle.log').read_text()
assert s['nodeTests']==422 and s['pythonTests']==215
assert len(s['current'])==10 and len(s['withheld'])==4 and 'aud-usd' in s['current']
assert s['leanBytes']<100000 and s['baselineFullSnapshotBytes']>1500000
assert s['dayActualUsd']<=s['dailyCapUsd']
print('PASS artifact hashes, full gate, 24 lifecycle cases, compact payload, retained/withheld counts and budget')
