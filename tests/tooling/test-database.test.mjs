import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const files=JSON.parse(readFileSync(new URL('../_support/database-entrypoints.json',import.meta.url),'utf8'));
for(const file of files)test('direct DB entrypoint refuses operational fallback: '+file,()=>{
 const env={...process.env,DATABASE_URL:'postgresql://sentinel:SHOULD_NOT_LEAK_123@127.0.0.1:5432/muklanovich_research'};
 delete env.TEST_DATABASE_URL;delete env.CALENDAR_TEST_DATABASE_URL;delete env.TEST_INSTANCE_ID;
 const python=process.env.FX_TRACKER_PYTHON||root+'.venv/bin/python';
 const child=spawnSync(file.endsWith('.py')?python:process.execPath,[...(file.endsWith('.py')?['-B']:[]),file],{cwd:root,env,encoding:'utf8',timeout:10000});
 assert.equal(child.error,undefined);assert.notEqual(child.status,0);
 assert.match(child.stderr,/explicit TEST_DATABASE_URL|Explicit isolated TEST_DATABASE_URL/);
 assert.doesNotMatch(child.stdout+child.stderr,/SHOULD_NOT_LEAK_123|ECONN|ENOTFOUND|Retained|PASS /);
});
