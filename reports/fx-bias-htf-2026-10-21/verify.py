from pathlib import Path
import json, hashlib
root=Path(__file__).resolve().parent
manifest=json.loads((root/'manifest.json').read_text())
for name,digest in manifest['sha256'].items():
 assert hashlib.sha256((root/name).read_bytes()).hexdigest()==digest,name
status=json.loads((root/'final-status.json').read_text())
assert status['current']==status['validation']['reused']==9
assert status['validation']['created'] is False
assert status['availableMacro']==45 and status['verifiedLatest']==11
assert status['budget']['actual']==403670 and status['budget']['held']==0
assert len(status['retainedPrevious'])==len(status['withheld'])==5
changed=[q for q in status['quoteReplay'] if q['oldPrice']!=q['newPrice']]
assert len(changed)==14 and sum(q['current'] for q in changed)==9
assert all((q['oldPrice']>q['ma20'])==(q['newPrice']>q['ma20']) for q in changed if q['current'])
assert all((q['oldPrice']<q['ma20'])==(q['newPrice']<q['ma20']) for q in changed if q['current'])
assert status['api']['status']==200 and status['api']['current']==9
print('PASS artifact hashes,14 changed quotes,9 retained current reviews,$0 revalidation,45/11 release coverage and bounded actual spend')
