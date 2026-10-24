import json,hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
m=json.loads((p/'manifest.json').read_text())
for f,h in m['artifacts'].items():assert hashlib.sha256((p/f).read_bytes()).hexdigest()==h,f
s=json.loads((p/'status.json').read_text());assert s['tests']==52 and s['paidCallsThisTask']==0 and s['dayActualMicrousd']==163228
assert s['currentCount']==10 and s['retainedCount']==14
for pair in s['pairs']:
 assert not pair['beforeCurrent'] and pair['afterCurrent'] and pair['sameRun'] and pair['samePublication'] and pair['sameCutoff'] and pair['sameActiveModelContract']
 assert pair['policy']=='htf-retention-v1'
 assert all(not c.startswith('h4-') for cs in pair['currentClaimCodes'].values() for c in cs)
assert 'ℹ pass 52' in (p/'tests.log').read_text()
assert 'Pair SQL:' in (p/'research-sql.log').read_text()
assert 'Positions acceptance passed' in (p/'positions-sql.log').read_text()
assert 'PASS isolated production build:' in (p/'build.log').read_text()
print('PASS hashes, same-contract three-pair renewal, unchanged publication, H4 prose removal, tests/SQL/build and zero new spend')
