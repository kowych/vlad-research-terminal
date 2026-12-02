// Daily forward scorecard: read-only. Reads saved Daily runs and H4 bars, writes reports/daily-scorecard/<date>.{json,md}.
// Usage (from the project root, where .env.local provides DATABASE_URL): node scripts/daily-scorecard.mjs
import pg from 'pg';
import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {scorecard, finalBars, METHOD} from './daily-scorecard-core.mjs';

createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(), false, {info() {}, error() {}});
if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required');
// Read-only at the session level: any accidental write fails inside PostgreSQL.
const db = new pg.Client({connectionString: process.env.DATABASE_URL, options: '-c default_transaction_read_only=on -c statement_timeout=120000'});

const RUNS_SQL = `
select r.id::text id, coalesce(r.packet#>>'{state,finishedAt}', r.created_at::text) published,
  (select a.invocation->>'model' from fundamental_agent_responses a
    where a.role='analyst' and a.created_at between (r.packet#>>'{state,startedAt}')::timestamptz and r.created_at
    order by a.created_at desc limit 1) model,
  (select jsonb_agg(jsonb_build_object('i',c->>'instrumentId','dir',c->>'direction','disp',c->>'disposition','zone',c#>>'{scenario,zoneId}'))
    from jsonb_array_elements(r.packet#>'{state,result,instruments}') c) cards,
  (select jsonb_object_agg(k, jsonb_build_object('smaBias',v#>>'{price,H4,bias}','d1Structure',v#>>'{zoneContext,D1,structure}',
      'levels',(select jsonb_agg(jsonb_build_object('id',l->>'id','low',(l->>'low')::float8,'high',(l->>'high')::float8,'role',l->>'role','location',l->>'location')) from jsonb_array_elements(v->'levels') l)))
    from jsonb_each(r.packet#>'{state,snapshot,instruments}') s(k,v)) instruments
from fundamental_assessment_runs r
where r.packet->>'kind'='terminal' and r.packet#>>'{state,status}' in ('completed','partial') and r.packet#>'{state,result,instruments}' is not null
order by r.created_at`;

// Every revision of the provider H4 series; finalBars keeps the one collected after each bar closed.
const BARS_SQL = `
select split_part(v.series_slug,'.',1) instrument, v.bar_start, v.bar_end, r.generated_at, v.open, v.high, v.low, v.close
from market_interval_bar_revisions v join market_input_revisions r on r.id = v.input_revision_id
where v.series_slug like '%.h4.v1' and v.bar_start > $1::timestamptz`;

await db.connect();
try {
  await db.query('begin isolation level repeatable read read only');
  const runs = (await db.query(RUNS_SQL)).rows.map(r => ({...r, published: Date.parse(r.published)}));
  if (!runs.length) throw Error('No saved Daily runs');
  const from = new Date(Math.min(...runs.map(r => r.published)) - 20 * 86400000).toISOString();
  const raw = {};
  for (const b of (await db.query(BARS_SQL, [from])).rows) (raw[b.instrument] ??= []).push({start: Date.parse(b.bar_start), end: Date.parse(b.bar_end), generated: Date.parse(b.generated_at), open: b.open, high: b.high, low: b.low, close: b.close});
  const bars = Object.fromEntries(Object.entries(raw).map(([k, rows]) => [k, finalBars(rows)]));
  await db.query('commit');
  const lastBar = new Date(Math.max(...Object.values(bars).map(l => l.at(-1).end))).toISOString();
  const result = {generatedAt: new Date().toISOString(), dataThrough: lastBar, ...scorecard(runs, bars)};
  const dir = path.resolve('reports/daily-scorecard'), stamp = result.generatedAt.slice(0, 10);
  await mkdir(dir, {recursive: true});
  await writeFile(path.join(dir, stamp + '.json'), JSON.stringify(result, null, 2) + '\n');
  await writeFile(path.join(dir, stamp + '.md'), markdown(result));
  console.log(JSON.stringify({report: path.join(dir, stamp + '.md'), dataThrough: lastBar, H4: pick(result.direction.H4), D1: pick(result.direction.D1), dailyZoneMeanR: result.zones.daily.meanR, analogMeanR: result.zones.analog.meanR}));
} finally {
  await db.end();
}

function pick(s) { return {n: s.n, hit: s.hit, momentum: s.momentum, diff: s.diff, ci95: s.ci95}; }

function markdown(r) {
  const pct = v => v === null ? '—' : (v * 100).toFixed(1) + '%', ci = c => c ? '[' + c.map(v => v === null ? '—' : v).join('; ') + ']' : '—';
  const dirRow = (h, s) => `| ${h} | ${s.n} (${s.days}) | ${pct(s.hit)} | ${pct(s.momentum)} | ${pct(s.sma20.hit)} (N=${s.sma20.n}) | ${pct(s.majority)} | ${s.diff} | ${ci(s.ci95)} |`;
  const z = r.zones;
  return `# Счёт Daily — ${r.generatedAt.slice(0, 10)}

Метод \`${METHOD.version}\` (план §0). Данные цен по ${r.dataThrough}. Прогонов: ${r.runs}; уникальных вызовов «день × инструмент»: ${r.uniqueCalls}; направления: ${JSON.stringify(r.directions)}. Решение по гипотезам H4/H5 — при 60+ торговых днях.

## Направление (закрытие через h баров H4)

| Горизонт | N (дней) | Daily | Momentum | SMA20 | Большинство | Разница с лучшей базой | 95% интервал |
|---|---|---|---|---|---|---|---|
${dirRow('H4', r.direction.H4)}
${dirRow('D1', r.direction.D1)}

По статусу D1: ${Object.entries(r.direction.D1.byDisposition).map(([k, v]) => `${k} ${pct(v.hit)} (N=${v.n})`).join(', ')}. По модели D1: ${Object.entries(r.direction.D1.byModel).map(([k, v]) => `${k} ${pct(v.hit)} vs momentum ${pct(v.momentum)} (N=${v.n})`).join('; ')}.

## Сценарная зона: три барьера (цель ${METHOD.targetAtr}·ATR, стоп за зоной +${METHOD.stopBufferAtr}·ATR, лимит ${METHOD.tradeLimit} баров, издержки ${METHOD.costR}R)

| Набор | N (дней) | Средний R | 95% интервал | Цель первой | Выходы | Исключено |
|---|---|---|---|---|---|---|
| Daily | ${z.daily.n} (${z.daily.days}) | ${z.daily.meanR} | ${ci(z.daily.ci95)} | ${pct(z.daily.targetFirst)} | ${JSON.stringify(z.daily.exits)} | ${JSON.stringify(z.daily.excluded)} |
| Правило-аналог | ${z.analog.n} (${z.analog.days}) | ${z.analog.meanR} | ${ci(z.analog.ci95)} | ${pct(z.analog.targetFirst)} | ${JSON.stringify(z.analog.exits)} | ${JSON.stringify(z.analog.excluded)} |

Daily по статусу: ${Object.entries(z.daily.byDisposition).map(([k, v]) => `${k} ${v.meanR}R (N=${v.n})`).join(', ')}. interesting − watch: ${z.daily.interestingMinusWatch.diff}R ${ci(z.daily.interestingMinusWatch.ci95)}. По модели: ${Object.entries(z.daily.byModel).map(([k, v]) => `${k} ${v.meanR}R (N=${v.n})`).join('; ')}.

Правило-аналог: направление структуры D1 и зона той же роли inside/near из того же сохранённого снимка. «open» — сделка ещё не завершена данными; «no-touch» — зона не тронута за ${METHOD.touchWindow} баров.
`;
}
