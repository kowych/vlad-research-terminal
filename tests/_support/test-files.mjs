import {readdirSync} from 'node:fs';
import path from 'node:path';

// Pair research is archived: Refresh skips it ("archived AI analysis is not executed", lib/fx-tracker/manual-refresh.server.ts).
// Its suites stay in the repo for a possible revival but are not part of the quality gate. See docs/test-failures-20261130.md.
export const ARCHIVED_TESTS=['tests/market/pair-research.test.mjs','tests/market/pair-research-queue.test.mjs','tests/market/pair-research-status.test.mjs','tests/market/pair-research-validity.test.mjs'];

export function testFiles(){
 return ['tests','app/prototype'].flatMap(root=>readdirSync(root,{recursive:true})
  .map(name=>path.join(root,name).replaceAll(path.sep,'/')))
  .filter(file=>!file.split('/').some(part=>['_support','fixtures','worker-fixture','__pycache__'].includes(part)))
  .filter(file=>!ARCHIVED_TESTS.includes(file))
  .filter(file=>/\.test\.(mjs|py)$|\/test_[^/]+\.py$|\.integration\.mjs$|(?:^|\/)(?:integration|[^/]+-http)\.mjs$/.test(file)).sort();
}
