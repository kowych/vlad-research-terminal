import {spawn} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {checkEnvironment} from './check-environment.mjs';
import {testFiles} from '../tests/_support/test-files.mjs';

const mode=process.argv[2];
if(process.argv.length!==3||!['unit','db','legacy-db'].includes(mode))throw Error('Usage: node scripts/check-tests.mjs unit | db | legacy-db');
const env=checkEnvironment(process.env,{fast:mode==='unit'});
const python=env.FX_TRACKER_PYTHON||path.join(process.cwd(),'.venv/bin/python');
async function run(command,args){
 await new Promise((resolve,reject)=>{
  const child=spawn(command,args,{env,stdio:'inherit'});
  child.once('error',()=>reject(Error('Test process unavailable')));
  child.once('exit',code=>code===0?resolve():reject(Error('Test process failed: '+args.at(-1))));
 });
}
// Only suites already converted to the real current schema belong in this list.
// The six other suites from the 2026-11-30 build snapshot were never committed to this branch.
const currentDatabase=['tests/journal/deal-line.integration.mjs','tests/journal/persistence-http.mjs','tests/research/daily-ai-read.integration.mjs'];
// Preserved during migration; these are NOT current-backend acceptance.
const legacyDatabase=[
 'tests/providers/acceptance.integration.mjs',
 'tests/fx-tracker/daily-read.integration.mjs',
 'tests/calendar/weekly-refresh.integration.mjs',
 'tests/calendar/repository.integration.mjs',
 'tests/calendar/cpi-release.integration.mjs',
 'tests/positions/integration.mjs',
 'tests/market/economies.integration.mjs',
 'tests/market/economy-history.integration.mjs',
 'tests/market/monetary-support.integration.mjs',
 'tests/market/rate-expectations.integration.mjs',
 'tests/market/pair-research.integration.mjs',
 'tests/market/currency-ranking.integration.mjs',
 'tests/market/fundamental-audit.integration.mjs',
 'tests/market/macro-regime.integration.mjs',
 'tests/market/macro-reader.integration.mjs',
 'tests/market/macro-native.integration.mjs',
 'tests/market/price-location.integration.mjs',
 'tests/market/news-context.integration.mjs',
 'tests/market/news-timelines.integration.mjs',
 'tests/market/world-news.integration.mjs',
 'tests/market/news-refresh.integration.mjs',
 'tests/fx-tracker/lifecycle.integration.mjs',
];
const legacyPython=testFiles().filter(file=>file.endsWith('.py')&&readFileSync(file,'utf8').includes('from test_database import'));
// node --test skips a missing path without failing, so a listed suite that is absent must fail here.
const missing=(mode==='db'?currentDatabase:mode==='legacy-db'?legacyDatabase:[]).filter(file=>!existsSync(file));
if(missing.length)throw Error('Listed DB suites are missing: '+missing.join(', '));
try{
 if(mode==='unit'){
  const files=testFiles();
  console.log('UNIT: database cases in Python are explicitly skipped; no backend acceptance claimed.');
  console.log('External legacy SOURCE suite requires a separately supplied source directory and is excluded.');
  await run(process.execPath,['--test',...files.filter(f=>f.endsWith('.test.mjs'))]);
  for(const file of files.filter(f=>f.endsWith('.py')&&!f.endsWith('legacy-guards.test.py')))await run(python,['-B',file]);
 }else if(mode==='db'){
  console.log('CURRENT DB: '+currentDatabase.join(', '));
  await run(process.execPath,['tests/tooling/database-isolation.integration.mjs']);
  await run(process.execPath,['--test','--test-concurrency=1',...currentDatabase]);
  console.log('Legacy DB suites remain outside current-backend acceptance: '+legacyDatabase.length+'. Run check:legacy-db explicitly.');
 }else{
  console.log('LEGACY DB: unmigrated fixture/reader/workflow checks; may require old setup. Not current-backend acceptance.');
  for(const file of legacyDatabase)await run(process.execPath,[file]);
  for(const file of legacyPython)await run(python,['-B',file]);
 }
 console.log('PASS '+mode+' tests.');
}catch(error){console.error(error.message);process.exitCode=1;}
