import {test} from 'node:test';
import assert from 'node:assert/strict';
import {METHOD, PERIODS, HOLDOUT, barLimit, assertNoHoldout, sha256, adjacency, segments, barrier, labelZone, labelMomentum, studyInstrument, shadowEvents, weekBootstrap, periodOf} from '../../scripts/zone-study-core.mjs';
import {nextFxH4Boundary} from '../../lib/market/fx-session-clock.mjs';

const H = 14400000, T0 = Date.parse('2024-03-04T00:00:00Z');
const iso = t => new Date(t).toISOString();
// Continuous synthetic H4 bars (no weekends) with a fixed range around each close.
const bars = (closes, t0 = T0) => closes.map((c, i) => ({start: iso(t0 + i * H), end: iso(t0 + (i + 1) * H), open: c, close: c, high: c + 0.001, low: c - 0.001}));
const flat = (n, v) => Array(n).fill(v);
const END = iso(T0 + 1000 * H);

test('holdout stays closed without the pre-registration hash', () => {
  assert.equal(barLimit({period: 'dev'}), PERIODS.dev.to);
  assert.equal(barLimit({period: 'validation'}), HOLDOUT.from);
  assert.ok(Date.parse(barLimit({period: 'validation'})) <= Date.parse('2025-12-01T00:00:00Z'));
  const prereg = 'variants\nholdout-variants: ob\n';
  assert.throws(() => barLimit({period: 'validation', holdoutFinal: 'wrong'}, prereg), /Holdout stays closed/);
  assert.throws(() => barLimit({period: 'validation', holdoutFinal: sha256('no marker')}, 'no marker'), /Holdout stays closed/);
  assert.equal(barLimit({period: 'validation', holdoutFinal: sha256(prereg)}, prereg), HOLDOUT.to);
  assert.throws(() => assertNoHoldout([{end: '2025-12-01T04:00:00.000Z'}], HOLDOUT.from), /Holdout leak/);
  assert.doesNotThrow(() => assertNoHoldout([{end: '2025-12-01T00:00:00.000Z'}], HOLDOUT.from));
});

test('adjacency forgives only one missing bar right before a weekend', () => {
  // Winter: the last Friday bar 20:00Z is missing in the old export; the next bar is Sunday 20:00Z.
  const fri = {start: '2024-01-12T16:00:00.000Z'}, sun = {start: '2024-01-14T20:00:00.000Z'}, fri20 = {start: '2024-01-12T20:00:00.000Z'};
  assert.equal(adjacency(fri, fri20, nextFxH4Boundary, false), 'yes');
  assert.equal(adjacency(fri, sun, nextFxH4Boundary, false), 'no');
  assert.equal(adjacency(fri, sun, nextFxH4Boundary, true), 'forgiven');
  // A hole on Wednesday is a break in both modes.
  assert.equal(adjacency({start: '2024-01-10T04:00:00.000Z'}, {start: '2024-01-10T12:00:00.000Z'}, nextFxH4Boundary, true), 'no');
  const seg = segments([{start: '2024-01-12T12:00:00.000Z'}, fri, sun, {start: '2024-01-15T00:00:00.000Z'}], nextFxH4Boundary, true);
  assert.deepEqual([...seg.start], [0, 0, 0, 0]);
  assert.deepEqual(seg.stats, {yes: 2, forgiven: 1, no: 0});
});

test('barrier: target, stop, stop first on a two-sided bar, gap beyond the stop fills at the open, time exit', () => {
  const b = bars([...flat(20, 1.1), ...flat(40, 1.1)]);
  const up = bars([...flat(20, 1.1), ...Array.from({length: 40}, (_, k) => 1.1 + (k + 1) * 0.002)]);
  assert.equal(barrier(up, 19, 1, 1.1, 1.09, 1.11).exit, 'target');
  assert.ok(Math.abs(barrier(up, 19, 1, 1.1, 1.09, 1.11).r - (1 - METHOD.costR)) < 1e-9);
  const both = b.map((x, i) => i === 21 ? {...x, high: 1.2, low: 1.0} : x);
  assert.deepEqual(barrier(both, 19, 1, 1.1, 1.09, 1.11), {exit: 'stop', r: -1 - METHOD.costR});
  const gap = b.map((x, i) => i === 21 ? {...x, open: 1.08, high: 1.081, low: 1.079, close: 1.08} : x);
  const g = barrier(gap, 19, 1, 1.1, 1.09, 1.11);
  assert.equal(g.exit, 'stop');
  assert.ok(Math.abs(g.r - (-2 - METHOD.costR)) < 1e-9);
  assert.equal(barrier(b, 19, 1, 1.1, 1.09, 1.11).exit, 'time');
});

test('labelZone: invalid at touch, truncated at the period end, and momentum with the same stop distance', () => {
  const b = bars([...flat(20, 1.1), 1.09, ...flat(40, 1.09)]);
  assert.deepEqual(labelZone(b, 20, 1, {low: 1.0905, high: 1.0995}, 1.5, END), {status: 'invalid', r: 0, rAlt: METHOD.invalidAltR});
  assert.equal(labelZone(b, 20, 1, {low: 1.0905, high: 1.0995}, 1.5, b[40].end).status, 'truncated');
  assert.equal(labelZone(b, 20, 1, {low: 1.08, high: 1.089}, 1.5, END).status, 'scored');
  // Closed just below the zone but inside the stop buffer: still invalid, never a near-zero risk.
  assert.equal(labelZone(b, 20, 1, {low: 1.0901, high: 1.0999}, 1.5, END).status, 'invalid');
  assert.equal(labelZone(b, 20, -1, {low: 1.0801, high: 1.0899}, 1.5, END).status, 'invalid');
  assert.equal(labelMomentum(b, 20, 0, 0.01, 1.5, END).status, 'flat');
  assert.equal(labelMomentum(b, 20, 1, 0.01, 1.5, END).exit, 'time');
});

test('periods: an event belongs to the period of its touch bar end', () => {
  assert.equal(periodOf('2025-06-01T00:00:00.000Z'), 'dev');
  assert.equal(periodOf('2025-06-01T04:00:00.000Z'), 'validation');
  assert.equal(periodOf('2025-12-01T04:00:00.000Z'), null);
});

// A stub engine: one support zone [1.000, 1.010] confirmed at bar 6, dropped from any window whose last bar closed below it.
function stubApi(zone = {id: 'z', kind: 'sr-support', timeframe: 'H4', low: 1.0, high: 1.01, role: 'support'}) {
  return {
    frameZones: (id, tf, win) => tf === 'D1' ? {zones: [], structure: 'up'} : {zones: win.at(-1).close < zone.low ? [] : [{...zone, originAt: win[0].start, confirmedAt: win[0].end}], structure: 'up'},
    meanTR14: () => 0.01, dailyZoneLocation: (low, high, close, scale) => close >= low && close <= high ? 'inside' : Math.max(low - close, close - high) <= scale ? 'near' : 'far',
    zoneWindow: () => [], fxDailyBars: () => [], session: 'test', nextBoundary: t => Math.floor(t / H) * H + H,
  };
}
const M = {...METHOD, h4Window: 20, d1Lookback: 20};

test('zones come from t-1: a zone broken by the touch bar itself still yields the event', () => {
  const closes = [...flat(60, 1.05), 0.99, ...flat(40, 0.99)];
  const b = bars(closes, Date.parse('2023-11-01T00:00:00Z'));
  b[60] = {...b[60], open: 1.05, high: 1.051};   // falls through the zone and closes below it
  const s = studyInstrument({id: 'x', bars: b, api: stubApi(), tolerant: true, m: M});
  assert.equal(s.events.all.length, 1);
  assert.equal(s.events.all[0].t, 60);
  assert.equal(s.events.all[0].dir, 1);
  assert.equal(labelZone(b, 60, 1, s.events.all[0].zone, 1.5, PERIODS.dev.to).status, 'invalid');
});

test('only the first touch after confirmation is an event', () => {
  const closes = [...flat(60, 1.05), 1.009, 1.05, 1.05, 1.008, ...flat(40, 1.05)];
  const b = bars(closes, Date.parse('2023-11-01T00:00:00Z'));
  const s = studyInstrument({id: 'x', bars: b, api: stubApi(), tolerant: true, m: M});
  assert.deepEqual(s.events.all.map(e => e.t), [60]);
  assert.ok(s.h3.all.length <= 1, 'one H3 signal per zone');
});

test('shadows keep width and side, and repeat exactly with the seed', () => {
  const closes = [...flat(60, 1.05), ...Array.from({length: 80}, (_, k) => 1.05 - 0.0006 * k)];
  const b = bars(closes, Date.parse('2023-11-01T00:00:00Z'));
  const study = {id: 'x', bars: b, windowOk: new Uint8Array(b.length).fill(1),
    births: [0.5, 1, 2, 3].map((d, i) => ({id: 'b' + i, kind: 'sr-support', timeframe: 'H4', role: 'support', width: 0.004, conf: 59, origin: 58, dist: d, atr: 0.01}))};
  const one = shadowEvents(study, 0), two = shadowEvents(study, 0);
  assert.deepEqual(one, two);
  for (const e of one.all) { assert.ok(Math.abs(e.zone.high - e.zone.low - 0.004) < 1e-12); assert.ok(e.zone.high < b[59].close); assert.equal(e.dir, 1); }
  assert.ok(one.all.length >= 1);
});

test('week bootstrap is deterministic and brackets a constant difference', () => {
  const rows = Array.from({length: 200}, (_, k) => ({week: k % 20, g: k % 2 ? 'a' : 'b', r: k % 2 ? 0.3 : 0.1}));
  const ci = weekBootstrap(rows, (a, b) => a - b);
  assert.deepEqual(ci, weekBootstrap(rows, (a, b) => a - b));
  assert.ok(Math.abs(ci[0] - 0.2) < 1e-9 && Math.abs(ci[1] - 0.2) < 1e-9);
});

test('shadow distances come only from births of the same period', () => {
  const b = bars(Array.from({length: 400}, (_, k) => 1.05 - 0.0005 * k), Date.parse('2025-05-20T00:00:00Z'));
  const births = (n, conf, dist) => Array.from({length: n}, (_, i) => ({id: conf + 'b' + i, kind: 'sr-support', timeframe: 'H4', role: 'support', width: 0.001, conf, origin: conf - 1, dist, atr: 0.01}));
  const devOnly = {id: 'x', bars: b, windowOk: new Uint8Array(b.length).fill(1), births: births(5, 10, 0.5)};
  const both = {...devOnly, births: [...devOnly.births, ...births(5, 300, 4)]};
  const dist = s => shadowEvents(s, 0).all.filter(e => e.period === 'dev').map(e => e.zone.high);
  assert.ok(dist(devOnly).length > 0);
  assert.deepEqual(dist(both), dist(devOnly), 'later births do not move earlier shadows');
});
