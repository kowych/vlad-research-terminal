// Pure scoring for the Daily forward scorecard (plan docs/daily-pipeline-plan-20261130.md §0).
// No I/O: the CLI loads saved runs and H4 bars read-only and passes plain objects here.

export const METHOD = {
  version: 'daily-scorecard-v1',
  horizons: {H4: 1, D1: 6},       // H4 bars after the last bar closed by publication
  touchWindow: 30,                // bars after publication in which the scenario zone may be touched
  tradeLimit: 30,                 // bars after the touch before a time exit
  stopBufferAtr: 0.1,             // stop beyond the far zone boundary
  targetAtr: 1.5,                 // pre-registered k; k=1 and k=2 are sensitivity only
  costR: 0.05,
  bootstrap: 5000,
  seed: 7,
};

const sign = x => x > 0 ? 1 : x < 0 ? -1 : 0;
const day = t => new Date(t).toLocaleDateString('sv-SE', {timeZone: 'Europe/Warsaw'});
const dir = d => d === 'up' ? 1 : d === 'down' ? -1 : 0;

// One bar per start: the latest revision collected after the bar closed. A bar seen only while forming is dropped.
// Rows: {start, end, generated, open, high, low, close} with times in ms.
export function finalBars(rows) {
  const best = new Map();
  for (const r of rows) {
    if (r.generated < r.end) continue;
    const prev = best.get(r.start);
    if (!prev || r.generated > prev.generated) best.set(r.start, r);
  }
  return [...best.values()].sort((a, b) => a.end - b.end).map(({generated, ...bar}) => bar);
}

// Index of the last bar whose end is at or before t, or -1.
export function lastClosed(bars, t) {
  let lo = 0, hi = bars.length - 1, found = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (bars[mid].end <= t) { found = mid; lo = mid + 1; } else hi = mid - 1; }
  return found;
}

export function atr14(bars, i) {
  if (i < 14) return null;
  let total = 0;
  for (let k = i - 13; k <= i; k++) total += Math.max(bars[k].high - bars[k].low, Math.abs(bars[k].high - bars[k - 1].close), Math.abs(bars[k].low - bars[k - 1].close));
  return total / 14;
}

// One call per Warsaw day and instrument: the last saved run of that day wins.
export function dailyCalls(runs) {
  const calls = new Map();
  for (const run of runs) for (const card of run.cards ?? []) {
    const key = day(run.published) + '|' + card.i;
    const prev = calls.get(key);
    if (prev && prev.published >= run.published) continue;
    const instrument = run.instruments?.[card.i] ?? {};
    calls.set(key, {
      day: day(run.published), i: card.i, published: run.published, model: run.model ?? 'unknown', runId: run.id,
      dir: dir(card.dir), disp: card.disp, zone: (instrument.levels ?? []).find(l => l.id === card.zone) ?? null,
      sma: instrument.smaBias === 'Long' ? 1 : instrument.smaBias === 'Short' ? -1 : 0,
      analog: analogSignal(instrument),
    });
  }
  return [...calls.values()];
}

// Rule analogue on the same saved features: D1 structure direction plus a zone of that role inside/near.
export function analogSignal(instrument) {
  const d = dir(instrument.d1Structure);
  if (!d) return null;
  const role = d === 1 ? 'support' : 'resistance';
  const zones = (instrument.levels ?? []).filter(l => l.role === role && (l.location === 'inside' || l.location === 'near'));
  const zone = zones.find(l => l.location === 'inside') ?? zones[0];
  return zone ? {dir: d, zone} : null;
}

// Close-to-close direction after h bars; momentum looks the same h bars back.
export function directionOutcome(call, bars, h, d = call.dir) {
  if (!bars || !d) return {status: 'no-call'};
  const i = lastClosed(bars, call.published);
  if (i < h || i + h >= bars.length) return {status: 'no-price'};
  const move = sign(bars[i + h].close - bars[i].close);
  if (!move) return {status: 'tie'};
  return {status: 'scored', move, hit: d === move, momentumHit: sign(bars[i].close - bars[i - h].close) === move};
}

// Triple barrier on the zone: entry at the touch bar close, stop beyond the far boundary, target k·ATR, time limit.
export function zoneTrade(bars, published, d, zone, m = METHOD) {
  if (!bars || !d || !zone || !Number.isFinite(zone.low) || !Number.isFinite(zone.high)) return {status: 'no-zone'};
  const i = lastClosed(bars, published);
  if (i < 0) return {status: 'no-price'};
  let t = -1;
  for (let k = i + 1; k <= i + m.touchWindow && k < bars.length; k++) if (bars[k].low <= zone.high && bars[k].high >= zone.low) { t = k; break; }
  if (t < 0) return i + m.touchWindow < bars.length ? {status: 'no-touch'} : {status: 'open'};
  const atr = atr14(bars, t);
  if (!atr) return {status: 'no-price'};
  const entry = bars[t].close, stop = d === 1 ? zone.low - m.stopBufferAtr * atr : zone.high + m.stopBufferAtr * atr;
  const risk = d * (entry - stop);
  if (!(risk > 0)) return {status: 'invalid-at-touch'};
  const target = entry + d * m.targetAtr * atr;
  for (let k = t + 1; k <= t + m.tradeLimit; k++) {
    if (k >= bars.length) return {status: 'open'};
    const b = bars[k];
    const stopHit = d === 1 ? b.low <= stop : b.high >= stop, targetHit = d === 1 ? b.high >= target : b.low <= target;
    // A bar that opens beyond the stop fills at its open (a weekend gap loses more than 1R).
    const gapped = Number.isFinite(b.open) && (d === 1 ? b.open < stop : b.open > stop);
    if (stopHit) return {status: 'scored', exit: 'stop', r: (gapped ? d * (b.open - entry) / risk : -1) - m.costR};
    if (targetHit) return {status: 'scored', exit: 'target', r: m.targetAtr * atr / risk - m.costR};
  }
  return {status: 'scored', exit: 'time', r: d * (bars[t + m.tradeLimit].close - entry) / risk - m.costR};
}

function rng(seed) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }

// Bootstrap by day: calls on the same day share market moves. `stat` maps a sample to a number.
export function bootstrapByDay(rows, stat, m = METHOD) {
  const days = [...new Set(rows.map(r => r.day))];
  if (!days.length) return null;
  const byDay = Object.fromEntries(days.map(d => [d, rows.filter(r => r.day === d)]));
  const rand = rng(m.seed), values = [];
  for (let b = 0; b < m.bootstrap; b++) {
    const sample = [];
    for (let k = 0; k < days.length; k++) sample.push(...byDay[days[Math.floor(rand() * days.length)]]);
    const v = stat(sample); if (Number.isFinite(v)) values.push(v);
  }
  values.sort((a, b) => a - b);
  return [values[Math.floor(values.length * 0.025)], values[Math.floor(values.length * 0.975) - 1]];
}

const round = (v, d = 3) => v === null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
const share = (rows, f) => rows.length ? rows.filter(f).length / rows.length : null;
const mean = rows => rows.length ? rows.reduce((s, r) => s + r.r, 0) / rows.length : null;
const counts = list => list.reduce((o, s) => (o[s] = (o[s] ?? 0) + 1, o), {});

export function directionSummary(calls, bars, h, m = METHOD) {
  const outcomes = calls.map(c => ({c, o: directionOutcome(c, bars[c.i], h)}));
  const rows = outcomes.filter(x => x.o.status === 'scored').map(({c, o}) => ({...c, ...o, smaHit: c.sma ? c.sma === o.move : null}));
  const best = s => Math.max(0.5, share(s, r => r.momentumHit), Math.max(share(s, r => r.move === 1), 1 - share(s, r => r.move === 1)));
  const hit = share(rows, r => r.hit), sma = rows.filter(r => r.smaHit !== null);
  return {
    n: rows.length, days: new Set(rows.map(r => r.day)).size, excluded: counts(outcomes.filter(x => x.o.status !== 'scored').map(x => x.o.status)),
    hit: round(hit), momentum: round(share(rows, r => r.momentumHit)), majority: round(rows.length ? Math.max(share(rows, r => r.move === 1), 1 - share(rows, r => r.move === 1)) : null),
    sma20: {n: sma.length, hit: round(share(sma, r => r.smaHit))},
    bestBaseline: round(rows.length ? best(rows) : null), diff: round(rows.length ? hit - best(rows) : null),
    ci95: rows.length ? bootstrapByDay(rows, s => share(s, r => r.hit) - best(s), m).map(v => round(v)) : null,
    byDisposition: Object.fromEntries([...new Set(rows.map(r => r.disp))].map(d => { const g = rows.filter(r => r.disp === d); return [d, {n: g.length, hit: round(share(g, r => r.hit))}]; })),
    byModel: Object.fromEntries([...new Set(rows.map(r => r.model))].map(d => { const g = rows.filter(r => r.model === d); return [d, {n: g.length, hit: round(share(g, r => r.hit)), momentum: round(share(g, r => r.momentumHit))}]; })),
  };
}

function tradeSummary(rows, statuses, m) {
  return {
    n: rows.length, days: new Set(rows.map(r => r.day)).size, excluded: counts(statuses),
    meanR: round(mean(rows)), ci95: rows.length ? bootstrapByDay(rows, mean, m).map(v => round(v)) : null,
    exits: counts(rows.map(r => r.exit)), targetFirst: round(share(rows, r => r.exit === 'target')),
  };
}

export function zoneSummary(calls, bars, m = METHOD) {
  const daily = calls.map(c => ({c, o: zoneTrade(bars[c.i], c.published, c.dir, c.zone, m)}));
  const dailyRows = daily.filter(x => x.o.status === 'scored').map(({c, o}) => ({...c, ...o}));
  const analog = calls.filter(c => c.analog).map(c => ({c, o: zoneTrade(bars[c.i], c.published, c.analog.dir, c.analog.zone, m)}));
  const analogRows = analog.filter(x => x.o.status === 'scored').map(({c, o}) => ({...c, ...o}));
  const byDisp = Object.fromEntries([...new Set(dailyRows.map(r => r.disp))].map(d => { const g = dailyRows.filter(r => r.disp === d); return [d, {n: g.length, meanR: round(mean(g))}]; }));
  const iw = dailyRows.filter(r => r.disp === 'interesting' || r.disp === 'watch');
  const iwDiff = s => { const i = s.filter(r => r.disp === 'interesting'), w = s.filter(r => r.disp === 'watch'); return i.length && w.length ? mean(i) - mean(w) : NaN; };
  return {
    daily: {...tradeSummary(dailyRows, daily.filter(x => x.o.status !== 'scored').map(x => x.o.status), m), byDisposition: byDisp,
      interestingMinusWatch: {diff: round(iwDiff(iw)), ci95: iw.length ? bootstrapByDay(iw, iwDiff, m).map(v => round(v)) : null},
      byModel: Object.fromEntries([...new Set(dailyRows.map(r => r.model))].map(d => { const g = dailyRows.filter(r => r.model === d); return [d, {n: g.length, meanR: round(mean(g))}]; }))},
    analog: tradeSummary(analogRows, analog.filter(x => x.o.status !== 'scored').map(x => x.o.status), m),
  };
}

export function scorecard(runs, bars, m = METHOD) {
  const calls = dailyCalls(runs);
  return {
    method: m, runs: runs.length, uniqueCalls: calls.length,
    directions: counts(calls.map(c => c.dir === 1 ? 'up' : c.dir === -1 ? 'down' : 'unclear')),
    direction: {H4: directionSummary(calls, bars, m.horizons.H4, m), D1: directionSummary(calls, bars, m.horizons.D1, m)},
    zones: zoneSummary(calls, bars, m),
  };
}
