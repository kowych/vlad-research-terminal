import '../_support/database-test.mjs';
// Rollback-only database contract test; no real provider requests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import ts from 'typescript';
import pg from 'pg';

if (!process.env.CALENDAR_TEST_DATABASE_URL) throw new Error('CALENDAR_TEST_DATABASE_URL required');
const client = new pg.Client({connectionString: process.env.CALENDAR_TEST_DATABASE_URL});
await client.connect();
try {
  await client.query('begin');
  const schema = `calendar_read_test_${randomUUID().replaceAll('-','')}`;
  await client.query(`create schema ${schema}`);
  await client.query(`set local search_path to ${schema},public`);
  const sql = readFileSync(new URL('../../database/migrations/031_shared_ff_calendar.sql',import.meta.url),'utf8');
  await client.query(sql.replace(/^begin;/,'').replace(/commit;\s*$/,''));
  const extra = readFileSync(new URL('../../database/migrations/032_ff_calendar_refresh.sql',import.meta.url),'utf8');
  await client.query(extra.replace(/^begin;/,'').replace(/commit;\s*$/,''));
  await client.query(readFileSync(new URL('../../database/migrations/033_ff_calendar_results.sql',import.meta.url),'utf8').replace(/^begin;/,'').replace(/commit;\s*$/,''));
  await client.query(readFileSync(new URL('../../database/migrations/034_calendar_release_periods.sql',import.meta.url),'utf8').replace(/^begin;/,'').replace(/commit;\s*$/,''));
  await client.query(readFileSync(new URL('../../database/migrations/039_cpi_period_evidence.sql',import.meta.url),'utf8').replace(/^begin;/,'').replace(/commit;\s*$/,''));
  const now = Date.now();
  const iso = offset => new Date(now + offset * 60000).toISOString();
  const snapshot = randomUUID(), usd = randomUUID(), eur = randomUUID();
  await client.query(`insert into calendar_source_snapshots(id,source_slug,source_url,acquired_at,available_at,payload_hash,raw_payload,event_count)
    values($1,'forex-factory','https://nfs.faireconomy.media/ff_calendar_thisweek.json',$2,$3,'test','[]',2)`,[snapshot,iso(-60),iso(-30)]);
  for (const [id,currency] of [[usd,'USD'],[eur,'EUR']]) {
    await client.query(`insert into calendar_occurrences(id,source_slug,source_key,identity_version)
      values($1,'forex-factory',$2,'ff-local-day-v1')`,[id,JSON.stringify([currency,'cpi y/y','2026-10-06'])]);
    await client.query(`insert into calendar_event_revisions(occurrence_id,snapshot_id,observed_at,available_at,content_hash,title,currency_code,impact,
      provider_timestamp,provider_local_date,timing_precision,forecast_text,previous_text,release_status,raw_payload)
      values($1,$2,$3,$4,'old','CPI y/y',$5,'High',$6,'2026-10-06','unverified','3.0%','2.9%','unknown','{}')`,
      [id,snapshot,iso(-60),iso(-30),currency,iso(60)]);
  }
  globalThis.__calendarTestQuery = (text,values) => client.query(text,values);
  let code = ts.transpileModule(readFileSync(new URL('../../lib/calendar/repository.server.ts',import.meta.url),'utf8'),
    {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
  code = code.replace('import "server-only";','').replace('import { query } from "@/lib/database";',
    'const query = globalThis.__calendarTestQuery;');
  const {readFfCalendar} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  const range = {from:iso(-1440),to:iso(1440)};
  const page = await readFfCalendar({...range,limit:1});
  assert.equal(page.events.length,1); assert.equal(page.hasMore,true);
  const next = await readFfCalendar({...range,asOf:page.asOf,afterId:page.nextCursor,limit:1});
  assert.equal(next.events.length,1); assert.equal(next.hasMore,false);
  assert.notEqual(page.events[0].occurrenceId,next.events[0].occurrenceId);
  const filtered = await readFfCalendar({...range,currencies:['EUR'],limit:1});
  assert.equal(filtered.events[0].currency,'EUR'); assert.equal(filtered.hasMore,false);
  assert.equal(filtered.events[0].actual,null); assert.equal(filtered.events[0].timingPrecision,'unverified');
  assert.equal(filtered.coverage.lastSuccessfulCheckAt,null);
  const unavailable = await readFfCalendar({...range,asOf:iso(-45)});
  assert.equal(unavailable.events.length,0); assert.equal(unavailable.coverage.status,'missing');
  // Changed forecast retains the original known-as-of version.
  const newer = randomUUID();
  await client.query(`insert into calendar_source_snapshots(id,source_slug,source_url,acquired_at,available_at,payload_hash,raw_payload,event_count)
    values($1,'forex-factory','https://nfs.faireconomy.media/ff_calendar_thisweek.json',$2,$3,'new','[]',1)`,[newer,iso(-20),iso(-10)]);
  await client.query(`insert into calendar_event_revisions(occurrence_id,snapshot_id,observed_at,available_at,content_hash,title,currency_code,impact,
    provider_timestamp,provider_local_date,timing_precision,forecast_text,previous_text,release_status,raw_payload)
    values($1,$2,$3,$4,'new','CPI y/y','USD','High',$5,'2026-10-06','unverified','3.1%','2.9%','unknown','{}')`,
    [usd,newer,iso(-20),iso(-10),iso(-2)]);
  const before = await readFfCalendar({...range,currencies:['USD'],asOf:iso(-25)});
  const after = await readFfCalendar({...range,currencies:['USD']});
  assert.equal(before.events[0].forecast,'3.0%'); assert.equal(after.events[0].forecast,'3.1%');
  assert.equal(before.events[0].occurrenceId,after.events[0].occurrenceId);
  assert.notEqual(before.events[0].revisionId,after.events[0].revisionId);
  assert.equal(after.events[0].elapsedByProviderTimestamp,true);
  assert.equal(after.events[0].releaseStatus,'unknown');
  const elapsed = await readFfCalendar({from:iso(-1440),to:iso(0)});
  assert.equal(elapsed.events.length,1); // Elapsed today remains visible, not falsely released.
  await assert.rejects(readFfCalendar({...range,from:'2026-10-05'}),/offset/);
  await assert.rejects(readFfCalendar({...range,limit:0}),/size/);
  await client.query(`update calendar_source_snapshots set membership_complete=true,provider_week_start='2026-10-04' where id=$1`,[newer]);
  await client.query('insert into calendar_snapshot_members(snapshot_id,occurrence_id) values($1,$2)',[newer,usd]);
  // Only the latest week's members are current; vanished rows stay readable historically.
  const current = await readFfCalendar(range);
  assert.deepEqual(current.events.map(e=>e.currency),['USD']);
  const membershipRange={from:'2026-10-04T00:00:00Z',to:'2026-10-11T00:00:00Z'};
  const membership=await readFfCalendar(membershipRange);
  assert.equal(membership.coverage.scheduleWeeks[0].fromDate,'2026-10-04');assert.equal(membership.coverage.scheduleWeeks[0].toDate,'2026-10-11');assert.equal(membership.coverage.scheduleWeeks[0].snapshotId,newer);
  assert.equal((await readFfCalendar({...membershipRange,asOf:iso(-25)})).coverage.scheduleWeeks.length,0,'Future weekly membership cannot clear an earlier screen');
  assert.equal((await readFfCalendar({...range,asOf:iso(-25)})).events.length,2);
  await client.query(`update calendar_refresh_state set last_successful_check_at=$1,updated_at=$2`,[iso(-10),iso(-5)]);
  assert.equal((await readFfCalendar(range)).coverage.lastSuccessfulCheckAt,iso(-10));
  assert.equal((await readFfCalendar({...range,asOf:iso(-25)})).coverage.lastSuccessfulCheckAt,null);
  const resultSnapshot=randomUUID(),resultId=randomUUID();
  const matched=(await client.query('select id from calendar_event_revisions where occurrence_id=$1 order by observed_at desc limit 1',[usd])).rows[0].id;
  const baseline=(await client.query('select id from calendar_event_revisions where occurrence_id=$1 order by observed_at limit 1',[usd])).rows[0].id;
  await client.query(`insert into calendar_result_source_snapshots(id,source_url,acquired_at,available_at,payload_hash,raw_payload)
    values($1,'https://www.forexfactory.com/calendar?week=this',$2,$3,'results','[]')`,[resultSnapshot,iso(-8),iso(-6)]);
  await client.query(`insert into calendar_event_results(id,occurrence_id,matched_revision_id,forecast_revision_id,snapshot_id,provider_event_id,
    observed_at,available_at,content_hash,actual_text,actual_numeric,unit,measure,reported_forecast_text,reported_previous_text,revised_previous_text,raw_payload)
    values($1,$2,$3,$4,$5,'123',$6,$7,'result-v1','3.2%',3.2,'percent','CPI y/y','3.1%','2.9%','2.8%','{}')`,
    [resultId,usd,matched,baseline,resultSnapshot,iso(-8),iso(-6)]);
  const withResult=(await readFfCalendar(range)).events[0];
  assert.equal(withResult.actual,'3.2%');assert.equal(withResult.forecast,'3.0%');assert.equal(withResult.previous,'2.8%');
  assert.equal(withResult.result.forecastRevisionId,baseline);assert.equal(withResult.result.previousBeforeRelease,'2.9%');
  assert.equal(withResult.result.referencePeriod,null);assert.equal(withResult.releaseStatus,'reported');
  assert.equal((await readFfCalendar({...range,asOf:iso(-7)})).events[0].actual,null);
  const {moduleUrl}=await import('../fx-tracker/module-loader.mjs');
  const comparisonUrl=moduleUrl(new URL('../../lib/calendar/comparison.ts',import.meta.url));
  let releaseCode=ts.transpileModule(readFileSync(new URL('../../lib/calendar/release.server.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
  releaseCode=releaseCode.replace('import "server-only";','').replace('import { query } from \'@/lib/database\';','const query=globalThis.__calendarTestQuery;').replace("from './comparison'",`from '${comparisonUrl}'`);
  const {readRelease,readReleaseArchive}=await import(`data:text/javascript;base64,${Buffer.from(releaseCode).toString('base64')}`);
  assert.equal(await readRelease('bad-id'),null);
  assert.equal(await readRelease(randomUUID()),null);
  assert.equal(await readRelease(usd,iso(-45)),null);
  await client.query('update calendar_event_revisions set provider_timestamp=$1 where id=$2',[iso(-9),matched]);
  let detail=await readRelease(usd);
  assert.equal(detail.latest.actual_text,'3.2%');assert.equal(detail.comparison.available,false);
  assert.equal(detail.baselineSameEvent,false); // Baseline linked to an earlier schedule cannot compare.
  await client.query('update calendar_event_revisions set provider_timestamp=$1 where id=$2',[iso(-9),baseline]);
  await client.query(`insert into calendar_release_period_evidence(occurrence_id,matched_revision_id,period_label,period_start,period_end,source_url,evidence_note,observed_at,available_at)
    values($1,$2,'September 2026','2026-09-01','2026-09-30','https://example.org/official-release','Isolated verified-period fixture',$3,$4)`,[usd,matched,iso(-4),iso(-3)]);
  detail=await readRelease(usd);assert.equal(detail.comparison.label,'+0.2 percentage points');
  assert.equal(detail.resultHistory[0].revised_previous_text,'2.8%');assert.equal(detail.scheduleHistory.length,2);
  assert.equal((await readRelease(usd,iso(-5))).comparison.available,false); // Period evidence not yet known.
  assert.equal((await readRelease(usd,iso(-7))).latest,null); // Result availability cutoff.
  assert.equal((await readReleaseArchive('USD')).events[0].occurrence_id,usd);
  await assert.rejects(readReleaseArchive('INVALID'),/currency/);
  await assert.rejects(readRelease(usd,'2026-10-05'),/as-of/);
  await client.query(`update calendar_event_revisions set provider_timestamp=$1 where id=$2`,[iso(15),matched]);
  assert.equal((await readRelease(usd)).latest,null); // Future schedule cannot claim a current result.
  assert.equal((await readRelease(usd)).comparison,null); // History remains retained separately.
  const {resultContracts}=await import(moduleUrl(new URL('../../lib/calendar/result-contracts.ts',import.meta.url)));
  for(const currency of ['EUR','GBP','JPY','CHF','CAD','AUD','NZD']) {
    const contract=resultContracts.entries.find(e=>e.currency===currency && e.unit==='percent');
    const occurrence=randomUUID(),revision=randomUUID();
    await client.query(`insert into calendar_occurrences(id,source_slug,source_key,identity_version) values($1,'forex-factory',$2,'ff-local-day-v1')`,[occurrence,currency+'-isolated-outcome']);
    await client.query(`insert into calendar_event_revisions(id,occurrence_id,snapshot_id,observed_at,available_at,content_hash,title,currency_code,impact,provider_timestamp,provider_local_date,timing_precision,forecast_text,previous_text,release_status,raw_payload)
      values($1,$2,$3,$4,$4,'major-fixture',$5,$6,'High',$7,'2026-10-06','unverified','1%','0%','unknown','{}')`,[revision,occurrence,snapshot,iso(-30),contract.title,currency,iso(-9)]);
    await client.query(`insert into calendar_event_results(occurrence_id,matched_revision_id,forecast_revision_id,snapshot_id,provider_event_id,observed_at,available_at,content_hash,actual_text,actual_numeric,unit,measure,reported_forecast_text,raw_payload)
      values($1,$2,$2,$3,$4,$5,$6,'major-result','2%',2,'percent',$7,'1%','{}')`,[occurrence,revision,resultSnapshot,'major-'+currency,iso(-8),iso(-6),contract.measure]);
    await client.query('insert into calendar_snapshot_members(snapshot_id,occurrence_id) values($1,$2)',[newer,occurrence]);
    let outcome=await readRelease(occurrence);
    assert.equal(outcome.support.region,contract.region);assert.equal(outcome.latest.actual_text,'2%');assert.equal(outcome.comparison.available,false);
    assert.equal((await readRelease(occurrence,iso(-7))).latest,null);
    await client.query(`insert into calendar_release_period_evidence(occurrence_id,matched_revision_id,period_label,period_start,period_end,source_url,evidence_note,observed_at,available_at)
      values($1,$2,'Isolated reporting period','2026-09-01','2026-09-30','https://example.org/reviewed-period','Synthetic period evidence',$3,$4)`,[occurrence,revision,iso(-4),iso(-3)]);
    outcome=await readRelease(occurrence);assert.equal(outcome.comparison.value,1);assert.equal(outcome.baselineSameEvent,true);
    assert.equal((await readRelease(occurrence,iso(-5))).comparison.available,false);
    assert.equal((await readReleaseArchive(currency)).events.some(e=>e.occurrence_id===occurrence),true);
    assert.equal((await readFfCalendar({...range,currencies:[currency]})).events.some(e=>e.occurrenceId===occurrence&&e.actual==='2%'),true);
  }
  console.log('Calendar repository: pagination/filtering, as-of availability/revisions, honest capability and input checks passed');
} finally {
  await client.query('rollback');
  await client.end();
  delete globalThis.__calendarTestQuery;
}
