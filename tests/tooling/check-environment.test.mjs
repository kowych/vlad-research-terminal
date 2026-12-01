import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkEnvironment} from '../../scripts/check-environment.mjs';

const marker='11111111-1111-4111-8111-111111111111';
const working = 'postgresql://owner:private@localhost:5432/muklanovich_research';
test('missing explicit test URL never falls back to the working database', () => {
  assert.throws(() => checkEnvironment({DATABASE_URL:working}), /explicit TEST_DATABASE_URL/);
});
test('full mode selects only the explicit fixture database for every child', () => {
  const target = 'postgresql://research_test_runner:private@127.0.0.1:55432/research_test_stage1';
  const source = {TEST_INSTANCE_ID:marker, PGHOST:'remote.example', PGOPTIONS:'-c bad=1', DATABASE_URL:working, TEST_DATABASE_URL:target, CALENDAR_TEST_DATABASE_URL:working};
  const env = checkEnvironment(source);
  for (const key of ['DATABASE_URL','TEST_DATABASE_URL','CALENDAR_TEST_DATABASE_URL']) assert.equal(env[key],target);
  assert.equal(source.DATABASE_URL,working);
  assert.equal(env.AUTO_DATA_REFRESH_ENABLED,'0');
  assert.equal(env.PYTHONDONTWRITEBYTECODE,'1');
  assert.equal(env.PGHOST,undefined);assert.equal(env.PGOPTIONS,undefined);
});
test('fast mode removes all inherited database targets without mutating the caller', () => {
  const source = {DATABASE_URL:working, TEST_DATABASE_URL:working, CALENDAR_TEST_DATABASE_URL:working, FX_TRACKER_PYTHON:'/fixture/python'};
  const env = checkEnvironment(source,{fast:true});
  for (const key of ['DATABASE_URL','TEST_DATABASE_URL','CALENDAR_TEST_DATABASE_URL']) assert.equal(Object.hasOwn(env,key),false);
  assert.equal(source.DATABASE_URL,working);
  assert.equal(env.FX_TRACKER_PYTHON,source.FX_TRACKER_PYTHON);
});
const safeTarget='postgresql://research_test_runner:secret@127.0.0.1:55432/research_test';
const safeEnvironment={TEST_INSTANCE_ID:marker,TEST_DATABASE_URL:safeTarget};
for(const [field,patch] of [
 ['host',{TEST_DATABASE_URL:safeTarget.replace('127.0.0.1','remote.example')}],
 ['port',{TEST_DATABASE_URL:safeTarget.replace(':55432',':5432')}],
 ['role',{TEST_DATABASE_URL:safeTarget.replace('research_test_runner','owner')}],
 ['database',{TEST_DATABASE_URL:safeTarget.replace('/research_test','/muklanovich_research')}],
 ['protocol',{TEST_DATABASE_URL:safeTarget.replace('postgresql:','https:')}],
 ['query host override',{TEST_DATABASE_URL:safeTarget+'?host=remote.example'}],
 ['query options override',{TEST_DATABASE_URL:safeTarget+'?options=-c%20search_path%3Dpublic'}],
 ['query database override',{TEST_DATABASE_URL:safeTarget+'?database=muklanovich_research'}],
 ['fragment',{TEST_DATABASE_URL:safeTarget+'#redirect'}],
 ['instance marker',{TEST_INSTANCE_ID:'invalid'}],
 ['missing marker',{TEST_INSTANCE_ID:undefined}],
 ['invalid URL',{TEST_DATABASE_URL:'not-a-url'}],
])test('rejects one unsafe database field: '+field,()=>{
 assert.throws(()=>checkEnvironment({...safeEnvironment,...patch}),error=>!error.message.includes('secret'));
});
test('accepts the isolated role/port/marker and IPv6 loopback', () => {
  for (const host of ['localhost','127.0.0.1','[::1]']) assert.ok(checkEnvironment({TEST_INSTANCE_ID:marker,TEST_DATABASE_URL:`postgresql://research_test_runner@${host}:55432/research_test`}).DATABASE_URL);
});
test('real runner rejects before Python, database connection, type generation or tests', () => {
  const cwd = fileURLToPath(new URL('../../',import.meta.url));
  for (const target of ['',working]) {
    const child = spawnSync(process.execPath,['scripts/check.mjs'],{cwd,encoding:'utf8',timeout:10000,
      env:{...process.env,DATABASE_URL:working,TEST_DATABASE_URL:target,FX_TRACKER_PYTHON:'/nonexistent/fixture-python'}});
    assert.equal(child.status,1);
    assert.equal(child.error,undefined);
    const output = child.stdout+child.stderr;
    assert.match(output,/explicit TEST_DATABASE_URL|explicit local research_test/);
    assert.doesNotMatch(output,/CHECK |ENOENT|private|postgresql:\/\//);
  }
});

test('real bootstrap rejects unsafe targets before database initialization or Python', () => {
  const cwd = fileURLToPath(new URL('../../',import.meta.url));
  for (const target of ['',working,
    'postgresql://fixture:secret@remote.example/research_test',
    'postgresql://fixture:secret@localhost/research_test?host=remote.example',
    'postgresql://fixture:secret@localhost/research_test?options=-c%20search_path%3Dpublic',
    'https://fixture:secret@localhost/research_test']) {
    const child = spawnSync(process.execPath,['scripts/check-db-init.mjs'],{cwd,encoding:'utf8',timeout:10000,
      env:{...process.env,DATABASE_URL:working,TEST_DATABASE_URL:target,FX_TRACKER_PYTHON:'/nonexistent/fixture-python'}});
    assert.equal(child.status,1);
    assert.equal(child.error,undefined);
    const output = child.stdout+child.stderr;
    assert.match(output,/explicit TEST_DATABASE_URL|explicit local research_test/);
    assert.doesNotMatch(output,/initialized|ENOENT|ECONN|ENOTFOUND|secret|private|postgresql:\/\//);
  }
});
