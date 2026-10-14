// End-to-end automatic period -> retained reader -> numeric comparison. Isolated, no network.
import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {createRequire} from 'node:module';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
if(!process.env.CALENDAR_TEST_DATABASE_URL)throw Error('Isolated calendar DB required');
const fixture=spawnSync(process.env.FX_TRACKER_PYTHON||'.venv/bin/python',['-c',`
import importlib.util,json,os
from pathlib import Path
from datetime import timedelta
spec=importlib.util.spec_from_file_location('cpi_test',Path('tests/calendar/test_cpi_period.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
t=m.Acceptance();t.setUp()
for name in ['033_ff_calendar_results.sql']:t.conn.execute((m.ROOT/'database/migrations'/name).read_text())
t.save()
r=t.conn.execute('select id,occurrence_id,snapshot_id from calendar_event_revisions').fetchone();baseline=t.release-timedelta(hours=1)
# Explicit synthetic pre-release knowledge, never applied to working data.
t.conn.execute('update calendar_event_revisions set observed_at=%s,available_at=%s where id=%s',(baseline,baseline,r[0]))
t.conn.execute('update calendar_source_snapshots set acquired_at=%s,available_at=%s where id=%s',(baseline,baseline,r[2]))
snap=t.conn.execute("insert into calendar_result_source_snapshots(source_url,payload_hash,raw_payload,acquired_at,available_at) values('https://www.forexfactory.com/calendar','cpi-fixture','{}',clock_timestamp()-interval '3 seconds',clock_timestamp()-interval '3 seconds') returning id").fetchone()[0]
t.conn.execute("insert into calendar_event_results(occurrence_id,matched_revision_id,forecast_revision_id,snapshot_id,provider_event_id,content_hash,actual_text,actual_numeric,unit,measure,observed_at,available_at,raw_payload) values(%s,%s,%s,%s,'987654','cpi-fixture','3.2%%',3.2,'percent','CPI y/y',clock_timestamp()-interval '3 seconds',clock_timestamp()-interval '3 seconds','{}')",(r[1],r[0],r[0],snap))
before=t.conn.execute('select clock_timestamp()').fetchone()[0]
result=m.cpi.refresh(t.conn,lambda:t.page);assert result['linked']==1
print(json.dumps({'schema':t.schema,'occurrence':str(r[1]),'before':before.isoformat()}));t.tearDown()
`],{encoding:'utf8',env:process.env});
if(fixture.status!==0)throw Error(fixture.stderr);
const f=JSON.parse(fixture.stdout);const url=new URL(process.env.CALENDAR_TEST_DATABASE_URL);url.searchParams.set('options','-c search_path='+f.schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
try{const {readRelease}=await import(moduleUrl(new URL('../../lib/calendar/release.server.ts',import.meta.url)));
 const now=await readRelease(f.occurrence);assert(now.period.source_snapshot_id);assert.equal(now.period.rule_version,'bls-cpi-period-v1');assert.equal(now.comparison.label,'+0.2 percentage points');
 const earlier=await readRelease(f.occurrence,f.before);assert.equal(earlier.period,null);assert.equal(earlier.comparison.available,false);
 console.log('Automatic CPI reader acceptance passed: linked BLS snapshot, matching saved expectation, numeric outcome, and historical withholding. Retained fixture: '+JSON.stringify(f));
}finally{await globalThis.macroPool?.end();}
