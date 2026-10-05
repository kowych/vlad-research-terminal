import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

export function readFixture(name) {
  const raw = readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
  if (createHash('sha256').update(raw).digest('hex') !== manifest.fixtureSha256[name]) {
    throw new Error(`Frozen fixture checksum mismatch: ${name}`);
  }
  return JSON.parse(raw);
}
const reference = readFileSync(new URL('./legacy-reference.js.txt', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf8'));
if (createHash('sha256').update(reference).digest('hex') !== manifest.oracleSha256) {
  throw new Error('Frozen legacy reference checksum mismatch.');
}

export function scenarioInput(scenario) {
  const input = readFixture('input.json');
  if (scenario.cutoff) {
    for (const [pair, bars] of Object.entries(input.pairs)) {
      input.pairs[pair] = bars.filter((bar) => bar.datetime.slice(0, 10) <= scenario.cutoff);
    }
  }
  for (const pair of scenario.omit || []) delete input.pairs[pair];
  if (scenario.synthetic) {
    input.pairs = {};
    for (const [index, pair] of ['EUR/USD', 'AUD/USD', 'GBP/USD'].entries()) {
      input.pairs[pair] = Array.from({ length: 30 }, (_, offset) => {
        const date = new Date(Date.parse('2026-09-21T12:00:00Z') - offset * 86_400_000);
        const close = 120 + index * 10 - offset * 0.5;
        return { datetime: date.toISOString().slice(0, 10), open: close - 0.1, high: close + 0.5, low: close - 0.5, close };
      });
    }
    input.todayEvents = [
      { currency: 'EUR', impact: 'high', title: 'Policy rate decision', time: '14:00' },
      { currency: 'AUD', impact: 'medium', title: 'Retail sales', time: '15:00' },
    ];
    input.weekEvents = [];
    input.context = null;
  }
  return input;
}

export function replayScenario(scenario) {
  const input = scenarioInput(scenario);
  const epoch = Date.parse(scenario.now);
  class FrozenDate extends Date {
    constructor(...args) { super(...(args.length ? args : [epoch])); }
    static now() { return epoch; }
  }
  // No fetch, filesystem, process, timers, DOM or credentials enter this context.
  const sandbox = vm.createContext({ Date: FrozenDate, structuredClone, window: {}, input });
  const result = new vm.Script(`${reference}\nbaselineEvaluate(input)`).runInContext(sandbox, { timeout: 2000 });
  return JSON.parse(JSON.stringify(result));
}
