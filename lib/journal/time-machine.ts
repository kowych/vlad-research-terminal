// Time machine: the idea replayed record by record, each step showing only what was recorded up to that moment.
import {execution, type DemoImage, type FollowUp, type Idea} from './model';
import {journalTimeline, type JournalTimelineItem} from './presentation';
import {sumRecordedR} from './results';

// resultR fields hold % of the account (each close's resultPct) since 5 Dec 2026.
export type MachineStep = {id: string; at: string; item: JournalTimelineItem | null; images: DemoImage[];
  open: {entry: number; remaining: number}[]; resultR: number | null; missingR: number};

export function timeMachineSteps(idea: Idea): MachineStep[] {
  const steps: MachineStep[] = [], entries: Idea['entries'] = [], events: FollowUp[] = [];
  for (const item of [null, ...journalTimeline(idea)]) {
    if (item?.kind === 'entry') entries.push(item.entry);
    if (item?.kind === 'followup') events.push(item.event);
    const closes = events.filter(f => f.change.kind === 'close' && entries.some(e => e.id === f.entryId)).map(f => f.change.kind === 'close' ? f.change.resultPct : null);
    const known = closes.filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
    steps.push({id: item?.id ?? idea.id, at: item?.at ?? idea.at, item,
      images: item === null ? idea.images : item.kind === 'entry' ? item.entry.images : item.kind === 'followup' ? item.event.images : [],
      open: entries.flatMap(e => {const remaining = execution(e, events).remaining; return remaining > 0 ? [{entry: idea.entries.findIndex(x => x.id === e.id) + 1, remaining}] : [];}),
      resultR: known.length ? sumRecordedR(known) : null, missingR: closes.length - known.length});
  }
  return steps;
}

// Prices for the trade map, each tagged with the step at which it was recorded.
export type MapEntry = {n: number; step: number; price: number; stop: number; targets: number[]; firstTargets: number[];
  stops: {step: number; value: number}[]; targetMoves: {step: number; values: number[]}[]; closes: {step: number; price: number; percent: number; reason: 'manual' | 'target' | 'stop-loss'; resultR: number | null}[]};
export function tradeMap(idea: Idea, steps: MachineStep[]): MapEntry[] {
  const at = (id: string) => steps.findIndex(s => s.id === id);
  return idea.entries.map((e, i) => {
    const own = idea.followUps.filter(f => f.entryId === e.id);
    return {n: i + 1, step: at(e.id), price: e.price, stop: e.initialStop, targets: e.initialTargets, firstTargets: e.initialTargets,
      stops: own.flatMap(f => f.change.kind === 'stop' ? [{step: at(f.id), value: f.change.value}] : []),
      targetMoves: own.flatMap(f => f.change.kind === 'targets' ? [{step: at(f.id), values: f.change.values}] : []),
      closes: own.flatMap(f => f.change.kind === 'close' ? [{step: at(f.id), price: f.change.price, percent: f.change.percent, reason: f.change.reason, resultR: typeof f.change.resultPct === 'number' ? f.change.resultPct : null}] : [])};
  });
}

// Levels known at step i only; the map scale is fitted to these, so it never hints at later prices.
export function knownMap(entries: MapEntry[], i: number): MapEntry[] {
  return entries.filter(e => e.step <= i).map(e => {
    const targetMoves = e.targetMoves.filter(t => t.step <= i);
    return {...e, targets: targetMoves.at(-1)?.values ?? e.firstTargets, targetMoves,
      stops: e.stops.filter(s => s.step <= i), closes: e.closes.filter(c => c.step <= i)};
  });
}

// Where a (known) entry stands: share still open, current levels, which side of the entry the stop is on, and how it ended.
export type MapOutcome = 'open' | 'partial' | 'target' | 'stopped' | 'breakeven' | 'closed';
export function mapStatus(e: MapEntry, direction: Idea['direction']) {
  const remaining = Math.max(0, 100 - e.closes.reduce((a, c) => a + c.percent, 0));
  const stop = e.stops.at(-1)?.value ?? e.stop, targets = e.targetMoves.at(-1)?.values ?? e.firstTargets;
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.abs(e.price - e.stop) * 1e-6;
  // -1: stop still risks money, 0: at breakeven, 1: locks in profit.
  const guard = near(stop, e.price) ? 0 : Math.sign((direction === 'LONG' ? 1 : -1) * (stop - e.price)) as -1 | 1;
  const last = e.closes.at(-1);
  const outcome: MapOutcome = remaining > 0 ? (e.closes.length ? 'partial' : 'open')
    : last!.reason === 'target' ? 'target' : last!.reason === 'manual' ? 'closed' : near(last!.price, e.price) ? 'breakeven' : 'stopped';
  return {remaining, stop, targets, guard, outcome};
}

// Linear time within the plotted span. The frame stays still while the plot grows over the first week.
export function tradeMapTime(steps: MachineStep[], entries: MapEntry[], i: number) {
  const first = Math.min(...entries.map(e => e.step));
  const last = steps[i].open.length ? i : Math.max(...entries.flatMap(e => [e.step, ...e.closes.map(c => c.step)]));
  const from = Date.parse(steps[first].at);
  const elapsed = Math.max(0, Date.parse(steps[last].at) - from);
  const width = Math.min(1, .32 + .68 * elapsed / (7 * 864e5));
  return {first, last, width, at: (step: number) => elapsed ? (Date.parse(steps[step].at) - from) / elapsed : 0};
}

// The idea as it stood at step i: later entries, updates, observation changes and review are removed.
export function ideaAtStep(idea: Idea, steps: MachineStep[], i: number): Idea {
  const seen = new Set(steps.slice(0, i + 1).map(s => s.id)), o = idea.observation;
  const observationId = o ? (o.state === 'completed' ? 'completion:' + o.completionId : 'resume:' + o.at) : null;
  return {...idea, entries: idea.entries.filter(e => seen.has(e.id)), followUps: idea.followUps.filter(f => seen.has(f.id)),
    activity: idea.activity?.filter(a => seen.has(a.id)), observation: observationId && seen.has(observationId) ? o : undefined,
    review: idea.review && seen.has('review:' + idea.review.completionId) ? idea.review : undefined};
}

// Screenshot shown at step i: the step's own, else the latest earlier one. Never a later one.
export function stageStep(steps: MachineStep[], i: number) {let j = i; while (j >= 0 && !steps[j].images.length) j--; return j;}

// Open positions start on the latest step, everything else on the first; a valid record link wins.
export function startStep(steps: MachineStep[], recordId?: string | null) {
  const linked = recordId ? steps.findIndex(s => s.id === recordId) : -1;
  return linked >= 0 ? linked : steps.at(-1)!.open.length ? steps.length - 1 : 0;
}

// Real-time positions (0..1) with a minimum gap; one pause longer than 40% of the span is cut and labelled.
export function timeScale(steps: MachineStep[], width: number, min = 16) {
  const n = steps.length, gaps = steps.slice(1).map((s, k) => Math.max(0, Date.parse(s.at) - Date.parse(steps[k].at))), total = gaps.reduce((a, b) => a + b, 0);
  if (n < 2) return {at: [0.5], breaks: [] as boolean[], gaps};
  const breaks = gaps.map(g => n > 2 && total > 0 && g > total * .4);
  let v = gaps.map((g, k) => breaks[k] ? 0 : g);
  const rest = v.reduce((a, b) => a + b, 0);
  v = v.map((g, k) => breaks[k] ? Math.max(rest * .2, 1) : g);
  let sum = v.reduce((a, b) => a + b, 0);
  if (!sum) {v = v.map(() => 1); sum = n - 1;}
  const step = Math.min(min / Math.max(width, 1), .5 / (n - 1)), free = 1 - step * (n - 1), at = [0];
  v.forEach((g, k) => at.push(at[k] + step + free * g / sum));
  return {at, breaks, gaps};
}
