'use client';
import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';
import Link from 'next/link';
import {percentLabel} from '@/lib/journal/percent';
import {isWatchedNoTrade, tradeMarks, type DealLineData, type DealMark, type DealOutcome} from '@/lib/journal/deal-line';
import s from './DealLine.module.css';

const OUTCOME: Record<DealOutcome, {en: string; ru: string}> = {
  win: {en: 'Win', ru: 'Прибыль'}, loss: {en: 'Loss', ru: 'Убыток'}, flat: {en: 'Breakeven', ru: 'Безубыток'},
  closed: {en: 'Closed · result unknown', ru: 'Закрыта · результат неизвестен'}, open: {en: 'Open', ru: 'Открыта'}, observing: {en: 'Observing', ru: 'Наблюдение'},
};
// A closed idea without entries is an observation that ended, not a trade with a missing result.
const NO_TRADE = {en: 'Watched · no trade', ru: 'Наблюдали · без сделки'};
const daysIn = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
const warsawToday = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());

// One shared line for the owner and public journals: marks at the time of writing over the running result curve (% of the account);
// the selected month drives the board below.
export default function DealLine({marks: allMarks, months, month, curve, locale, href, onSelect, labels}: {
  marks: DealMark[]; months: string[]; month: string; curve: DealLineData['curve']; locale: 'en' | 'ru';
  href: (mark: DealMark) => string; onSelect: (month: string) => void; labels: {instrument: (id: string) => string; month: (m: string) => string};
}) {
  const ru = locale === 'ru', viewport = useRef<HTMLDivElement>(null), index = months.indexOf(month);
  // Finished observations without a trade are hidden by default; the month counts and totals still include them.
  const [showAll, setShowAll] = useState(false), hidden = allMarks.filter(isWatchedNoTrade).length;
  const marks = showAll ? allMarks : tradeMarks(allMarks);
  const fmt = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-GB', {day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw'});
  const describe = (m: DealMark) => `${labels.instrument(m.instrumentId)} ${m.direction} · ${fmt.format(new Date(m.at))} · ${(isWatchedNoTrade(m) ? NO_TRADE : OUTCOME[m.outcome])[locale]}${m.resultR !== null && m.outcome !== 'open' ? ' ' + percentLabel(m.resultR) : ''}${m.isPublic === false ? (ru ? ' · приватная' : ' · private') : ''}`;

  // Keep the selected month in view; reduced motion jumps instead of gliding.
  useEffect(() => {
    // Scroll only the line itself, never the page.
    const box = viewport.current, el = box?.querySelector<HTMLElement>(`[data-month="${month}"]`);
    if (box && el && (el.offsetLeft < box.scrollLeft || el.offsetLeft + el.offsetWidth > box.scrollLeft + box.clientWidth))
      box.scrollTo({left: el.offsetLeft + el.offsetWidth - box.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }, [month]);

  const select = (m: string) => { if (m !== month) onSelect(m); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = months[index + (e.key === 'ArrowLeft' ? -1 : 1)];
    if (next) select(next);
  };
  // Plot height follows the tallest same-day stack, with a floor so the curve has room to breathe.
  const plotHeight = Math.max(176, 52 + (Math.max(0, ...marks.map(x => x.stack)) + 1) * 22);

  // Curve geometry in viewBox units: 100 per month across, 100 down. Steps at each close, flat until today.
  const W = months.length * 100, xOf = (day: string) => (months.indexOf(day.slice(0, 7)) + (+day.slice(8) - 0.5) / daysIn(day.slice(0, 7))) * 100;
  const values = [0, ...curve.map(p => p.r)], lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo || 1) * 0.18;
  const yOf = (r: number) => (hi + pad - r) / (hi - lo + 2 * pad) * 100, zero = yOf(0);
  const today = warsawToday(), endX = months.includes(today.slice(0, 7)) ? xOf(today) : W;
  const last = curve.at(-1)?.r ?? 0, lastX = Math.max(endX, curve.length ? xOf(curve.at(-1)!.day) : 0);
  const d = `M0 ${zero}` + curve.map(p => `H${xOf(p.day)}V${yOf(p.r)}`).join('') + `H${lastX}`;

  return <section className={s.line} aria-label={ru ? 'Линия сделок' : 'Deal line'}>
    <div ref={viewport} className={s.viewport} style={{'--n': months.length} as CSSProperties} tabIndex={0} onKeyDown={onKey}
      aria-label={ru ? 'Месяцы: стрелки ← → выбирают месяц' : 'Months: arrow keys ← → select a month'}>
      <div className={s.curve} style={{height: plotHeight - 26}} aria-hidden="true">
        <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none">
          <defs>
            <clipPath id="deal-curve-up"><rect x="0" y="0" width={W} height={zero}/></clipPath>
            <clipPath id="deal-curve-down"><rect x="0" y={zero} width={W} height={100 - zero}/></clipPath>
          </defs>
          <path className={s.areaUp} d={`${d}V${zero}Z`} clipPath="url(#deal-curve-up)"/>
          <path className={s.areaDown} d={`${d}V${zero}Z`} clipPath="url(#deal-curve-down)"/>
          <path className={s.zero} d={`M0 ${zero}H${W}`} vectorEffect="non-scaling-stroke"/>
          <path className={s.stroke} d={d} vectorEffect="non-scaling-stroke"/>
        </svg>
        <span className={s.zeroLabel} style={{top: zero + '%'}}>0%</span>
        {/* The total sits at the last close, so it stays on screen with the month that produced it; near the end it flips left. */}
        {curve.length > 0 && (() => { const x = xOf(curve.at(-1)!.day); return <span className={s.endLabel} data-sign={last > 0 ? 'up' : last < 0 ? 'down' : undefined} data-flip={x > W - 25 || undefined} style={{left: x / W * 100 + '%', top: yOf(last) + '%'}}>{percentLabel(last)}</span>; })()}
      </div>
      {months.map(m => {
        const days = daysIn(m), inMonth = marks.filter(x => x.month === m), monthTotal = allMarks.filter(x => x.month === m).length;
        return <div key={m} data-month={m} className={s.month} data-active={m === month || undefined}>
          <div className={s.plot} style={{height: plotHeight}}>
            {[1, 8, 15, 22, 29].filter(day => day <= days).map(day => <span key={day} className={s.tick} style={{left: (day - 0.5) / days * 100 + '%'}}>{day}</span>)}
            {inMonth.map(x => <Link key={x.id} href={href(x)} className={s.mark} data-outcome={x.outcome} data-private={x.isPublic === false || undefined}
              style={{left: (+x.day.slice(8) - 0.5) / days * 100 + '%', bottom: 26 + x.stack * 22} as CSSProperties} aria-label={describe(x)}>
              <svg viewBox="0 0 12 12" aria-hidden="true"><path d={x.direction === 'SHORT' ? 'M1.5 2.5h9L6 10.5z' : 'M6 1.5l4.5 8h-9z'}/><path className={s.strike} d="M1 6h10"/></svg>
              <span className={s.tip} aria-hidden="true">{describe(x)}</span>
            </Link>)}
          </div>
          <button type="button" className={s.label} onClick={() => select(m)} aria-pressed={m === month}>{labels.month(m)} <span>{monthTotal}</span></button>
        </div>;
      })}
    </div>
    {hidden > 0 && <button type="button" className={s.showAll} onClick={() => setShowAll(v => !v)} aria-pressed={showAll}>
      {ru ? 'Показать все идеи' : 'Show all ideas'} <span>{ru ? `+${hidden} без сделки` : `+${hidden} without a trade`}</span>
    </button>}
    <ol className={s.sr}>{marks.map(x => <li key={x.id}><Link href={href(x)}>{describe(x)}</Link></li>)}</ol>
  </section>;
}
