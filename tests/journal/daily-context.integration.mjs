// Journal entry Daily context from saved Daily AI runs. Guarded 55432 only.
// Run from the main checkout: node scripts/test-db.mjs run node <worktree>/tests/journal/daily-context.integration.mjs
import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID, createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
process.chdir(fileURLToPath(new URL('../..', import.meta.url)));   // schema and migrations of this branch
const {createCurrentTestDatabase} = await import('../_support/current-schema.mjs');
const db = await createCurrentTestDatabase(); globalThis.macroPool = db.pool;
globalThis.fetch = async () => { throw Error('External network forbidden'); };
const load = f => import(moduleUrl(new URL('../../' + f, import.meta.url)));
const {journalCommand, previewEntryDaily} = await load('lib/journal/repository.server.ts');

const T = '2026-11-25T12:00:00.000Z', h = n => new Date(Date.parse(T) + n * 3600000).toISOString();
async function run(createdAt, cards) {
  const id = randomUUID();
  const packet = {version: 'daily-ai-v1', kind: 'terminal', state: {id, status: 'completed', snapshot: {asOf: {localFacts: createdAt}}, result: {instruments: cards}}};
  await db.pool.query('insert into fundamental_assessment_runs(id,cutoff,evidence_hash,rubric_version,packet,created_at) values($1,$2,$3,$4,$5,$6)', [id, createdAt, createHash('sha256').update(id).digest('hex'), 'daily-ai-v1', packet, createdAt]);
  return id;
}
const card = (instrumentId, direction) => ({instrumentId, direction, disposition: 'watch', thesis: 'EN ' + instrumentId, ruFields: {values: {thesis: 'RU ' + instrumentId}}});
async function idea(instrument, direction = 'LONG') {
  const id = randomUUID();
  return journalCommand({action: 'create', instrumentId: instrument, month: '2026-11', requestKey: id, input: {id, title: 'Idea ' + instrument, thought: 'Synthetic', at: '2026-11-20T10:00:00.000Z', direction, sourceLanguage: 'en', invalidationLevel: null, images: [], isPublic: false}});
}
async function enter(saved, at = T) {
  const id = randomUUID();
  const result = await journalCommand({action: 'entry', ideaId: saved.idea.id, version: saved.version, requestKey: randomUUID(), input: {id, at, pattern: {kind: 'standard', code: 'Flag'}, sourceLanguage: 'en', price: 100, initialStop: 99, initialTargets: [102], images: [], accountId: 'personal', risk: null, expectedRR: null}});
  const row = (await db.pool.query('select context_id,payload from journal_entry_contexts where dashboard_id=$1 and entry_id=$2', [saved.idea.id, id])).rows[0];
  return {daily: result.idea.entries.find(e => e.id === id).daily, row};
}
try {
  const older = await run(h(-50), [card('eur-usd', 'up'), card('gbp-usd', 'up')]);
  const recent = await run(h(-2), [card('eur-usd', 'down')]);
  await run(h(0.5), [card('eur-usd', 'up')]);   // published after the entry: must not be used

  const eur = await idea('eur-usd');
  // An existing context written by the previous rules stays as it was.
  const oldEntry = randomUUID(), oldPayload = {state: 'available', signal: 'Long', explanation: null, asOf: null, sourceId: null, reason: null};
  await db.pool.query('insert into journal_entry_contexts(dashboard_id,entry_id,context_id,payload) values($1,$2,null,$3)', [eur.idea.id, oldEntry, oldPayload]);

  const a = await enter(eur);
  assert.deepEqual([a.daily.state, a.daily.source, a.daily.runId, a.daily.signal, a.daily.agreement, a.daily.ageHours, a.daily.explanationRu], ['available', 'daily-ai', recent, 'Down', 'no', 2, 'RU eur-usd']);
  assert.equal(a.row.context_id, null);
  assert.equal(a.row.payload.runId, recent);

  const gbp = await idea('gbp-usd');
  const b = await enter(gbp);
  assert.deepEqual([b.daily.state, b.daily.runId, b.daily.agreement, b.daily.ageHours], ['stale', older, 'yes', 50]);
  assert.match(b.daily.reason, /older than 24 hours/);

  const chf = await idea('usd-chf', 'SHORT');
  const c = await enter(chf);
  assert.deepEqual([c.daily.state, c.daily.source, c.row.context_id], ['unavailable', 'legacy', null]);

  // The entry form preview (owner request 2026-12-02) shows exactly what a save at that time records; it writes nothing.
  const same = ({capturedAt, ...rest}) => rest, contexts = async () => (await db.pool.query('select count(*)::int n from journal_entry_contexts')).rows[0].n, before = await contexts();
  assert.deepEqual(same(await previewEntryDaily('eur-usd', T, 'LONG')), same(a.daily));
  assert.deepEqual(same(await previewEntryDaily('gbp-usd', T, 'LONG')), same(b.daily));
  assert.deepEqual(same(await previewEntryDaily('usd-chf', T, 'SHORT')), same(c.daily));
  assert.equal(await contexts(), before);
  await assert.rejects(previewEntryDaily('not-a-pair', T, 'LONG'), /supported instrument/);
  await assert.rejects(previewEntryDaily('eur-usd', 'yesterday', 'LONG'), /valid entry time/);
  const kept = (await db.pool.query('select payload from journal_entry_contexts where dashboard_id=$1 and entry_id=$2', [eur.idea.id, oldEntry])).rows[0].payload;
  assert.deepEqual(kept, oldPayload);
  await assert.rejects(db.pool.query("update journal_entry_contexts set payload='{}' where entry_id=$1", [oldEntry]), /immutable/);
  console.log('Daily context PASS: latest known Daily AI run, no look-ahead, stale after 24 h, unavailable without a run, old contexts unchanged and immutable.');
} finally {
  await db.close();
}
