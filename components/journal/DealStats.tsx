'use client';
import {recordedRLabel} from '@/lib/journal/results';
import type {MonthCloses} from '@/lib/journal/deal-line';
import s from './DealLine.module.css';

const plural = (n: number, one: string, few: string, many: string) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

// Totals under the line. The R total uses closes (same rule as the month board), so it equals the sum of the boards.
export default function DealStats({ideas, months, withEntries, total, locale}: {ideas: number; months: number; withEntries: number; total: MonthCloses; locale: 'en' | 'ru'}) {
  const ru = locale === 'ru';
  return <ul className={s.stats}>
    <li><strong>{ideas}</strong><span>{ru ? plural(ideas, 'идея', 'идеи', 'идей') : ideas === 1 ? 'idea' : 'ideas'}</span></li>
    <li><strong>{months}</strong><span>{ru ? plural(months, 'месяц', 'месяца', 'месяцев') : months === 1 ? 'month' : 'months'}</span></li>
    <li><strong>{withEntries}</strong><span>{ru ? 'со входом в позицию' : 'with a position entered'}</span></li>
    {total.known > 0 && total.resultR !== null && <li><strong>{recordedRLabel(total.resultR)}</strong><span>{ru ? 'записанный итог, включая убытки' : 'recorded result, including losses'}{total.missing > 0 && (ru ? ` · без итога: ${total.missing}` : ` · ${total.missing} without a result`)}</span></li>}
  </ul>;
}
