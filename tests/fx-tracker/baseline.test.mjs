import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFixture, replayScenario } from './replay.mjs';

const scenarios = readFixture('scenarios.json');
const expected = readFixture('expected.json');
for (const scenario of scenarios) {
  test(`frozen legacy parity: ${scenario.id}`, () => {
    assert.deepEqual(replayScenario(scenario), expected[scenario.id]);
  });
}
const scenario = (id) => scenarios.find((item) => item.id === id);
const card = (result, pair) => result.cards.find((item) => item.pair === pair);

test('forming D1 is excluded from closed-bar count and ATR inputs', () => {
  const live = card(replayScenario(scenario('saved-live-d1')), 'EUR/USD');
  const closed = card(replayScenario(scenario('saved-closed-d1')), 'EUR/USD');
  assert.equal(live.isLive, true);
  assert.equal(closed.isLive, false);
  assert.equal(live.candleCount, closed.candleCount);
  assert.equal(live.closedCount + 1, closed.closedCount);
  assert.notEqual(live.atr14, closed.atr14);
});
test('synthetic DXY is pinned and disappears when a constituent is missing', () => {
  assert.equal(replayScenario(scenario('saved-live-d1')).order[0], 'DXY');
  const missing = replayScenario(scenario('missing-usdjpy'));
  assert.equal(missing.order.includes('DXY'), false);
  assert.equal(missing.order.includes('USD/JPY'), false);
  assert.equal(missing.order.includes('EUR/USD'), true);
});
test('weekend FX excludes weekend bars while crypto retains Sunday', () => {
  const result = replayScenario(scenario('weekend'));
  assert.equal(card(result, 'EUR/USD').latest.date, '2026-09-18');
  assert.equal(card(result, 'BTC/USD').latest.date, '2026-09-20');
});
test('quiet markets remain under All; catalysts affect Active without supplying direction', () => {
  const result = replayScenario(scenario('quiet-with-catalyst'));
  assert.equal(card(result, 'GBP/USD').state, 'calm');
  assert.equal(result.activeOrder.includes('GBP/USD'), false);
  assert.equal(result.order.includes('GBP/USD'), true);
  assert.equal(card(result, 'EUR/USD').state, 'elev');
  assert.equal(result.activeOrder.includes('EUR/USD'), true);
});
