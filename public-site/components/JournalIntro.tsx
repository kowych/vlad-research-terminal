'use client';
import Link from 'next/link';
import {useLanguage} from '@/components/LanguageProvider';
import {journalInstrument} from '@/lib/journal/instruments';
import {recordedRLabel} from '@/lib/journal/results';
import type {Idea} from '@/lib/journal/model';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
import s from './journal-intro.module.css';

// Owner's choice (30 Nov 2026): the self-review shown above the board. Nothing renders if it is no longer public.
const FEATURED = {ideaId: '24f1ae72-66b7-49a3-bc0e-82a87caff64e', followUpId: 'b396836a-00cd-492d-945e-a3e44305dba6'};
const DAY = 86400000;

type Row = {idea: Idea; instrumentId: string; month: string};

function publicIdeas(journal: PublicSnapshot['journal']) {
  const rows = new Map<string, Row>();
  for (const [key, view] of Object.entries(journal.views)) {
    const [instrumentId, month] = key.split('|');
    if (!journalInstrument(instrumentId)) continue;
    for (const idea of view.ideas) {
      if (idea.isPublic === false || !Number.isFinite(Date.parse(idea.at))) continue;
      const old = rows.get(idea.id);
      if (!old || (idea.revision ?? 1) > (old.idea.revision ?? 1)) rows.set(idea.id, {idea, instrumentId, month: idea.originMonth ?? month});
    }
  }
  return [...rows.values()].sort((a, b) => Date.parse(a.idea.at) - Date.parse(b.idea.at));
}

// Same rule as the monthly result: closes tied to a public entry, each counted once.
function recorded(rows: Row[]) {
  let total = 0, known = 0, missing = 0;
  for (const {idea} of rows) {
    const entries = new Set(idea.entries.map(e => e.id));
    for (const f of idea.followUps) {
      if (f.change.kind !== 'close' || !f.entryId || !entries.has(f.entryId)) continue;
      if (typeof f.change.resultR === 'number' && Number.isFinite(f.change.resultR)) { total += f.change.resultR; known++; } else missing++;
    }
  }
  return {total, known, missing};
}

const lastParagraph = (text?: string) => text?.trim().split(/\n\s*\n/).at(-1)?.trim() ?? '';

export default function JournalIntro({data}: {data: Pick<PublicSnapshot, 'asOf' | 'journal'>}) {
  const {locale} = useLanguage(), ru = locale === 'ru';
  const rows = publicIdeas(data.journal);
  if (!rows.length) return null;
  const months = Object.keys(data.journal.overviews).length, withEntries = rows.filter(r => r.idea.entries.length).length, result = recorded(rows);
  const start = Date.parse(rows[0].idea.at) - DAY, end = Date.parse(data.asOf), span = end - start;
  const at = (t: number) => Math.min(100, Math.max(0, (t - start) / span * 100));
  const date = (t: string | number) => new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-GB', {day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw'}).format(new Date(t));
  const monthTicks: number[] = [];
  for (let d = new Date(start); d.getTime() <= end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    if (first > start) monthTicks.push(first);
  }

  // Ideas written on the same day stack upwards instead of overlapping.
  const stack = new Map<string, number>(), perDay = new Map<string, number>();
  for (const {idea} of rows) { const day = idea.at.slice(0, 10), n = perDay.get(day) ?? 0; stack.set(idea.id, n); perDay.set(day, n + 1); }
  const featured = rows.find(r => r.idea.id === FEATURED.ideaId), note = featured?.idea.followUps.find(f => f.id === FEATURED.followUpId);
  const quote = note && (note.sourceLanguage === locale || !note.translation ? lastParagraph(note.note) : lastParagraph(note.translation.fields.note));
  const featuredHref = featured && '/journal?' + new URLSearchParams({instrument: featured.instrumentId, month: featured.month, idea: featured.idea.id}) + '#idea-' + featured.idea.id;
  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };

  return <div className={s.intro}>
    <p className={s.lead}>{ru
      ? 'Каждая идея записывается до исхода — с графиком и моими рассуждениями на тот момент. Результат фиксируется в R, в единицах начального риска, включая убытки.'
      : 'Each idea is written before the outcome, with the chart and my reasoning at that moment. Results are recorded in R, multiples of the initial risk, including losses.'}</p>
    <p className={s.legend}>{ru
      ? 'Наблюдение — без позиции · Открытые — позиция открыта · Завершённые — итог записан · R — результат в единицах начального риска'
      : 'Observing — no position · Open — position open · Closed — outcome recorded · R — result in units of initial risk'}</p>

    <ul className={s.stats}>
      <li><strong>{rows.length}</strong><span>{ru ? plural(rows.length, 'идея', 'идеи', 'идей') + ' опубликовано' : 'ideas published'}</span></li>
      <li><strong>{months}</strong><span>{ru ? plural(months, 'месяц', 'месяца', 'месяцев') : months === 1 ? 'month' : 'months'}</span></li>
      <li><strong>{withEntries}</strong><span>{ru ? 'со входом в позицию' : 'with a position entered'}</span></li>
      {result.known > 0 && <li><strong>{recordedRLabel(Number(result.total.toFixed(4)))}</strong><span>{ru ? 'записанный итог, включая убытки' : 'recorded result, including losses'}{result.missing > 0 && (ru ? ` · без итога: ${result.missing}` : ` · ${result.missing} without a result`)}</span></li>}
    </ul>

    <figure className={s.timeline}>
      <figcaption className={s.caption}>{ru ? 'Идеи в момент записи' : 'Ideas at the time they were written'}</figcaption>
      <div className={s.track} aria-hidden="true">
        {monthTicks.map(t => <span key={t} className={s.tick} style={{left: at(t) + '%'}}><time>{date(t)}</time></span>)}
        {rows.map(({idea, instrumentId}) => <span key={idea.id} className={s.mark} style={{left: at(Date.parse(idea.at)) + '%', bottom: 8 + stack.get(idea.id)! * 12}} title={`${journalInstrument(instrumentId)!.label} ${idea.direction} · ${date(idea.at)}`}>{idea.direction === 'SHORT' ? '▼' : '▲'}</span>)}
        <span className={s.now} style={{left: '100%'}}><time>{date(end)}</time></span>
      </div>
      <p className={s.sr}>{rows.map(({idea, instrumentId}) => `${journalInstrument(instrumentId)!.label} ${idea.direction}, ${date(idea.at)}`).join('; ')}</p>
    </figure>

    {featured && quote && featuredHref && <aside className={s.featured} aria-labelledby="featured-review">
      <p id="featured-review" className={s.caption}>{ru ? 'Разбор' : 'Self-review'} · {journalInstrument(featured.instrumentId)!.label} · {date(note!.at)}</p>
      <blockquote lang={note!.sourceLanguage === locale || !note!.translation ? note!.sourceLanguage : locale}>{quote}</blockquote>
      <Link href={featuredHref}>{ru ? 'Читать идею целиком' : 'Read the full idea'} →</Link>
    </aside>}
  </div>;
}
