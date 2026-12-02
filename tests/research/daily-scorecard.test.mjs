import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finalBars, lastClosed, atr14, dailyCalls, analogSignal, directionOutcome, zoneTrade, bootstrapByDay, scorecard, METHOD} from '../../scripts/daily-scorecard-core.mjs';

const H = 4 * 3600000, T0 = Date.parse('2026-11-16T00:00:00Z');
// Bars with a fixed 0.002 range around each close.
const bars = closes => closes.map((c, i) => ({start: T0 + i * H, end: T0 + (i + 1) * H, close: c, high: c + 0.001, low: c - 0.001}));
const flat = (n, v = 1.1) => Array(n).fill(v);

test('lastClosed finds the last bar ended by a time', () => {
  const b = bars(flat(5));
  assert.equal(lastClosed(b, T0 + 2 * H), 1);
  assert.equal(lastClosed(b, T0 + 2 * H + 1), 1);
  assert.equal(lastClosed(b, T0), -1);
});

test('one call per Warsaw day and instrument; the latest run wins', () => {
  const run = (id, at, d) => ({id, published: Date.parse(at), cards: [{i: 'eur-usd', dir: d, disp: 'watch'}], instruments: {}});
  const calls = dailyCalls([run('a', '2026-11-16T08:00:00Z', 'up'), run('b', '2026-11-16T15:00:00Z', 'down'), run('c', '2026-11-17T08:00:00Z', 'up')]);
  assert.deepEqual(calls.map(c => [c.day, c.runId, c.dir]), [['2026-11-16', 'b', -1], ['2026-11-17', 'c', 1]]);
});

test('rule analogue uses D1 structure and a zone of the same role inside or near', () => {
  const levels = [{id: 'r', role: 'resistance', location: 'inside'}, {id: 's1', role: 'support', location: 'near'}, {id: 's2', role: 'support', location: 'inside'}];
  assert.deepEqual(analogSignal({d1Structure: 'up', levels}), {dir: 1, zone: levels[2]});
  assert.equal(analogSignal({d1Structure: 'down', levels: levels.slice(1)}), null);
  assert.equal(analogSignal({d1Structure: 'mixed', levels}), null);
});

test('direction outcome: hit, momentum and exclusions', () => {
  const b = bars([1.10, 1.11, 1.12, 1.13, 1.14]);
  const call = {dir: 1, published: T0 + 2 * H};   // last closed bar index 1
  assert.deepEqual(directionOutcome(call, b, 1), {status: 'scored', move: 1, hit: true, momentumHit: true});
  assert.equal(directionOutcome({...call, dir: -1}, b, 1).hit, false);
  assert.equal(directionOutcome(call, b, 6).status, 'no-price');
  assert.equal(directionOutcome({...call, dir: 0}, b, 1).status, 'no-call');
});

test('zone trade reaches the target and reports R net of costs', () => {
  const closes = [...flat(20, 1.10), 1.099, ...Array.from({length: 40}, (_, k) => 1.099 + (k + 1) * 0.001)];
  const b = bars(closes), zone = {low: 1.0975, high: 1.0995};
  const r = zoneTrade(b, b[19].end, 1, zone);
  const atr = atr14(b, 20), entry = 1.099, stop = zone.low - METHOD.stopBufferAtr * atr;
  assert.equal(r.status, 'scored');
  assert.equal(r.exit, 'target');
  assert.ok(Math.abs(r.r - (METHOD.targetAtr * atr / (entry - stop) - METHOD.costR)) < 1e-9);
});

test('a bar that hits stop and target counts as a stop; time exit and open trades', () => {
  const zone = {low: 1.0975, high: 1.0995};
  const wide = bars([...flat(20, 1.10), 1.099, 1.099, ...flat(40, 1.099)]);
  wide[22] = {...wide[22], high: 1.2, low: 1.0};
  assert.deepEqual(zoneTrade(wide, wide[19].end, 1, zone), {status: 'scored', exit: 'stop', r: -1 - METHOD.costR});
  const still = bars([...flat(20, 1.10), ...flat(40, 1.099)]);
  assert.equal(zoneTrade(still, still[19].end, 1, zone).exit, 'time');
  const short = bars([...flat(20, 1.10), ...flat(5, 1.099)]);
  assert.equal(zoneTrade(short, short[19].end, 1, zone).status, 'open');
  const far = bars(flat(60, 1.2));
  assert.equal(zoneTrade(far, far[19].end, 1, zone).status, 'no-touch');
  assert.equal(zoneTrade(far, far[19].end, 1, null).status, 'no-zone');
});

test('entry beyond the stop at the touch is not a valid trade', () => {
  const b = bars([...flat(20, 1.10), 1.09, ...flat(40, 1.09)]);
  assert.equal(zoneTrade(b, b[19].end, 1, {low: 1.0905, high: 1.0995}).status, 'invalid-at-touch');
});

test('bootstrap by day is deterministic and the scorecard runs end to end', () => {
  const rows = Array.from({length: 40}, (_, k) => ({day: 'd' + (k % 8), r: k % 3 ? 1 : -1}));
  const mean = s => s.reduce((a, r) => a + r.r, 0) / s.length;
  assert.deepEqual(bootstrapByDay(rows, mean), bootstrapByDay(rows, mean));
  const closes = [...flat(20, 1.10), 1.099, ...Array.from({length: 40}, (_, k) => 1.099 + (k + 1) * 0.001)];
  const b = {'eur-usd': bars(closes)};
  const level = {id: 'z', low: 1.0975, high: 1.0995, role: 'support', location: 'near'};
  const runs = [{id: 'r1', published: b['eur-usd'][19].end, model: 'm', cards: [{i: 'eur-usd', dir: 'up', disp: 'watch', zone: 'z'}], instruments: {'eur-usd': {smaBias: 'Long', d1Structure: 'up', levels: [level]}}}];
  const s = scorecard(runs, b);
  assert.equal(s.direction.D1.n, 1);
  assert.equal(s.direction.D1.sma20.n, 1);
  assert.equal(s.zones.daily.n, 1);
  assert.equal(s.zones.analog.n, 1);
});

test('final bars: the revision collected after the close wins; forming-only bars are dropped', () => {
  const rows = [
    {start: T0, end: T0 + H, generated: T0 + H + 5, close: 1.2},
    {start: T0, end: T0 + H, generated: T0 + H - 5, close: 1.1},
    {start: T0 + H, end: T0 + 2 * H, generated: T0 + 2 * H - 1, close: 1.3},
    {start: T0, end: T0 + H, generated: T0 + H + 9, close: 1.25},
  ];
  assert.deepEqual(finalBars(rows), [{start: T0, end: T0 + H, close: 1.25}]);
});

test('a bar that opens beyond the stop fills at its open', () => {
  const zone = {low: 1.0975, high: 1.0995};
  const b = bars([...flat(20, 1.10), 1.099, 1.099, ...flat(40, 1.099)]).map(x => ({...x, open: x.close}));
  b[22] = {...b[22], open: 1.090, high: 1.091, low: 1.089, close: 1.090};
  const atr = atr14(b, 20), risk = 1.099 - (zone.low - METHOD.stopBufferAtr * atr);
  const r = zoneTrade(b, b[19].end, 1, zone);
  assert.equal(r.exit, 'stop');
  assert.ok(r.r < -1 - METHOD.costR);
  assert.ok(Math.abs(r.r - ((1.090 - 1.099) / risk - METHOD.costR)) < 1e-9);
});
