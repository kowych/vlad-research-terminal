// The deal line: every idea is a mark at the time it was written; month totals follow the board's close-date rule.
// Results (resultR fields below) are % of the account since 5 Dec 2026: read from each close's resultPct.
import {execution, ideaLevel, journalMonth, observation, shiftMonth, type Idea} from './model';
import {journalBoardGroup} from './presentation';
import {ideaRecordedResult, sumRecordedR} from './results';

export type DealOutcome = 'win' | 'loss' | 'flat' | 'closed' | 'open' | 'observing';
export type DealRow = {id: string; instrumentId: string; title: string; direction: 'LONG' | 'SHORT'; at: string; group: 'observing' | 'open' | 'closed'; entryCount: number; resultR: number | null; isPublic?: boolean};
export type DealMark = DealRow & {outcome: DealOutcome; day: string; month: string; stack: number};
export type MonthCloses = {resultR: number | null; known: number; missing: number};

const warsawDay = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit'});

// Colour shows the trade result: a fully closed trade with a known R is a win or a loss even while the idea is still
// being observed. Ideas without a trade, or with a missing R, stay neutral and are never shown as a win or a loss.
export function dealOutcome(row: Pick<DealRow, 'group' | 'entryCount' | 'resultR'>): DealOutcome {
  if (row.group === 'open') return 'open';
  if (row.entryCount && row.resultR !== null) return row.resultR > 0 ? 'win' : row.resultR < 0 ? 'loss' : 'flat';
  return row.group === 'closed' ? 'closed' : 'observing';
}

// Public adapter: the full idea is available, so group and R come from the same helpers as the board.
export function dealRowFromIdea(idea: Idea, instrumentId: string): DealRow {
  return {id: idea.id, instrumentId, title: idea.title, direction: idea.direction, at: idea.at, group: journalBoardGroup(idea), entryCount: idea.entries.length, resultR: ideaRecordedResult(idea), isPublic: idea.isPublic !== false};
}

// Sorted by the time of writing; ideas of the same Warsaw day stack upwards in that order.
export function dealMarks(rows: DealRow[]): DealMark[] {
  const perDay = new Map<string, number>();
  return rows.filter(r => Number.isFinite(Date.parse(r.at)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id))
    .map(row => {
      const day = warsawDay.format(new Date(row.at)), stack = perDay.get(day) ?? 0;
      perDay.set(day, stack + 1);
      return {...row, outcome: dealOutcome(row), day, month: journalMonth(row.at), stack};
    });
}

// Default view of the line: hides observations that ended without a trade and restacks the rest per day.
export const isWatchedNoTrade = (m: Pick<DealMark, 'outcome' | 'entryCount'>) => m.outcome === 'closed' && !m.entryCount;
export function tradeMarks(marks: DealMark[]): DealMark[] {
  const perDay = new Map<string, number>();
  return marks.filter(m => !isWatchedNoTrade(m)).map(m => { const stack = perDay.get(m.day) ?? 0; perDay.set(m.day, stack + 1); return {...m, stack}; });
}

// Same rule as the month board: closes tied to an active entry, counted once.
function dealCloses(ideas: Idea[]): {id: string; at: string; resultR: number | null}[] {
  const out: {id: string; at: string; resultR: number | null}[] = [], seen = new Set<string>();
  for (const idea of ideas) {
    const entries = new Set(idea.entries.map(e => e.id));
    for (const f of idea.followUps) {
      if (f.change.kind !== 'close' || !f.entryId || !entries.has(f.entryId) || seen.has(f.id)) continue;
      seen.add(f.id);
      out.push({id: f.id, at: f.at, resultR: typeof f.change.resultPct === 'number' && Number.isFinite(f.change.resultPct) ? f.change.resultPct : null});
    }
  }
  return out;
}

// Month total in the Warsaw month of the close.
export function monthCloses(ideas: Idea[], month: string): MonthCloses {
  const list = dealCloses(ideas).filter(c => journalMonth(c.at) === month), values = list.flatMap(c => c.resultR === null ? [] : [c.resultR]);
  return {resultR: values.length ? sumRecordedR(values) : null, known: values.length, missing: list.length - values.length};
}

// Running recorded R after each close with a result, in close order: the curve drawn behind the line.
export function dealCurve(ideas: Idea[]): {day: string; month: string; r: number}[] {
  const known = dealCloses(ideas).filter(c => c.resultR !== null).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id));
  return known.map((c, i) => ({day: warsawDay.format(new Date(c.at)), month: journalMonth(c.at), r: sumRecordedR(known.slice(0, i + 1).map(k => k.resultR!))}));
}

// Months shown on the line: from the first written idea to the current month, without gaps.
export function dealMonths(marks: DealMark[], current: string): string[] {
  const out: string[] = [];
  for (let month = marks[0]?.month ?? current; month <= current; month = shiftMonth(month, 1)) out.push(month);
  return out;
}

// The line always contains the month on screen, without gaps (the board can be opened on any month).
export function withMonth(months: string[], month: string): string[] {
  const out: string[] = [], from = months[0] && months[0] < month ? months[0] : month, to = months.at(-1) && months.at(-1)! > month ? months.at(-1)! : month;
  for (let m = from; m <= to; m = shiftMonth(m, 1)) out.push(m);
  return out;
}

// "Now": open positions first, then ideas still being watched, from any month. Each carries the time of its latest record.
export type NowItem = {id: string; instrumentId: string; month: string; title: string; sourceLanguage?: Idea['sourceLanguage']; revision?: number; translation?: Idea['translation'];
  direction: 'LONG' | 'SHORT'; group: 'open' | 'observing'; resultR: number | null; lastAt: string; position: {price: number; stop: number; targets: number[]} | null; cancelLevel: number | null};
export function journalNow(ideas: {idea: Idea; instrumentId: string}[]): NowItem[] {
  return ideas.flatMap(({idea, instrumentId}) => {
    const group = journalBoardGroup(idea);
    if (group === 'closed') return [];
    const open = idea.entries.find(e => execution(e, idea.followUps).remaining > 0), run = open ? execution(open, idea.followUps) : null;
    const lastAt = [idea.at, ...idea.entries.map(e => e.at), ...idea.followUps.map(f => f.at), observation(idea)?.at ?? idea.at].reduce((a, b) => Date.parse(b) > Date.parse(a) ? b : a);
    return [{id: idea.id, instrumentId, month: [...idea.months].sort().at(-1) ?? idea.originMonth, title: idea.title, sourceLanguage: idea.sourceLanguage, revision: idea.revision, translation: idea.translation,
      direction: idea.direction, group, resultR: ideaRecordedResult(idea), lastAt, position: open && run ? {price: open.price, stop: run.stop, targets: run.targets} : null, cancelLevel: ideaLevel(idea)}];
  }).sort((a, b) => (a.group === 'open' ? 0 : 1) - (b.group === 'open' ? 0 : 1) || Date.parse(b.lastAt) - Date.parse(a.lastAt));
}

// Everything the line and the totals need, from one list of ideas (public snapshot or owner database).
export function dealLineData(ideas: {idea: Idea; instrumentId: string}[], current: string) {
  const marks = dealMarks(ideas.map(({idea, instrumentId}) => dealRowFromIdea(idea, instrumentId))), months = dealMonths(marks, current);
  const closes = months.map(m => monthCloses(ideas.map(i => i.idea), m)), known = closes.flatMap(c => c.resultR === null ? [] : [c.resultR]);
  const total: MonthCloses = {resultR: known.length ? sumRecordedR(known) : null, known: closes.reduce((n, c) => n + c.known, 0), missing: closes.reduce((n, c) => n + c.missing, 0)};
  return {marks, months, open: marks.filter(m => m.outcome === 'open').length, total, curve: dealCurve(ideas.map(i => i.idea)), now: journalNow(ideas)};
}
export type DealLineData = ReturnType<typeof dealLineData>;
