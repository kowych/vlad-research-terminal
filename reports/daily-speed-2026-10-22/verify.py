import json,hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
m=json.loads((p/'manifest.json').read_text())
for f,h in m['artifacts'].items():assert hashlib.sha256((p/f).read_bytes()).hexdigest()==h,f
s=json.loads((p/'status.json').read_text());prod=json.loads((p/'production.json').read_text());dev=json.loads((p/'development.json').read_text());profile=json.loads((p/'profile-before.json').read_text())
assert s['targetedTests']==60 and s['paidCallsThisTask']==0 and s['dayActualMicrousd']==163228
assert 'ℹ pass 60' in (p/'tests.log').read_text()
assert 'PASS Daily cache SQL/thread:' in (p/'cache-sql.log').read_text()
assert 'Pair SQL:' in (p/'research-sql.log').read_text()
assert 'Positions acceptance passed' in (p/'positions-sql.log').read_text()
assert 'PASS production worker/streaming/shared cache' in (p/'build.log').read_text()
assert profile['totalMs']>3000 and profile['queryMs']<1000
assert prod['cold']['firstByteMs']<1000 and prod['statusDuringColdCalculation']['totalMs']<1000
assert prod['warmApi']['cache']=='hit' and prod['warmPage']['totalMs']<1000
assert dev['repeatPage']['totalMs']<1000 and len(prod['currentPairs'])==10
assert all(prod['validUntil'].values())
print('PASS artifact hashes, CPU diagnosis, 60 tests, SQL/thread/deadline checks, responsive cold streaming, warm latency and unchanged paid spend')
