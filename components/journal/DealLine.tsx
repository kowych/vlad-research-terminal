'use client';
import {useEffect, useRef, type CSSProperties, type KeyboardEvent} from 'react';
import Link from 'next/link';
import {recordedRLabel} from '@/lib/journal/results';
import type {DealMark, DealOutcome} from '@/lib/journal/deal-line';
import s from './DealLine.module.css';

const OUTCOME: Record<DealOutcome, {en: string; ru: string}> = {
  win: {en: 'Win', ru: 'Прибыль'}, loss: {en: 'Loss', ru: 'Убыток'}, flat: {en: 'Breakeven', ru: 'Безубыток'},
  closed: {en: 'Closed, no result', ru: 'Закрыта без итога'}, open: {en: 'Open', ru: 'Открыта'}, observing: {en: 'Observing', ru: 'Наблюдение'},
};
const daysIn = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();

// One shared line for the owner and public journals: marks at the time of writing, the selected month drives the board above.
export default function DealLine({marks, months, month, locale, href, onSelect, labels, boardId}: {
  marks: DealMark[]; months: string[]; month: string; locale: 'en' | 'ru'; boardId: string;
  href: (mark: DealMark) => string; onSelect: (month: string) => void; labels: {instrument: (id: string) => string; month: (m: string) => string};
}) {
  const ru = locale === 'ru', viewport = useRef<HTMLDivElement>(null), index = months.indexOf(month);
  const fmt = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-GB', {day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw'});
  const describe = (m: DealMark) => `${labels.instrument(m.instrumentId)} ${m.direction} · ${fmt.format(new Date(m.at))} · ${OUTCOME[m.outcome][locale]}${m.resultR !== null && m.outcome !== 'open' ? ' ' + recordedRLabel(m.resultR) : ''}${m.isPublic === false ? (ru ? ' · приватная' : ' · private') : ''}`;

  // Keep the selected month in view; reduced motion jumps instead of gliding.
  useEffect(() => {
    const el = viewport.current?.querySelector<HTMLElement>(`[data-month="${month}"]`);
    el?.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }, [month]);

  // The board sits above the line: after choosing a month, bring the board into view.
  const select = (m: string) => {
    if (m === month) return;
    onSelect(m);
    document.getElementById(boardId)?.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  };
  const step = (d: number) => { const next = months[index + d]; if (next) select(next); };
  // Plot height follows the tallest same-day stack, so a quiet month does not leave a tall empty band.
  const plotHeight = 44 + (Math.max(0, ...marks.map(x => x.stack)) + 1) * 18;
  const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } };

  return <section className={s.line} aria-label={ru ? 'Линия сделок' : 'Deal line'}>
    <div className={s.controls}>
      <button type="button" onClick={() => step(-1)} disabled={index <= 0} aria-label={ru ? 'Предыдущий месяц' : 'Previous month'}>←</button>
      <span className={s.current}>{labels.month(month)}</span>
      <button type="button" onClick={() => step(1)} disabled={index < 0 || index >= months.length - 1} aria-label={ru ? 'Следующий месяц' : 'Next month'}>→</button>
    </div>
    <div ref={viewport} className={s.viewport} tabIndex={0} onKeyDown={onKey} aria-label={ru ? 'Месяцы: стрелки ← → выбирают месяц' : 'Months: arrow keys ← → select a month'}>
      {months.map(m => {
        const days = daysIn(m), inMonth = marks.filter(x => x.month === m);
        return <div key={m} data-month={m} className={s.month} data-active={m === month || undefined}>
          <div className={s.plot} style={{height: plotHeight}}>
            {[1, 8, 15, 22, 29].filter(d => d <= days).map(d => <span key={d} className={s.tick} style={{left: (d - 0.5) / days * 100 + '%'}}>{d}</span>)}
            {inMonth.map(x => <Link key={x.id} href={href(x)} className={s.mark} data-outcome={x.outcome} data-private={x.isPublic === false || undefined}
              style={{left: (+x.day.slice(8) - 0.5) / days * 100 + '%', bottom: 22 + x.stack * 18} as CSSProperties} aria-label={describe(x)}>
              <svg viewBox="0 0 12 12" aria-hidden="true"><path d={x.direction === 'SHORT' ? 'M1.5 2.5h9L6 10.5z' : 'M6 1.5l4.5 8h-9z'}/><path className={s.strike} d="M1 6h10"/></svg>
              <span className={s.tip} aria-hidden="true">{describe(x)}</span>
            </Link>)}
          </div>
          <button type="button" className={s.label} onClick={() => select(m)} aria-pressed={m === month}>{labels.month(m)} <span>{inMonth.length}</span></button>
        </div>;
      })}
    </div>
    <ul className={s.key} aria-label={ru ? 'Обозначения' : 'Key'}>
      {(['win', 'loss', 'closed', 'open', 'observing'] as DealOutcome[]).map(o => <li key={o}><span className={s.mark} data-outcome={o}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5l4.5 8h-9z"/><path className={s.strike} d="M1 6h10"/></svg></span>{OUTCOME[o][locale]}</li>)}
      <li>▲ LONG · ▼ SHORT</li>
    </ul>
    <ol className={s.sr}>{marks.map(x => <li key={x.id}><Link href={href(x)}>{describe(x)}</Link></li>)}</ol>
  </section>;
}

