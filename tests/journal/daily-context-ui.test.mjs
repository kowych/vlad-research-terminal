import {test} from 'node:test';
import assert from 'node:assert/strict';
import {component, render} from '../research/daily-ui-render.mjs';
const {DailyPanel} = await import(component('components/journal/MonthlyJournal.tsx'));

const fresh = {state: 'available', source: 'daily-ai', runId: '1234abcd-0000-4000-8000-000000000000', sourceId: '1234abcd-0000-4000-8000-000000000000', signal: 'Down', disposition: 'watch', explanation: 'EN thesis', explanationRu: 'RU тезис', asOf: '2026-11-25T09:00:00.000Z', publishedAt: '2026-11-25T10:00:00.000Z', ageHours: 2, agreement: 'no', reason: null};

test('entry shows Daily age, run, agreement and the thesis in the interface language', () => {
  globalThis.dailyUiLocale = 'ru';
  let html = render(DailyPanel, {evidence: fresh});
  for (const text of ['Давность Daily на момент входа: 2 ч', '2 ч', 'прогон 1234abcd', 'Идея совпадает с Daily', 'Нет', 'Вниз', 'наблюдать', 'RU тезис']) assert(html.includes(text), text);
  globalThis.dailyUiLocale = 'en';
  html = render(DailyPanel, {evidence: fresh});
  for (const text of ['Daily age at entry: 2 h', 'EN thesis', 'Down']) assert(html.includes(text), text);
  assert(!html.includes('RU тезис'));
});

test('a stale Daily is labelled stale with its reason', () => {
  globalThis.dailyUiLocale = 'ru';
  const html = render(DailyPanel, {evidence: {...fresh, state: 'stale', ageHours: 50, agreement: 'yes', reason: 'The last Daily before this entry is older than 24 hours.'}});
  for (const text of ['Устарел', '50 ч', 'Да', 'Последний Daily до этого входа старше 24 часов.']) assert(html.includes(text), text);
});

test('an older saved context without the new fields renders as before', () => {
  globalThis.dailyUiLocale = 'en';
  const html = render(DailyPanel, {evidence: {state: 'available', signal: 'Long', explanation: 'Old', asOf: null, sourceId: 'x', reason: null, publishedAt: '2026-11-02T00:15:43.952Z'}});
  assert(html.includes('Old'));
  assert(!html.includes('Daily age at entry'));
  assert(!html.includes('Idea matches Daily'));
});
