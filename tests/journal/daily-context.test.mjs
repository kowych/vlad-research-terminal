import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {dailyAgeHours, dailyAgreement, dailyAiEvidence, legacyEvidence, DAILY_CONTEXT_MAX_AGE_HOURS} = await import(moduleUrl(new URL('../../lib/journal/daily-context.ts', import.meta.url)));

const run = {id: 'run-1', publishedAt: '2026-11-27T09:00:00.000Z', asOf: '2026-11-27T08:00:00.000Z'};
const card = {direction: 'down', disposition: 'watch', thesis: 'EN thesis', ruFields: {values: {thesis: 'RU тезис'}}};

test('age in hours with one decimal', () => {
  assert.equal(dailyAgeHours(run.publishedAt, '2026-11-27T11:30:00.000Z'), 2.5);
  assert.equal(DAILY_CONTEXT_MAX_AGE_HOURS, 24);
});

test('agreement compares idea direction with the card direction', () => {
  assert.equal(dailyAgreement('LONG', 'up'), 'yes');
  assert.equal(dailyAgreement('LONG', 'down'), 'no');
  assert.equal(dailyAgreement('SHORT', 'unclear'), 'none');
  assert.equal(dailyAgreement(null, 'up'), 'none');
});

test('a Daily AI card within a day is available; older is stale with a reason', () => {
  const fresh = dailyAiEvidence(run, card, '2026-11-27T11:00:00.000Z', 'LONG', 'now');
  assert.deepEqual([fresh.state, fresh.source, fresh.runId, fresh.signal, fresh.disposition, fresh.agreement, fresh.ageHours, fresh.explanationRu, fresh.reason], ['available', 'daily-ai', 'run-1', 'Down', 'watch', 'no', 2, 'RU тезис', null]);
  const old = dailyAiEvidence(run, card, '2026-11-28T09:06:00.000Z', 'SHORT', 'now');
  assert.deepEqual([old.state, old.agreement, old.ageHours], ['stale', 'yes', 24.1]);
  assert.match(old.reason, /older than 24 hours/);
});

test('legacy snapshots get the same age rule; unavailable stays unavailable', () => {
  const base = {state: 'available', signal: 'Long', explanation: null, asOf: null, sourceId: 'ctx', reason: null, publishedAt: '2026-11-02T00:15:43.952Z'};
  assert.equal(legacyEvidence(base, '2026-11-09T15:45:00.000Z').state, 'stale');
  assert.equal(legacyEvidence(base, '2026-11-02T06:00:00.000Z').state, 'available');
  const none = {state: 'unavailable', signal: null, explanation: null, asOf: null, sourceId: null, reason: 'x', publishedAt: null};
  assert.deepEqual(legacyEvidence(none, '2026-11-09T00:00:00.000Z'), {...none, source: 'legacy'});
});
