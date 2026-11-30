import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {classifyMacroFailures, classifySmaBoard, KNOWN_MACRO_LIMITS} = await import(moduleUrl(new URL('../../lib/fx-tracker/refresh-known-limits.ts', import.meta.url)));

test('documented limits and scheduled releases are warnings; new failures stay visible', () => {
  const r = classifyMacroFailures([
    {dataset: 'rbnz:b2-daily-ocr', error: 'http-403'},
    {dataset: 'ons:YBHA:QNA', error: 'official-release-due'},
    {dataset: 'statcan:36100104', error: 'http-409'},
    {dataset: 'fred:JPNCPIALLMINMEI', error: 'no-observations'},
  ]);
  assert.deepEqual(r.fresh, ['statcan:36100104 (http-409)', 'fred:JPNCPIALLMINMEI (no-observations)']);
  assert.equal(r.warnings.length, 2);
  assert.match(r.warnings[0], /^rbnz:b2-daily-ocr: RBNZ blocks/);
  assert.match(r.warnings[1], /waiting for the scheduled official release/);
  assert.deepEqual(classifyMacroFailures([{dataset: 'x', error: null}]).fresh, ['x (failed)']);
  assert.ok(KNOWN_MACRO_LIMITS['rbnz:b2-daily-ocr']);
});

test('only declared deferred inputs make a partial SMA instrument a known limit', () => {
  const board = {
    'eur-usd': {attempt: {dataStatus: 'updated', H4: {status: 'available'}, D1: {status: 'available'}}},
    'xau-usd': {attempt: {dataStatus: 'partial', H4: {status: 'available'}, D1: {status: 'unavailable'}}},
  };
  assert.deepEqual(classifySmaBoard(board, ['xau-usd:D1']), {deferred: ['xau-usd:D1'], problems: []});
  assert.deepEqual(classifySmaBoard(board, []).problems, ['xau-usd (partial)']);
  const h4Lost = {'xau-usd': {attempt: {dataStatus: 'partial', H4: {status: 'unavailable'}, D1: {status: 'available'}}}};
  assert.deepEqual(classifySmaBoard(h4Lost, ['xau-usd:D1']).problems, ['xau-usd (partial)']);
  assert.deepEqual(classifySmaBoard({'gbp-usd': {attempt: {dataStatus: 'retained'}}}, ['xau-usd:D1']).problems, ['gbp-usd (retained)']);
});
