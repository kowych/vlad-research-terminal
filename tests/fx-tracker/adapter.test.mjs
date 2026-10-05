import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Native Node tests compile only the pure TypeScript modules, without Next.js/DB.
function loadModule(relative) {
  let code = ts.transpileModule(readFileSync(new URL(relative, import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
  if (code.includes('from "./types"')) {
    const dependency = ts.transpileModule(readFileSync(new URL('../../lib/fx-tracker/types.ts', import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
    code = code.replaceAll('from "./types"', `from "data:text/javascript;base64,${Buffer.from(dependency).toString('base64')}"`);
  }
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { parseLegacyAssignment, parseSidecar, normaliseBars, sourceRecords, mergeRecords, buildSnapshot, expectedClosedDate, warsawDate } = await loadModule('../../lib/fx-tracker/core.ts');
const { refreshAllowed } = await loadModule('../../lib/fx-tracker/refresh-access.ts');
const fixture = JSON.parse(readFileSync(new URL('./fixtures/input.json', import.meta.url), 'utf8'));
const now = new Date('2026-09-21T13:15:34Z');
const epoch = now.getTime() / 1000;
const payload = { generated_epoch: epoch, pairs: fixture.pairs };

test('JSON and legacy bridge agree, without evaluating scripts', () => {
  const raw = `// legacy cache\nwindow.LEVELS_DATA = ${JSON.stringify(payload)};\n`;
  assert.deepEqual(parseLegacyAssignment(raw, 'LEVELS_DATA'), payload);
  assert.deepEqual(parseSidecar(JSON.stringify({ schemaVersion: 1, kind: 'LEVELS_DATA', payload }), 'LEVELS_DATA'), payload);
  assert.throws(() => parseLegacyAssignment(raw + 'process.exit(1)', 'LEVELS_DATA'));
  assert.throws(() => parseLegacyAssignment('window.LEVELS_DATA = { "x": (()=>1)() };', 'LEVELS_DATA'));
  assert.throws(() => parseSidecar('{"schemaVersion":2}', 'LEVELS_DATA'));
});
test('malformed OHLC is rejected, valid strings preserved, duplicates normalised', () => {
  const valid = { datetime: '2026-09-21', open: '1', high: '2', low: '0.5', close: '1.5' };
  const bars = normaliseBars([valid, valid, { ...valid, datetime: '2026-02-30' }, { ...valid, close: null }, { ...valid, high: '0' }]);
  assert.deepEqual(bars, [{ datetime: '2026-09-21', open: 1, high: 2, low: 0.5, close: 1.5 }]);
});
test('all 17 markets retain saved raw bars and source labels', () => {
  const records = sourceRecords('LEVELS_DATA', payload, 'vault-json', now);
  assert.equal(records.length, 17);
  assert.match(records.find(row => row.key === 'market:USOIL').provider, /futures proxy/);
  const snap = buildSnapshot(records, [], now);
  assert.equal(snap.markets.length, 17);
  assert.equal(snap.marketStatus, 'fresh');
  assert.equal(snap.status, 'partial'); // Macro feeds were not part of this input.
  assert.deepEqual(records.find(row => row.key === 'market:EUR/USD').payload.bars, normaliseBars(fixture.pairs['EUR/USD']));
  const frozen = JSON.parse(readFileSync(new URL('./fixtures/expected.json', import.meta.url), 'utf8'))['saved-live-d1'];
  assert.equal(snap.markets.find(row => row.instrument === 'EUR/USD').bars.length, frozen.cards.find(row => row.pair === 'EUR/USD').candleCount);
});
test('new calendar never makes old prices fresh; partial imports retain last good markets', () => {
  const existing = sourceRecords('LEVELS_DATA', payload, 'vault-json', now);
  const current = new Date('2026-10-04T12:00:00Z');
  const partial = sourceRecords('LEVELS_DATA', { generated_epoch: current.getTime()/1000, pairs: { 'EUR/USD': [] } }, 'vault-json', current);
  const calendar = sourceRecords('DASHBOARD_DATA', { generated_epoch: current.getTime()/1000, events: [], weekEvents: [] }, 'vault-json', current);
  const snap = buildSnapshot(mergeRecords(existing, [...partial, ...calendar]), [{ source:'levels', code:'missing' }], current);
  assert.equal(snap.markets.filter(row => row.status === 'stale').length, 17);
  assert.equal(snap.feeds.find(row => row.key === 'calendar').status, 'fresh');
  assert.equal(snap.markets[0].generatedAt, now.toISOString());
});
test('newer source wins, an older digest cannot overwrite manual refresh', () => {
  const older = sourceRecords('LEVELS_DATA', payload, 'vault-json', now);
  const newer = { ...older[0], generatedAt: '2026-09-22T12:00:00Z', transport:'manual-refresh' };
  assert.equal(mergeRecords([newer], older).find(row => row.key === newer.key).transport, 'manual-refresh');
});
test('gaps are checked independently, missing constituent remains missing', () => {
  const records = sourceRecords('LEVELS_DATA', payload, 'vault-json', now);
  const usd = records.find(row => row.key === 'market:USD/JPY');
  usd.payload.bars = usd.payload.bars.filter(bar => bar.datetime < '2026-09-18');
  const snap = buildSnapshot(records, [], now);
  assert.equal(snap.markets.find(row => row.instrument === 'USD/JPY').gap, true);
  assert.equal(snap.markets.find(row => row.instrument === 'EUR/USD').gap, false);
  assert.equal(buildSnapshot([], [], now).status, 'missing');
});
test('calendar/market payloads do not expose scanner, Roy or arbitrary source fields', () => {
  const records = sourceRecords('MARKET_CONTEXT', { generated_epoch: epoch, regime:{usd:'BEAR',risk:'ON',secret:'x'}, mech_track:{private:'x'}, news_items:[{title:'Example',url:'javascript:alert(1)',secret:'x'}] }, 'vault-json', now);
  const encoded = JSON.stringify(records);
  assert.equal(encoded.includes('private'), false); assert.equal(encoded.includes('secret'), false);
  assert.equal(encoded.includes('javascript:'), false);
});
test('Warsaw midnight/DST and FX versus crypto weekend expectations', () => {
  assert.equal(warsawDate(new Date('2026-03-29T22:30:00Z')), '2026-03-30');
  assert.equal(expectedClosedDate(new Date('2026-03-29T12:00:00Z'), false), '2026-03-27');
  assert.equal(expectedClosedDate(new Date('2026-03-29T12:00:00Z'), true), '2026-03-28');
  assert.equal(warsawDate(new Date('2026-10-25T23:30:00Z')), '2026-10-26');
});
test('refresh requires explicit enablement and same-origin local development or token', () => {
  const request = new Request('http://localhost:3000/api/fx-tracker/refresh', { method:'POST',headers:{origin:'http://localhost:3000'} });
  assert.equal(refreshAllowed(request,{enabled:true,development:true}),true);
  assert.equal(refreshAllowed(request,{enabled:false,development:true}),false);
  assert.equal(refreshAllowed(request,{enabled:true,development:false}),false);
  const cross = new Request(request,{headers:{origin:'https://other.example'}});
  assert.equal(refreshAllowed(cross,{enabled:true,development:true}),false);
  const authorised = new Request(request,{headers:{authorization:'Bearer test-token'}});
  assert.equal(refreshAllowed(authorised,{enabled:true,development:false,token:'test-token'}),true);
});

test('stale calendar fallback keeps acquisition time and failed feed does not replace last-good', () => {
  const rows = sourceRecords('MARKET_CONTEXT', { generated_epoch:epoch, calendar_fetched_epoch:epoch-48*3600, today_events:[], week_events:[], calendar_status:'cache' }, 'vault-json', now);
  const snap = buildSnapshot(rows, [], now);
  assert.equal(snap.feeds.find(row => row.key === 'calendar').status,'stale');
  const failed = sourceRecords('MARKET_CONTEXT', { generated_epoch:epoch, today_events:[], week_events:[], calendar_status:'HTTPError: unavailable' }, 'vault-json', now);
  assert.equal(failed.some(row => row.key === 'calendar'),false);
  assert.equal(refreshAllowed(new Request('http://localhost',{headers:{authorization:'Bearer éé'}}),{enabled:true,development:false,token:'abcd'}),false);
});

test('prompt calendar strings never replace the full structured calendar', () => {
  const rows = sourceRecords('MARKET_CONTEXT', { generated_epoch:epoch, today_events:['17:00 EUR [MED] Speech'], week_events:['2026-09-22 05:10 AUD [HIGH] Speech'] },'legacy-json-assignment', now);
  assert.equal(rows.some(row => row.key === 'calendar'),false);
  const records = sourceRecords('DASHBOARD_DATA', { generated_epoch:epoch, date:'2026-09-21', events:[{time:'17:00',currency:'EUR',impact:'medium',title:'Speech'}], weekEvents:[] },'vault-json',now);
  const atOpen = buildSnapshot(records,[],now).feeds.find(row => row.key === 'calendar').data;
  assert.equal(atOpen.todayEvents[0].past,false);
  const later = buildSnapshot(records,[],new Date('2026-09-22T08:00:00Z')).feeds.find(row => row.key === 'calendar').data;
  assert.equal(later.todayEvents.length,0);
  assert.equal(later.weekEvents[0].past,true);
});

test('structured stale calendar can be bootstrapped with honest source age', () => {
  const records = sourceRecords('MARKET_CONTEXT', {generated_epoch:epoch,calendar_fetched_epoch:epoch-8*3600,calendar_status:'stale cache (HTTPError)',week_events:[{date:'2026-09-21',time:'17:00',currency:'EUR',title:'Speech',impact:'medium'}]},'vault-json',now);
  const calendar = buildSnapshot(records,[],now).feeds.find(row => row.key === 'calendar');
  assert.equal(calendar.status,'stale');
  assert.equal(calendar.data.weekEvents.length,1);
});

 test('production browser refresh requires explicit local mode and matching loopback origin',()=>{
 const local=new Request('http://127.0.0.1:3000/api/fx-tracker/refresh',{headers:{origin:'http://127.0.0.1:3000','sec-fetch-site':'same-origin'}});
 assert.equal(refreshAllowed(local,{enabled:true,development:false,localMode:true}),true);
 assert.equal(refreshAllowed(local,{enabled:true,development:false,localMode:false}),false);
 assert.equal(refreshAllowed(new Request(local,{headers:{origin:'https://other.example'}}),{enabled:true,development:false,localMode:true}),false);
 assert.equal(refreshAllowed(new Request('https://public.example/api/fx-tracker/refresh',{headers:{origin:'https://public.example'}}),{enabled:true,development:false,localMode:true}),false);
 });

 test('Next production normalised hostname respects direct Host, not forwarded Host',()=>{
 const request=new Request('http://localhost:3111/api/fx-tracker/refresh',{headers:{host:'127.0.0.1:3111',origin:'http://127.0.0.1:3111','sec-fetch-site':'same-origin'}});
 const config={enabled:true,development:false,localMode:true};
 assert.equal(refreshAllowed(request,config),true);
 assert.equal(refreshAllowed(new Request(request,{headers:{host:'public.example:3111',origin:'http://public.example:3111'}}),config),false);
 assert.equal(refreshAllowed(new Request(request,{headers:{host:'localhost:3111',origin:'http://127.0.0.1:3111','x-forwarded-host':'127.0.0.1:3111'}}),config),false);
 });
