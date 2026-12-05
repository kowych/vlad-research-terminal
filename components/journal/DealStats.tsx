'use client';
import {percentLabel} from '@/lib/journal/percent';
import type {MonthCloses} from '@/lib/journal/deal-line';
import s from './DealLine.module.css';

// Three totals above the line. The result total (% of the account) uses closes (same rule as the month board), so it equals the sum of the boards.
export default function DealStats({ideas, open, total, locale, openHref}: {ideas: number; open: number; total: MonthCloses; locale: 'en' | 'ru'; openHref?: string}) {
  const ru = locale === 'ru', r = total.known > 0 ? total.resultR : null;
  return <><dl className={s.stats}>
    <div><dt>{ru ? 'Идеи' : 'Ideas'}</dt><dd>{ideas}</dd></div>
    <div><dt>{ru ? 'Открытые позиции' : 'Open positions'}</dt><dd>{openHref && open > 0 ? <a className={s.statLink} href={openHref}>{open}</a> : open}</dd></div>
    <div><dt>{ru ? 'Результат' : 'Result'}{total.missing > 0 && <small>{ru ? ` · без итога: ${total.missing}` : ` · ${total.missing} without result`}</small>}</dt>
      <dd data-sign={r === null ? undefined : r > 0 ? 'up' : r < 0 ? 'down' : undefined}>{r === null ? '—' : percentLabel(r)}</dd></div>
  </dl>
  <p className={s.statsNote}>{ru ? 'Результат — в процентах от размера счёта.' : 'Result is shown as a percentage of the account size.'}</p></>;
}
