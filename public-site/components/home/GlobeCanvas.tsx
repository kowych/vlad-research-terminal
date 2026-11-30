'use client';
import {useEffect, useRef} from 'react';
import {useLanguage} from '@/components/LanguageProvider';
import styles from './landing.module.css';
import {CENTER_LON, projector} from './globe-math';

type Bank = {code: string; name: string; at: [number, number]; date: string; value: number};
const TURN = 120000, SWEEP = 5000, FRAME_MS = 32;
// Label offsets keep the European cluster readable; [dx, dy], negative dx means right-aligned to the left of the dot.
const OFFSET: Record<string, [number, number]> = {GB: [-8, -6], EA: [-8, 14], CH: [8, 12], PL: [8, -2], CA: [8, -4], US: [8, 10]};

// Orthographic dots: only the visible hemisphere is drawn; a bank lights up once the date counter passes its last observation.
export default function GlobeCanvas({dots, banks, start, asOf}: {dots: number[]; banks: Bank[]; start: number; asOf: number}) {
  const {locale} = useLanguage(), canvas = useRef<HTMLCanvasElement>(null), label = useRef<HTMLTimeElement>(null);
  const format = (t: number) => new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw'}).format(new Date(t));
  // The loop reads the formatter through a ref, so switching language does not restart the animation.
  const formatRef = useRef(format);
  useEffect(() => { formatRef.current = format; });
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.hardwareConcurrency ?? 4) <= 2;
    let size = 0, frame = 0, visible = true, last = 0, started = false, began = performance.now();
    let colors = {fg: '', muted: '', line: '', bg: '', mono: ''};
    const readColors = () => { const css = getComputedStyle(el), v = (n: string) => css.getPropertyValue(n).trim(); colors = {fg: v('--foreground'), muted: v('--muted'), line: v('--line'), bg: v('--background'), mono: v('--font-geist-mono') || 'monospace'}; };
    const resize = () => { const w = el.getBoundingClientRect().width, dpr = Math.min(2, devicePixelRatio); size = w; el.width = el.height = Math.round(w * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const draw = (now: number) => {
      const {fg, muted, line, bg, mono} = colors, elapsed = still ? Infinity : started ? now - began : 0;
      const {r, c, project} = projector(size, CENTER_LON - (still ? 0 : elapsed / TURN * 360));
      const p = Math.min(1, elapsed / SWEEP), known = start + (1 - (1 - p) ** 3) * (asOf - start);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = bg; ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = fg;
      for (let i = 0; i < dots.length; i += 2) {
        const q = project(dots[i], dots[i + 1]);
        if (q.front > 0) { ctx.globalAlpha = .12 + .38 * q.front; ctx.fillRect(q.x - 1, q.y - 1, 2, 2); }
      }
      ctx.globalAlpha = 1; ctx.font = `11px ${mono}`;
      for (const b of banks) {
        const q = project(b.at[0], b.at[1]), lit = Date.parse(b.date + 'T00:00:00Z') <= known;
        if (q.front <= 0) continue;
        ctx.fillStyle = lit ? fg : muted; ctx.beginPath(); ctx.arc(q.x, q.y, lit ? 3.5 : 2, 0, Math.PI * 2); ctx.fill();
        if (lit) { const [dx, dy] = OFFSET[b.code] ?? [8, 4]; ctx.globalAlpha = Math.min(1, q.front * 3); ctx.textAlign = dx < 0 ? 'right' : 'left'; ctx.fillText(`${b.code} ${b.value.toFixed(2)}%`, q.x + dx, q.y + dy); ctx.globalAlpha = 1; }
      }
      if (label.current) label.current.textContent = formatRef.current(known);
      el.dataset.ready = '';
    };
    // About 30 frames per second is enough for a 2-minute turn and halves the work on slow phones.
    const loop = (now: number) => { if (now - last >= FRAME_MS) { last = now; draw(now); } if (visible) frame = requestAnimationFrame(loop); };
    readColors(); resize(); draw(began);
    // The date sweep starts when the globe is first seen (on phones it sits below the fold).
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; cancelAnimationFrame(frame); if (!started && e.intersectionRatio >= .4) { started = true; began = performance.now(); } if (visible && !still) frame = requestAnimationFrame(loop); }, {threshold: [0, .4]});
    const ro = new ResizeObserver(() => { resize(); draw(performance.now()); });
    const mo = new MutationObserver(() => { readColors(); draw(performance.now()); });
    io.observe(el); ro.observe(el); mo.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'class']});
    return () => { cancelAnimationFrame(frame); io.disconnect(); ro.disconnect(); mo.disconnect(); };
  }, [dots, banks, start, asOf]);
  return <figure className={styles.globe}>
    <figcaption className={styles.globeHead}>
      <span className={styles.asof}><small>{locale === 'ru' ? 'На дату' : 'As of'}</small><time ref={label} dateTime={new Date(asOf).toISOString()}>{format(asOf)}</time></span>
      <span>{locale === 'ru' ? 'Ставки 9 центробанков · BIS / ECB' : 'Policy rates · 9 central banks · BIS / ECB'}</span>
    </figcaption>
    <canvas ref={canvas} className={styles.globeCanvas} aria-hidden="true"/>
    <ul className={styles.sr}>{banks.map(b => <li key={b.code}>{b.name}: {b.value.toFixed(2)}% ({b.date})</li>)}</ul>
  </figure>;
}
