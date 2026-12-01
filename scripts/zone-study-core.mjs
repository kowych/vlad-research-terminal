// Zone study (slice 6): pure calculation. Plan docs/daily-pipeline-plan-20261130.md §0, prompt docs/zone-study-prompt-20261201.md.
// No I/O. Zone logic comes from the running build (lib/research/daily-ai-zones.ts) through `api`; nothing here re-implements it.
import {createHash} from 'node:crypto';

export const METHOD = {
  version: 'zone-study-v1',
  h4Window: 120, d1Window: 60, d1Lookback: 420,   // H4 bars handed to fxDailyBars for the D1 window
  touchLimit: 30, stopBufferAtr: 0.1, targetAtr: 1.5, sensitivityK: [1, 2], costR: 0.05, invalidAltR: -1.05,
  shadows: 20, decile: 0.1, momentumBars: 6, bootstrap: 5000, seed: 20261201,
  h4LifetimeBars: 120, d1LifetimeBars: 360,         // shadow lifetime from the origin bar, as the rolling window keeps real zones
};
export const PERIODS = {
  dev: {from: '2023-10-15T00:00:00.000Z', to: '2025-06-01T00:00:00.000Z'},
  validation: {from: '2025-06-01T00:00:00.000Z', to: '2025-12-01T00:00:00.000Z'},
};
export const HOLDOUT = {from: '2025-12-01T00:00:00.000Z', to: '2026-11-01T00:00:00.000Z'};
export const VARIANTS = {
  all: () => true,
  ob: z => z.kind.endsWith('-ob'),
  d1: z => z.timeframe === 'D1',
  'd1+ob': z => z.timeframe === 'D1' || z.kind.endsWith('-ob'),
  h4: z => z.timeframe === 'H4',
};
const H = 14400000, ms = Date.parse;

export const sha256 = text => createHash('sha256').update(text).digest('hex');

// Holdout lock: the last bar end any query may return. Opening it needs the hash of the committed pre-registration.
export function barLimit({period, holdoutFinal}, preregistration) {
  if (holdoutFinal !== undefined) {
    if (!preregistration || sha256(preregistration) !== holdoutFinal || !/holdout-variants:/.test(preregistration)) throw Error('Holdout stays closed: --holdout-final must equal the sha256 of a pre-registration that names holdout-variants.');
    return HOLDOUT.to;
  }
  return period === 'dev' ? PERIODS.dev.to : HOLDOUT.from;
}
export function assertNoHoldout(bars, limit) {
  for (const b of bars) if (ms(b.end) > ms(limit)) throw Error('Holdout leak: bar ending ' + b.end + ' is past ' + limit);
}

// Study adjacency. Strict = the runtime clock. Tolerant also forgives exactly one missing bar right before a weekend,
// which the historical provider export often lacks (the last Friday H4); any other hole breaks the window.
export function adjacency(a, b, nextBoundary, tolerant) {
  const next = nextBoundary(ms(a.start) + H - 1), at = ms(b.start);
  if (next === at) return 'yes';
  if (!tolerant || next === null) return 'no';
  const after = nextBoundary(next + H - 1);
  return after === at && after - next > H ? 'forgiven' : 'no';
}
export function segments(bars, nextBoundary, tolerant) {
  const start = new Int32Array(bars.length), stats = {yes: 0, forgiven: 0, no: 0};
  for (let k = 1; k < bars.length; k++) { const a = adjacency(bars[k - 1], bars[k], nextBoundary, tolerant); stats[a]++; start[k] = a === 'no' ? k : start[k - 1]; }
  return {start, stats};
}

export function atr14(bars, i) {
  if (i < 14) return null;
  let total = 0;
  for (let k = i - 13; k <= i; k++) total += Math.max(bars[k].high - bars[k].low, Math.abs(bars[k].high - bars[k - 1].close), Math.abs(bars[k].low - bars[k - 1].close));
  return total / 14;
}
const overlaps = (b, z) => b.low <= z.high && b.high >= z.low;
const near = z => z.role === 'support' ? z.high : z.low;
const dirOf = role => role === 'support' ? 1 : -1;
export const weekOf = t => Math.floor((t + 3 * 86400000) / 604800000);  // Monday-based UTC week
export function periodOf(end) { const t = ms(end); for (const [name, p] of Object.entries(PERIODS)) if (t > ms(p.from) && t <= ms(p.to)) return name; return null; }

// Triple barrier from the touch bar close. A bar opening beyond the stop fills at its open; target and stop on one bar = stop.
export function barrier(bars, t, dir, entry, stop, target, m = METHOD) {
  const risk = dir * (entry - stop);
  for (let k = t + 1; k <= t + m.touchLimit; k++) {
    const b = bars[k], stopHit = dir === 1 ? b.low <= stop : b.high >= stop, targetHit = dir === 1 ? b.high >= target : b.low <= target;
    if (stopHit) { const gapped = dir === 1 ? b.open < stop : b.open > stop; return {exit: 'stop', r: (gapped ? dir * (b.open - entry) / risk : -1) - m.costR}; }
    if (targetHit) return {exit: 'target', r: dir * (target - entry) / risk - m.costR};
  }
  return {exit: 'time', r: dir * (bars[t + m.touchLimit].close - entry) / risk - m.costR};
}
// The whole labelling window must close inside the event's period (purge); otherwise 'truncated'.
export function labelZone(bars, t, dir, zone, k, periodEnd, m = METHOD) {
  if (t + m.touchLimit >= bars.length || ms(bars[t + m.touchLimit].end) > ms(periodEnd)) return {status: 'truncated'};
  const atr = atr14(bars, t);
  if (!atr) return {status: 'no-atr'};
  const entry = bars[t].close, stop = dir === 1 ? zone.low - m.stopBufferAtr * atr : zone.high + m.stopBufferAtr * atr;
  // Invalid at touch: the touch bar closed beyond the far boundary (the zone broke on the touch). This also keeps the risk
  // at least the 0.1·ATR buffer; a close inside the buffer otherwise leaves a near-zero risk and an unbounded R.
  if (dir === 1 ? entry < zone.low : entry > zone.high) return {status: 'invalid', r: 0, rAlt: m.invalidAltR};
  const out = barrier(bars, t, dir, entry, stop, entry + dir * k * atr, m);
  return {status: 'scored', ...out, rAlt: out.r};
}

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
export {rng};

// Zones at each bar from the running build, point-in-time; events, density and the H3 rule are read from them.
export function studyInstrument({id, bars, api, tolerant, m = METHOD}) {
  const {frameZones, meanTR14, dailyZoneLocation, zoneWindow, fxDailyBars, session, nextBoundary} = api;
  const seg = segments(bars, nextBoundary, tolerant), ends = bars.map(b => ms(b.end));
  const lastAtOrBefore = t => { let lo = 0, hi = ends.length - 1, f = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (ends[mid] <= t) { f = mid; lo = mid + 1; } else hi = mid - 1; } return f; };
  const firstStartAtOrAfter = t => { let lo = 0, hi = bars.length - 1, f = bars.length; while (lo <= hi) { const mid = (lo + hi) >> 1; if (ms(bars[mid].start) >= t) { f = mid; hi = mid - 1; } else lo = mid + 1; } return f; };
  const state = new Map(), births = [], events = Object.fromEntries(Object.keys(VARIANTS).map(v => [v, []]));
  const density = {}, h3 = Object.fromEntries(Object.keys(VARIANTS).map(v => [v, []])), h3Used = Object.fromEntries(Object.keys(VARIANTS).map(v => [v, new Set()]));
  const windowOk = new Uint8Array(bars.length);
  let prev = null, d1Key = null, d1 = {zones: [], structure: 'unknown'};
  const track = z => {
    let s = state.get(z.id);
    if (!s) {
      const conf = lastAtOrBefore(ms(z.confirmedAt)), origin = Math.min(firstStartAtOrAfter(ms(z.originAt)), conf), atr = atr14(bars, conf);
      s = {touched: false, through: conf, conf, origin};
      state.set(z.id, s);
      if (atr) births.push({id: z.id, kind: z.kind, timeframe: z.timeframe, role: z.role, width: z.high - z.low, conf, origin,
        dist: Math.max(0, z.role === 'support' ? bars[conf].close - z.high : z.low - bars[conf].close) / atr, atr});
    }
    return s;
  };
  const ensure = (z, upto) => { const s = track(z); while (!s.touched && s.through < upto) { s.through++; if (overlaps(bars[s.through], z)) s.touched = true; } if (s.through < upto) s.through = upto; return s; };

  for (let t = 1; t < bars.length; t++) {
    let current = null;
    if (t - seg.start[t] + 1 >= m.h4Window) {
      const h4 = bars.slice(t - m.h4Window + 1, t + 1), cutoff = bars[t].end;
      const daily = id === 'xau-usd' ? [] : fxDailyBars(bars.slice(Math.max(0, t - m.d1Lookback + 1), t + 1), cutoff), last = daily.at(-1);
      if ((last?.end ?? null) !== d1Key) {
        d1Key = last?.end ?? null;
        const win = last ? zoneWindow(daily, 'D1', cutoff, session, {status: 'current', closedAt: last.end, close: last.close, session}, m.d1Window) : [];
        d1 = frameZones(id, 'D1', win, session);
      }
      current = {zones: [...frameZones(id, 'H4', h4, session).zones, ...d1.zones], structure: d1.structure, scale: meanTR14(h4)};
      windowOk[t] = 1;
    }
    const period = periodOf(bars[t].end), bar = bars[t];
    // Events at t: zones known at t-1, first touch after confirmation, one per direction per variant (near boundary closest to the open).
    if (prev) {
      const touched = [];
      for (const z of prev.zones) { const s = ensure(z, t - 1); if (!s.touched && overlaps(bar, z)) touched.push(z); }
      for (const [v, keep] of Object.entries(VARIANTS)) for (const dir of [1, -1]) {
        const c = touched.filter(z => keep(z) && dirOf(z.role) === dir).sort((a, b) => Math.abs(near(a) - bar.open) - Math.abs(near(b) - bar.open) || a.id.localeCompare(b.id));
        if (c.length && period) events[v].push({t, dir, period, zone: {id: c[0].id, low: c[0].low, high: c[0].high, kind: c[0].kind, timeframe: c[0].timeframe}});
      }
      for (const z of prev.zones) ensure(z, t);
      // Density: state at t-1 against the t-1 close.
      const dp = periodOf(bars[t - 1].end);
      if (dp) for (const [v, keep] of Object.entries(VARIANTS)) {
        const d = ((density[dp] ??= {})[v] ??= {n: 0, any: 0, support: 0, resistance: 0, both: 0});
        const loc = role => prev.zones.some(z => keep(z) && z.role === role && ['inside', 'near'].includes(dailyZoneLocation(z.low, z.high, bars[t - 1].close, prev.scale)));
        const s = loc('support'), r = loc('resistance');
        d.n++; d.any += s || r ? 1 : 0; d.support += s ? 1 : 0; d.resistance += r ? 1 : 0; d.both += s && r ? 1 : 0;
      }
    }
    // H3 at the t close: D1 structure and an untouched zone of the matching role inside/near; one signal per zone.
    if (current && period && t >= m.momentumBars) {
      const dir = current.structure === 'up' ? 1 : current.structure === 'down' ? -1 : 0;
      if (dir) for (const [v, keep] of Object.entries(VARIANTS)) {
        const c = current.zones.filter(z => keep(z) && dirOf(z.role) === dir && !h3Used[v].has(z.id)).map(z => ({z, loc: dailyZoneLocation(z.low, z.high, bar.close, current.scale)})).filter(x => x.loc === 'inside' || x.loc === 'near').filter(x => !ensure(x.z, t - 1).touched);
        c.sort((a, b) => (a.loc === 'inside' ? 0 : 1) - (b.loc === 'inside' ? 0 : 1) || Math.abs(near(a.z) - bar.close) - Math.abs(near(b.z) - bar.close) || a.z.id.localeCompare(b.z.id));
        if (c.length) { h3Used[v].add(c[0].z.id); h3[v].push({t, dir, period, momentum: Math.sign(bar.close - bars[t - m.momentumBars].close), zone: {id: c[0].z.id, low: c[0].z.low, high: c[0].z.high, kind: c[0].z.kind, timeframe: c[0].z.timeframe}}); }
      }
    }
    if (current) for (const z of current.zones) track(z);
    prev = current;
  }
  return {id, bars, births, events, density, h3, windowOk, adjacency: seg.stats, windows: {ok: windowOk.reduce((a, b) => a + b, 0), total: bars.length}};
}

// Shadow zones: same width and side, distance drawn from real births of the same role and timeframe within ±1 decile,
// placed at the source's confirmation, same lifetime; touches count only where the real window existed.
export function shadowEvents(study, rep, m = METHOD) {
  const {bars, births, windowOk} = study, rand = rng(m.seed + rep * 7919 + hashCode(study.id));
  // Distance pools per period of the birth (warm-up joins dev), so a period's shadows never depend on later data.
  const pool = b => (periodOf(bars[b.conf].end) ?? 'dev') + b.role + b.timeframe, pools = {};
  for (const b of births) (pools[pool(b)] ??= []).push(b.dist);
  for (const p of Object.values(pools)) p.sort((a, b) => a - b);
  const found = [];
  for (const b of births) {
    const list = pools[pool(b)], rank = lowerBound(list, b.dist), span = Math.max(1, Math.round(list.length * m.decile));
    const lo = Math.max(0, rank - span), hi = Math.min(list.length - 1, rank + span), d = list[lo + Math.floor(rand() * (hi - lo + 1))];
    const c = bars[b.conf].close, z = b.role === 'support' ? {high: c - d * b.atr, low: c - d * b.atr - b.width} : {low: c + d * b.atr, high: c + d * b.atr + b.width};
    const end = Math.min(bars.length - 1, b.origin + (b.timeframe === 'H4' ? m.h4LifetimeBars : m.d1LifetimeBars));
    for (let k = b.conf + 1; k <= end; k++) {
      if (overlaps(bars[k], z)) { if (windowOk[k - 1]) found.push({t: k, dir: dirOf(b.role), period: periodOf(bars[k].end), zone: {...z, role: b.role, kind: b.kind, timeframe: b.timeframe, id: b.id + '#' + rep}}); break; }
      if (b.role === 'support' ? bars[k].close < z.low : bars[k].close > z.high) break;
    }
  }
  const out = Object.fromEntries(Object.keys(VARIANTS).map(v => [v, []]));
  for (const [v, keep] of Object.entries(VARIANTS)) {
    const groups = new Map();
    for (const e of found) if (e.period && keep(e.zone)) { const key = e.t + ':' + e.dir; (groups.get(key) ?? groups.set(key, []).get(key)).push(e); }
    for (const list of groups.values()) { const o = bars[list[0].t].open; list.sort((a, b) => Math.abs(near(a.zone) - o) - Math.abs(near(b.zone) - o) || a.zone.id.localeCompare(b.zone.id)); out[v].push(list[0]); }
    out[v].sort((a, b) => a.t - b.t || a.dir - b.dir);
  }
  return out;
}
function lowerBound(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; } return lo; }
function hashCode(s) { let h = 0; for (const c of s) h = Math.imul(31, h) + c.charCodeAt(0) | 0; return h >>> 0; }

// Block bootstrap by week, all instruments of a week together. rows: {week, g: 'a'|'b', r}. stat(meanA, meanB).
export function weekBootstrap(rows, stat, m = METHOD) {
  const weeks = new Map();
  for (const r of rows) { const w = weeks.get(r.week) ?? weeks.set(r.week, {a: 0, na: 0, b: 0, nb: 0}).get(r.week); if (r.g === 'a') { w.a += r.r; w.na++; } else { w.b += r.r; w.nb++; } }
  const list = [...weeks.values()];
  if (!list.length) return null;
  const rand = rng(m.seed), values = [];
  for (let i = 0; i < m.bootstrap; i++) {
    let a = 0, na = 0, b = 0, nb = 0;
    for (let k = 0; k < list.length; k++) { const w = list[Math.floor(rand() * list.length)]; a += w.a; na += w.na; b += w.b; nb += w.nb; }
    const v = stat(na ? a / na : NaN, nb ? b / nb : NaN); if (Number.isFinite(v)) values.push(v);
  }
  values.sort((x, y) => x - y);
  return [values[Math.floor(values.length * 0.025)], values[Math.ceil(values.length * 0.975) - 1]];
}

// H3 base: momentum on the same bar with the same stop distance in price and the same target.
export function labelMomentum(bars, t, dir, riskDistance, k, periodEnd, m = METHOD) {
  if (!dir) return {status: 'flat'};
  if (t + m.touchLimit >= bars.length || ms(bars[t + m.touchLimit].end) > ms(periodEnd)) return {status: 'truncated'};
  const atr = atr14(bars, t), entry = bars[t].close;
  if (!atr) return {status: 'no-atr'};
  return {status: 'scored', ...barrier(bars, t, dir, entry, entry - dir * riskDistance, entry + dir * k * atr, m)};
}
