// Owner deal line against the real board SQL. Guarded 55432 only.
// Run from the main checkout: node scripts/test-db.mjs run node <worktree>/tests/journal/deal-line.integration.mjs
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
const {createCurrentTestDatabase} = await import('../_support/current-schema.mjs');
const db = await createCurrentTestDatabase(); globalThis.macroPool = db.pool;
globalThis.fetch = async () => { throw Error('External network forbidden'); };
const load = f => import(moduleUrl(new URL('../../' + f, import.meta.url)));
const {journalCommand, saveAccountSize, readAccountSizes} = await load('lib/journal/repository.server.ts');
const {withPercent} = await load('lib/journal/percent.ts');
const {readOwnerDealLine, readOwnerJournalPage} = await load('lib/journal/owner-overview.server.ts');

async function create(instrument, month, at, direction, isPublic) {
  const id = randomUUID();
  return journalCommand({action: 'create', instrumentId: instrument, month, requestKey: id, input: {id, title: instrument + ' ' + direction, thought: 'Synthetic', at, direction, sourceLanguage: 'en', invalidationLevel: null, images: [], isPublic}});
}
async function enter(saved, at) {
  const id = randomUUID();
  const next = await journalCommand({action: 'entry', ideaId: saved.idea.id, version: saved.version, requestKey: randomUUID(), input: {id, at, pattern: {kind: 'standard', code: 'Flag'}, sourceLanguage: 'en', price: 100, initialStop: 99, initialTargets: [102], images: [], accountId: 'personal', risk: {unit: 'USD', value: 100}, expectedRR: null}});
  return {...next, entryId: id};
}
const close = (saved, entryId, at, percent, resultR) => journalCommand({action: 'followup', ideaId: saved.idea.id, version: saved.version, requestKey: randomUUID(),
  input: {id: randomUUID(), at, entryId, sourceLanguage: 'en', note: 'Close', images: [], change: {kind: 'close', percent, price: 101, reason: 'manual', ...(resultR === undefined ? {} : {resultR})}}});

try {
  // October idea closed half in October (+1R) and half in November (+0.5R): one mark, R split across two months.
  let oct = await enter(await create('eur-usd', '2026-10', '2026-10-30T08:00:00.000Z', 'LONG', true), '2026-10-30T09:00:00.000Z');
  oct = await close(oct, oct.entryId, '2026-10-31T10:00:00.000Z', 50, 1);
  await close(oct, oct.idea.entries[0].id, '2026-11-03T10:00:00.000Z', 50, 0.5);
  // A private November loss and a watched idea.
  const loss = await enter(await create('gbp-usd', '2026-11', '2026-11-09T07:00:00.000Z', 'SHORT', false), '2026-11-09T08:00:00.000Z');
  await close(loss, loss.entryId, '2026-11-10T13:00:00.000Z', 100, -0.25);
  await create('usd-jpy', '2026-11', '2026-11-22T07:00:00.000Z', 'LONG', true);

  // Results are % of the account: unknown until a size covers the entry date, never guessed.
  const before = await readOwnerDealLine();
  assert.deepEqual(before.total, {resultR: null, known: 0, missing: 3}, 'no account size yet: no result');
  await saveAccountSize({accountId: 'personal', from: '2026-01-01', usd: 10000}); // 100 USD risk: 1R = 1%
  const line = await readOwnerDealLine();
  assert.equal(line.marks.length, 3, 'every owner idea is on the line, private included');
  assert.deepEqual(Object.fromEntries(line.marks.map(m => [m.instrumentId, [m.outcome, m.isPublic]])), {'eur-usd': ['win', true], 'gbp-usd': ['loss', false], 'usd-jpy': ['observing', true]},
    'fully closed trades show their result even before the observation is ended');
  assert.equal(line.marks.find(m => m.instrumentId === 'eur-usd').month, '2026-10');

  let sum = 0;
  for (const month of ['2026-10', '2026-11']) {
    const board = (await readOwnerJournalPage({month})).monthResult;
    const {monthCloses} = await load('lib/journal/deal-line.ts');
    const sizes = await readAccountSizes(), rows = (await db.pool.query("select content->'idea' idea from position_dashboards where content->>'kind'='journal-idea-v1'")).rows.map(r => withPercent(r.idea, sizes));
    assert.deepEqual(monthCloses(rows, month), {resultR: Number(board.resultR), known: Number(board.known), missing: Number(board.missing)}, month + ': line totals equal the board SQL');
    sum += Number(board.resultR);
  }
  assert.equal(line.total.resultR, sum, 'the line total equals the sum of the month boards');
  assert.equal(line.total.resultR, 1.25);
  assert.equal(line.curve.at(-1).r, line.total.resultR, 'the result curve ends at the total');
  assert.equal(line.open, 0);
  assert.equal((await db.pool.query("select count(*)::int n from position_dashboards where content::text like '%resultPct%'")).rows[0].n, 0, 'the % is never stored');
  console.log('Deal line PASS: owner marks include private ideas; month totals match the board SQL; total = sum of boards = end of the result curve; % only after an account size; % never stored.');
} finally {
  await db.close();
}
