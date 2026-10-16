// Connection-local temporary fixtures; public data is never written.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {SERIES_SQL} from '../../lib/research/fundamental-audit.mjs';
const require = createRequire(import.meta.url);
require('@next/env').loadEnvConfig(process.cwd(), false, {info(){}, error(){}});
const {Client} = require('pg');
const client = new Client({connectionString: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL, connectionTimeoutMillis: 5000});
try {
  await client.connect();
  await client.query(`
    create temp table countries(id uuid,iso2 text,currency_code text);
    create temp table sources(id uuid,slug text,source_type text,base_url text,license_note text);
    create temp table indicators(id uuid,slug text,name text,unit text,frequency text);
    create temp table source_series(id uuid,country_id uuid,source_id uuid,indicator_id uuid,external_id text,display_name text,unit text,frequency text);
    create temp table observations(id uuid,source_series_id uuid,period_start date,period_end date,value numeric,
      as_of_date date,published_at timestamptz,ingested_at timestamptz,raw_payload jsonb,revision_no int);
    create temp table macro_series_refresh_state(source_series_id uuid,dataset_key text,status text,checked_at timestamptz,next_check_at timestamptz,error_code text);
    insert into countries values('00000000-0000-0000-0000-000000000001','US','USD');
    insert into sources values('00000000-0000-0000-0000-000000000002','fixture-official','official','https://example.com',null);
    insert into indicators values('00000000-0000-0000-0000-000000000003','core-cpi','Fixture CPI','index','monthly');
    insert into source_series values('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',
      '00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','fixture-cpi',null,null,null);
  `);
  const rows = [
    [1,'2026-08-01',100,'2026-09-10','2026-09-10T12:00:00Z',null],
    [2,'2026-09-01',101,'2026-10-14','2026-10-14T12:30:00Z','2026-10-14T12:30:00Z'],
    [3,'2026-09-01',102,'2026-10-15','2026-10-15T10:00:00Z','2026-10-15T10:00:00Z'],
    [4,'2026-09-01',999,'2026-10-15','2026-10-15T18:00:00Z',null], // Future local knowledge.
    [5,'2026-09-01',998,'2026-10-15','2026-10-15T11:00:00Z','2026-10-15T18:00:00Z'], // Future publisher instant.
    [6,'2026-09-01',997,'2026-10-16','2026-10-15T11:00:00Z',null], // Future source vintage.
    [7,'2026-11-01',996,'2026-10-15','2026-10-15T11:00:00Z',null], // Future reference period.
    [8,'2026-09-01','NaN','2026-10-15','2026-10-15T11:00:00Z',null],
    [9,'2026-09-01',null,'2026-10-15','2026-10-15T11:00:00Z',null],
  ];
  for (const [id, period, value, vintage, ingested, published] of rows) {
    await client.query(`insert into observations values($1,'00000000-0000-0000-0000-000000000004',$2,null,$3,$4,$5,$6,'{}',0)`,
      [`00000000-0000-0000-0000-${String(id).padStart(12, '0')}`,period,value,vintage,published,ingested]);
  }
  await client.query('begin isolation level repeatable read read only');
  const result = (await client.query(SERIES_SQL, ['2026-10-15T17:00:00Z'])).rows;
  assert.equal(result.length, 1);
  assert.equal(result[0].latest_value, '102');
  assert.equal(result[0].rows, 3);
  assert.equal(result[0].periods, 2);
  assert.equal(result[0].changed_value_periods, 1);
  assert.equal(result[0].nonfinite_values, 1);
  assert.equal(result[0].null_values, 1);
  assert.equal(result[0].future_periods, 1);
  assert.equal(result[0].latest_observation_id, '00000000-0000-0000-0000-000000000003');
  await client.query('rollback');
  console.log('PASS fundamental audit: immutable revision selection, availability/publisher/vintage cutoff, invalid values; public data untouched.');
} catch (error) {
  console.error(error instanceof assert.AssertionError ? error.message : 'Fundamental audit integration failed; connection details suppressed.');
  process.exitCode = 1;
} finally {
  await client.end();
}
