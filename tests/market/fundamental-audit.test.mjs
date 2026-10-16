import test from 'node:test';
import assert from 'node:assert/strict';
import {internalPeriodGaps, collectFundamentalAudit, SERIES_SQL} from '../../lib/research/fundamental-audit.mjs';

test('internal gaps preserve the actual month/quarter; daily holiday gaps stay unknown', () => {
  assert.deepEqual(internalPeriodGaps(['2025-12-01','2026-02-01','2026-02-01'], 'monthly'), ['2026-01-01']);
  assert.deepEqual(internalPeriodGaps(['2025-10-01','2026-07-01'], 'quarterly'), ['2026-01-01','2026-04-01']);
  assert.deepEqual(internalPeriodGaps([], 'monthly'), []);
  assert.equal(internalPeriodGaps(['2026-10-09','2026-10-13'], 'daily'), null);
});

test('audit uses one enforced read-only snapshot, one cutoff and always rolls back', async () => {
  const statements = [], cutoff = '2026-10-15T17:00:00Z';
  const client = {async query(sql, params) {
    statements.push([sql, params]);
    if (sql.includes('transaction_timestamp')) return {rows: [{cutoff, read_only: 'on'}]};
    if (sql === SERIES_SQL) return {rows: [{series_id: 'shared-source-id', frequency: 'monthly', period_dates: ['2026-07-01','2026-09-01']}]};
    return {rows: []};
  }};
  const audit = await collectFundamentalAudit(client);
  assert.equal(statements[0][0], 'begin isolation level repeatable read read only');
  assert.equal(statements.at(-1)[0], 'rollback');
  assert.ok(statements.every(([sql]) => /^(begin|set local|select|\s*with|rollback)/i.test(sql)));
  assert.ok(statements.filter(([, params]) => params).every(([, params]) => params[0] === cutoff));
  assert.deepEqual(audit.series[0].internalGaps, ['2026-08-01']);
  assert.equal(audit.series[0].series_id, 'shared-source-id');
  assert.equal(audit.readOnly, true);
});

test('source query failure still rolls back and returns no partial audit', async () => {
  const statements = [];
  await assert.rejects(collectFundamentalAudit({async query(sql) {
    statements.push(sql);
    if (sql.includes('transaction_timestamp')) return {rows: [{cutoff: '2026-10-15', read_only: 'on'}]};
    if (sql === SERIES_SQL) throw Error('source query failed');
    return {rows: []};
  }}), /source query failed/);
  assert.equal(statements.at(-1), 'rollback');
});

test('audit refuses an unenforced read-only session', async () => {
  const statements = [];
  await assert.rejects(collectFundamentalAudit({async query(sql) {
    statements.push(sql);
    return {rows: [{cutoff: '2026-10-15', read_only: 'off'}]};
  }}), /read-only/);
  assert.equal(statements.at(-1), 'rollback');
  assert.equal(statements.includes(SERIES_SQL), false);
});
