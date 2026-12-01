// Zone study (slice 6) CLI: read-only. Run from the main checkout (its .env.local gives DATABASE_URL):
//   node ../vlad-research-zones/scripts/zone-study.mjs --period dev [--strict]
//   node ../vlad-research-zones/scripts/zone-study.mjs --period validation --prereg ../vlad-research-zones/docs/zone-study-preregistration.md [--strict]
// Writes reports/zone-study/<mode>.json (deterministic) and .md. The holdout is closed in code (zone-study-core barLimit).
import pg from 'pg';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {METHOD, PERIODS, VARIANTS, barLimit, assertNoHoldout, sha256, studyInstrument, shadowEvents, labelZone, labelMomentum, weekBootstrap, weekOf, atr14} from './zone-study-core.mjs';

const ROOT = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]]] : a, []));
const period = args.period;
if (!['dev', 'validation'].includes(period)) throw Error('--period dev|validation');
const preregText = args.prereg ? readFileSync(args.prereg, 'utf8') : null;
const limit = barLimit({period, holdoutFinal: args['holdout-final']}, preregText);
let variants = Object.keys(VARIANTS);
if (period === 'validation') {
  if (!preregText) throw Error('Validation needs --prereg <committed pre-registration>');
  const spec = JSON.parse(preregText.match(/```json\n([\s\S]*?)\n```/)?.[1] ?? 'null');
  if (!spec || !Array.isArray(spec.variants) || spec.variants.length > 3 || spec.variants.some(v => !VARIANTS[v] || v === 'all')) throw Error('Pre-registration must list 1-3 known variants (base "all" is always reported).');
  if (spec.method !== METHOD.version || spec.seed !== METHOD.seed || spec.targetAtr !== METHOD.targetAtr) throw Error('Pre-registration does not match the method in code.');
  variants = ['all', ...spec.variants];
}
const tolerant = !args.strict, mode = period + (tolerant ? '' : '-strict');

createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(), false, {info() {}, error() {}});
if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required');
const {moduleUrl} = await import(new URL('scripts/server-module-loader.mjs', ROOT));
const zones = await import(moduleUrl(new URL('lib/research/daily-ai-zones.ts', ROOT)));
const session = await import(moduleUrl(new URL('lib/market/utc-session.ts', ROOT)));
const clock = await import(new URL('lib/market/fx-session-clock.mjs', ROOT));
const api = {...zones, fxDailyBars: session.fxDailyBars, session: session.FX_DAILY_SESSION, nextBoundary: clock.nextFxH4Boundary};
const zonesHash = sha256(readFileSync(new URL('lib/research/daily-ai-zones.ts', ROOT), 'utf8'));

const INSTRUMENTS = ['aud-jpy', 'aud-nzd', 'aud-usd', 'eur-cad', 'eur-chf', 'eur-jpy', 'eur-nzd', 'eur-usd', 'gbp-usd', 'nzd-usd', 'usd-cad', 'usd-chf', 'usd-jpy', 'usd-pln', 'xau-usd'];
const db = new pg.Client({connectionString: process.env.DATABASE_URL, options: '-c default_transaction_read_only=on -c statement_timeout=300000'});
await db.connect();
const bars = {};
try {
  await db.query('begin isolation level repeatable read read only');
  const {rows} = await db.query(`select split_part(v.series_slug,'.',1) i, v.id::text id, v.input_revision_id::text "inputId", v.bar_start, v.bar_end, v.open, v.high, v.low, v.close,
      count(*) over (partition by v.series_slug, v.bar_start) versions
    from market_interval_bar_revisions v where v.series_slug = any($1::text[]) and v.bar_end <= $2::timestamptz order by 1, v.bar_start`, [INSTRUMENTS.map(i => i + '.twelvedata.poi.h4.v1'), limit]);
  await db.query('commit');
  for (const r of rows) {
    if (Number(r.versions) !== 1) throw Error('More than one revision for ' + r.i + ' ' + r.bar_start.toISOString());
    const end = r.bar_end.toISOString();
    (bars[r.i] ??= []).push({id: r.id, inputId: r.inputId, start: r.bar_start.toISOString(), end, open: r.open, high: r.high, low: r.low, close: r.close, availableAt: end, collectedAt: end});
  }
} finally { await db.end(); }
for (const list of Object.values(bars)) assertNoHoldout(list, limit);
const maxEnd = Object.values(bars).flat().reduce((a, b) => b.end > a ? b.end : a, '');

const round = (v, d = 4) => v === null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
const mean = xs => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
const counts = xs => xs.reduce((o, s) => (o[s] = (o[s] ?? 0) + 1, o), {});
const periods = period === 'dev' ? ['dev'] : ['dev', 'validation'];
const result = {method: METHOD, mode, tolerant, limit, maxBarEnd: maxEnd, zonesHash, preregSha256: preregText ? sha256(preregText) : null, variants, instruments: {}, periods: {}};

const studies = [];
for (const id of INSTRUMENTS) {
  if (!bars[id]) continue;
  const t0 = Date.now(), s = studyInstrument({id, bars: bars[id], api, tolerant});
  s.shadows = Array.from({length: METHOD.shadows}, (_, rep) => shadowEvents(s, rep));
  studies.push(s);
  result.instruments[id] = {bars: bars[id].length, adjacency: s.adjacency, windows: s.windows, births: s.births.length};
  console.error(id, JSON.stringify(result.instruments[id]), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

function labelled(list, s, p, k) {
  return list.filter(e => e.period === p).map(e => ({e, l: labelZone(s.bars, e.t, e.dir, e.zone, k, PERIODS[p].to), week: weekOf(Date.parse(s.bars[e.t].end)), id: s.id, year: s.bars[e.t].end.slice(0, 4)}));
}
const usable = rows => rows.filter(x => x.l.status === 'scored' || x.l.status === 'invalid');
function compare(real, shadow, key) {
  const a = usable(real), b = usable(shadow);
  const rows = [...a.map(x => ({week: x.week, g: 'a', r: x.l[key]})), ...b.map(x => ({week: x.week, g: 'b', r: x.l[key]}))];
  const ma = mean(a.map(x => x.l[key])), mb = mean(b.map(x => x.l[key]));
  return {real: round(ma), shadows: round(mb), diff: round(ma - mb), ci95: weekBootstrap(rows, (x, y) => x - y)?.map(v => round(v))};
}
for (const p of periods) {
  const out = result.periods[p] = {};
  for (const v of variants) {
    const density = {n: 0, any: 0, support: 0, resistance: 0, both: 0};
    for (const s of studies) for (const [k, x] of Object.entries(s.density[p]?.[v] ?? {})) density[k] += x;
    const real = studies.flatMap(s => labelled(s.events[v], s, p, METHOD.targetAtr)), shadow = studies.flatMap(s => s.shadows.flatMap(sh => labelled(sh[v], s, p, METHOD.targetAtr)));
    const a = usable(real), scored = real.filter(x => x.l.status === 'scored');
    const by = f => Object.fromEntries([...new Set(a.map(f))].sort().map(g => { const ra = a.filter(x => f(x) === g), rb = usable(shadow).filter(x => f(x) === g); return [g, {n: ra.length, real: round(mean(ra.map(x => x.l.r)), 3), shadows: round(mean(rb.map(x => x.l.r)), 3)}]; }));
    const sens = Object.fromEntries(METHOD.sensitivityK.map(k => [k, compare(studies.flatMap(s => labelled(s.events[v], s, p, k)), studies.flatMap(s => s.shadows.flatMap(sh => labelled(sh[v], s, p, k)))), 'r')]));
    // H3: the rule and momentum on the same bars, same stop distance, paired by week.
    const pairs = [];
    for (const s of studies) for (const e of s.h3[v].filter(x => x.period === p)) {
      const rule = labelZone(s.bars, e.t, e.dir, e.zone, METHOD.targetAtr, PERIODS[p].to);
      if (rule.status !== 'scored') { pairs.push({skip: rule.status}); continue; }
      const atr = atr14(s.bars, e.t), risk = e.dir * (s.bars[e.t].close - (e.dir === 1 ? e.zone.low - METHOD.stopBufferAtr * atr : e.zone.high + METHOD.stopBufferAtr * atr));
      const mom = labelMomentum(s.bars, e.t, e.momentum, risk, METHOD.targetAtr, PERIODS[p].to);
      if (mom.status !== 'scored') { pairs.push({skip: 'momentum-' + mom.status}); continue; }
      pairs.push({week: weekOf(Date.parse(s.bars[e.t].end)), rule: rule.r, momentum: mom.r, agree: e.dir === e.momentum});
    }
    const ok = pairs.filter(x => !x.skip);
    out[v] = {
      density: {n: density.n, any: round(density.any / density.n, 3), support: round(density.support / density.n, 3), resistance: round(density.resistance / density.n, 3), both: round(density.both / density.n, 3)},
      events: {n: a.length, weeks: new Set(a.map(x => x.week)).size, statuses: counts(real.map(x => x.l.status)), exits: counts(scored.map(x => x.l.exit)), targetFirst: round(scored.filter(x => x.l.exit === 'target').length / scored.length, 3),
        shadowN: usable(shadow).length, shadowStatuses: counts(shadow.map(x => x.l.status))},
      h1: compare(real, shadow, 'r'), h1Alt: compare(real, shadow, 'rAlt'), sensitivityK: sens,
      byInstrument: by(x => x.id), byYear: by(x => x.year), byTimeframe: by(x => x.e.zone.timeframe), byKind: by(x => x.e.zone.kind),
      h3: {n: ok.length, weeks: new Set(ok.map(x => x.week)).size, skipped: counts(pairs.filter(x => x.skip).map(x => x.skip)), rule: round(mean(ok.map(x => x.rule))), momentum: round(mean(ok.map(x => x.momentum))),
        diff: round(mean(ok.map(x => x.rule - x.momentum))), sameDirection: round(ok.filter(x => x.agree).length / ok.length, 3),
        ci95: weekBootstrap(ok.flatMap(x => [{week: x.week, g: 'a', r: x.rule}, {week: x.week, g: 'b', r: x.momentum}]), (x, y) => x - y)?.map(v => round(v))},
    };
  }
}

const dir = path.resolve('reports/zone-study');
await mkdir(dir, {recursive: true});
const json = JSON.stringify(result, null, 1) + '\n';
await writeFile(path.join(dir, mode + '.json'), json);
await writeFile(path.join(dir, mode + '.md'), markdown(result));
console.log(JSON.stringify({report: path.join(dir, mode + '.md'), sha256: sha256(json), maxBarEnd: maxEnd, limit}));

function markdown(r) {
  const pct = v => v === null ? '—' : (v * 100).toFixed(1) + '%', ci = c => c ? '[' + c.join('; ') + ']' : '—';
  let md = `# Zone study — ${r.mode}\n\nMethod \`${r.method.version}\`, zones code sha256 \`${r.zonesHash.slice(0, 12)}\`, pre-registration ${r.preregSha256 ? '`' + r.preregSha256.slice(0, 12) + '`' : '—'}. Bars up to ${r.maxBarEnd} (limit ${r.limit}). Adjacency: ${r.tolerant ? 'tolerant (one missing pre-weekend bar forgiven)' : 'strict runtime clock'}.\n`;
  for (const [p, vs] of Object.entries(r.periods)) {
    md += `\n## ${p}\n\n| Variant | Density any / both | Touches (weeks) | Real R | Shadows R | H1 diff | 95% CI | Diff, invalid = −1.05R | CI | k=1 diff | k=2 diff | H3 N | Rule − momentum | CI |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
    for (const [v, x] of Object.entries(vs)) md += `| ${v} | ${pct(x.density.any)} / ${pct(x.density.both)} | ${x.events.n} (${x.events.weeks}) | ${x.h1.real} | ${x.h1.shadows} | ${x.h1.diff} | ${ci(x.h1.ci95)} | ${x.h1Alt.diff} | ${ci(x.h1Alt.ci95)} | ${x.sensitivityK[1].diff} | ${x.sensitivityK[2].diff} | ${x.h3.n} | ${x.h3.diff} | ${ci(x.h3.ci95)} |\n`;
  }
  return md;
}
