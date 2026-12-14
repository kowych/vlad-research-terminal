import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const load = f => import(moduleUrl(new URL('../../' + f, import.meta.url)));
const {dealOutcome, dealRowFromIdea, dealMarks, monthCloses, dealMonths, dealCurve, dealLineData, withMonth} = await load('lib/journal/deal-line.ts');
const {publicJournalPage} = await load('lib/public-site/journal-overview.ts');

const done = at => ({state: 'completed', at, reason: 'finished', completionId: 'c-' + at});
const entry = (id, at) => ({id, ideaId: 'x', at, recordedAt: at, pattern: {kind: 'standard', code: 'Flag'}, price: 1, initialStop: 0.9, initialTargets: [1.2], daily: {state: 'unavailable'}, images: []});
const close = (id, entryId, at, percent, resultR) => ({id, ideaId: 'x', entryId, at, note: '', images: [], change: {kind: 'close', percent, ...(resultR === undefined ? {} : {resultR, resultPct: resultR})}}); // results are read as % (resultPct); 1R = 1% here
function idea(id, at, {entries = [], followUps = [], observation, direction = 'LONG', months = [at.slice(0, 7)]} = {}) {
  return {id, at, title: id, direction, thought: '', originMonth: months[0], months, entries, followUps, images: [], isPublic: true, ...(observation ? {observation} : {})};
}

// Fixture: a win written in October and closed in November, a loss, a trade without R, an open trade,
// a watched idea, a no-trade close and two ideas on the same day.
const ideas = [
  idea('win-oct', '2026-10-30T08:00:00Z', {entries: [entry('e1', '2026-10-30T09:00:00Z')], followUps: [close('c1', 'e1', '2026-10-31T10:00:00Z', 50, 1), close('c2', 'e1', '2026-11-03T10:00:00Z', 50, 0.5)], observation: done('2026-11-03T11:00:00Z'), months: ['2026-10', '2026-11']}),
  idea('loss', '2026-11-09T07:00:00Z', {direction: 'SHORT', entries: [entry('e2', '2026-11-09T08:00:00Z')], followUps: [close('c3', 'e2', '2026-11-10T13:00:00Z', 100, -0.25)], observation: done('2026-11-13T10:00:00Z')}),
  idea('no-r', '2026-11-09T09:00:00Z', {entries: [entry('e3', '2026-11-09T10:00:00Z')], followUps: [close('c4', 'e3', '2026-11-11T10:00:00Z', 100)], observation: done('2026-11-12T10:00:00Z')}),
  idea('open', '2026-11-20T07:00:00Z', {entries: [entry('e4', '2026-11-20T08:00:00Z')], followUps: [close('c5', 'e4', '2026-11-21T08:00:00Z', 50, 0.3)]}),
  idea('watching', '2026-11-22T07:00:00Z'),
  idea('no-trade', '2026-11-09T22:30:00Z', {observation: done('2026-11-10T09:00:00Z')}),
];
const rows = ideas.map(i => dealRowFromIdea(i, 'eur-usd'));

test('outcome: win and loss need a trade with a known R; everything else stays neutral', () => {
  assert.deepEqual(Object.fromEntries(rows.map(r => [r.id, dealOutcome(r)])), {'win-oct': 'win', loss: 'loss', 'no-r': 'closed', open: 'open', watching: 'observing', 'no-trade': 'closed'});
  assert.equal(dealOutcome({group: 'closed', entryCount: 1, resultR: 0}), 'flat');
  assert.equal(dealOutcome({group: 'observing', entryCount: 1, resultR: -0.5}), 'loss', 'a closed trade keeps its colour while the idea is still observed');
  assert.equal(dealOutcome({group: 'observing', entryCount: 1, resultR: null}), 'observing');
  assert.equal(rows.find(r => r.id === 'win-oct').resultR, 1.5);
});

test('marks sit at the time of writing; same Warsaw day stacks in writing order', () => {
  const marks = dealMarks([...rows].reverse());
  assert.deepEqual(marks.map(m => m.id), ['win-oct', 'loss', 'no-r', 'no-trade', 'open', 'watching']);
  const nov9 = marks.filter(m => m.day === '2026-11-09');
  assert.deepEqual(nov9.map(m => [m.id, m.stack]), [['loss', 0], ['no-r', 1], ['no-trade', 2]], '22:30Z on 9 Nov is still 9 Nov in Warsaw (23:30)');
  assert.equal(marks[0].month, '2026-10');
});

test('month totals equal the board "Recorded P/L" for every month (close-date rule)', () => {
  const journal = {views: {'eur-usd|2026-10': {ideas: ideas.filter(i => i.months.includes('2026-10'))}, 'eur-usd|2026-11': {ideas: ideas.filter(i => i.months.includes('2026-11'))}}, overviews: {}};
  for (const month of ['2026-10', '2026-11']) {
    const board = publicJournalPage({asOf: '2026-11-30T00:00:00Z', journal}, month).monthResult;
    assert.deepEqual(monthCloses(ideas, month), board, month);
  }
  assert.deepEqual(monthCloses(ideas, '2026-10'), {resultR: 1, known: 1, missing: 0});
  assert.deepEqual(monthCloses(ideas, '2026-11'), {resultR: 0.55, known: 3, missing: 1}, 'partial close of an open trade counts; a close without R is missing');
});

test('an idea R can differ from the month of its mark: that is why totals use closes, not marks', () => {
  const october = dealMarks(rows).filter(m => m.month === '2026-10').reduce((n, m) => n + (m.resultR ?? 0), 0);
  assert.equal(october, 1.5);
  assert.equal(monthCloses(ideas, '2026-10').resultR, 1);
});

test('months run from the first idea to the current month without gaps', () => {
  assert.deepEqual(dealMonths(dealMarks(rows), '2027-01'), ['2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual(dealMonths([], '2026-11'), ['2026-11']);
});

test('the curve steps at each close with a result and ends at the line total', () => {
  assert.deepEqual(dealCurve(ideas), [
    {day: '2026-10-31', month: '2026-10', r: 1}, {day: '2026-11-03', month: '2026-11', r: 1.5},
    {day: '2026-11-10', month: '2026-11', r: 1.25}, {day: '2026-11-21', month: '2026-11', r: 1.55}]);
  const data = dealLineData(ideas.map(idea => ({idea, instrumentId: 'eur-usd'})), '2026-11');
  assert.equal(data.curve.at(-1).r, data.total.resultR);
  assert.equal(data.open, 1, 'only ideas with a position still open');
});

test('the line always covers the month on screen without gaps', () => {
  assert.deepEqual(withMonth(['2026-10', '2026-11'], '2026-08'), ['2026-08', '2026-09', '2026-10', '2026-11']);
  assert.deepEqual(withMonth(['2026-10', '2026-11'], '2026-11'), ['2026-10', '2026-11']);
  assert.deepEqual(withMonth([], '2026-12'), ['2026-12']);
});

test('default line hides finished no-trade observations, restacks the day, keeps the rest', async () => {
  const {tradeMarks, isWatchedNoTrade} = await load('lib/journal/deal-line.ts');
  const all = dealMarks(rows), shown = tradeMarks(all);
  assert.deepEqual(all.filter(isWatchedNoTrade).map(m => m.id), ['no-trade']);
  assert.deepEqual(shown.map(m => m.id).sort(), ['loss', 'no-r', 'open', 'watching', 'win-oct']);
  assert.ok(shown.some(m => m.id === 'no-r'), 'a closed trade without R is still a trade');
  for (const day of new Set(shown.map(m => m.day))) assert.deepEqual(shown.filter(m => m.day === day).map(m => m.stack), shown.filter(m => m.day === day).map((_, i) => i));
  assert.equal(all.length, rows.length, 'totals keep every idea');
});
