// Purging an idea removes its Notion receipts so the draft can be applied again. Guarded 55432 only.
// Run from the main checkout: node scripts/test-db.mjs run node <worktree>/tests/journal/purge-notion-receipts.integration.mjs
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
const {captureNotionSource, readNotionImport} = await load('lib/journal/notion-import.server.ts');
const {applyNotionDraft} = await load('lib/journal/notion-apply.server.ts');
const {purgeObservation} = await load('lib/journal/purge.server.ts');

const at = new Date(Date.now() - 3600000).toISOString();
const receipts = async draftId => (await db.pool.query('select count(*)::int n from journal_notion_item_results where draft_id=$1', [draftId])).rows[0].n;
async function draftFor(markdown, instrument) {
  const page = randomUUID(); await captureNotionSource(page, 'Note', markdown, at);
  return (await readNotionImport(page)).drafts.find(d => d.instrument === instrument);
}
const create = instrument => ({action: 'create', instrumentId: instrument, target: null, input: {title: 'From Notion ' + instrument, thought: 'Synthetic', at, direction: 'LONG', sourceLanguage: 'ru', invalidationLevel: null, images: []}});
try {
  const eur = await draftFor('## EUR/USD\nLONG. Вход 1.09.', 'eur-usd');
  const chf = await draftFor('## USD/CHF\nLONG. Вход 0.90.', 'usd-chf');
  const saved = await applyNotionDraft(eur, create('eur-usd'), []);
  await applyNotionDraft(chf, create('usd-chf'), []);
  assert.equal(await receipts(eur.id), 1);

  const purged = await purgeObservation(saved.idea.id, saved.version, saved.idea.title);
  assert.equal(purged.alreadyDeleted, false);
  assert.equal(await receipts(eur.id), 0, 'receipt of the purged idea is removed');
  assert.equal(await receipts(chf.id), 1, 'other receipts are untouched');

  const again = await applyNotionDraft(eur, create('eur-usd'), []);
  assert.equal(again.idea.title, 'From Notion eur-usd');
  assert.equal(await receipts(eur.id), 1, 'the draft can be applied again');

  const second = await purgeObservation(again.idea.id, again.version, again.idea.title);
  assert.equal(second.alreadyDeleted, false);
  const repeat = await purgeObservation(again.idea.id, again.version, again.idea.title);
  assert.equal(repeat.alreadyDeleted, true);
  assert.equal(await receipts(chf.id), 1);
  assert.equal((await purgeObservation(randomUUID(), 1, 'x')).alreadyDeleted, true);
  console.log('Purge Notion receipts PASS: receipt removed with its idea only, draft re-applicable, repeat purge safe.');
} finally {
  await db.close();
}
