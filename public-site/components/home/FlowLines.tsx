'use client';
import {useEffect, useRef} from 'react';
import styles from './landing.module.css';

const SPACING = 12, FRAME_MS = 33;

// Cedar smoke "flow lines": horizontal lines every 12 px, offset by a sum of slow sines; colour and opacity come from
// --flow / --flow-a0 / --flow-a1, so each theme sets its own. Reduced motion draws one still frame.
export default function FlowLines() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, ctx = el.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, t = 0, frame = 0, last = 0, visible = true, rgb = '', a0 = 0, a1 = 0;
    const readColors = () => { const css = getComputedStyle(el), v = (n: string) => css.getPropertyValue(n).trim(); rgb = v('--flow'); a0 = +v('--flow-a0'); a1 = +v('--flow-a1'); };
    const resize = () => { const r = el.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio); w = r.width; h = r.height; el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const draw = () => {
      ctx.clearRect(0, 0, w, h); ctx.lineWidth = 1;
      for (let i = 0, n = Math.ceil(h / SPACING) + 2; i < n; i++) {
        const base = i * SPACING, k = base / h, amp = 2 + 4 * k;
        ctx.strokeStyle = `rgba(${rgb}, ${(a0 + a1 * k).toFixed(3)})`; ctx.beginPath();
        for (let x = -4; x <= w + 4; x += 6) {
          const y = base + amp * (.6 * Math.sin(x * .0042 + i * .11 + t * .21) + .3 * Math.sin(x * .011 - i * .07 - t * .13) + .1 * Math.sin(x * .027 + i * .19 + t * .33));
          if (x < 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    };
    const loop = (now: number) => { if (now - last >= FRAME_MS) { last = now; t += .045; draw(); } if (visible) frame = requestAnimationFrame(loop); };
    readColors(); resize(); draw();
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; cancelAnimationFrame(frame); if (visible && !still) frame = requestAnimationFrame(loop); });
    const ro = new ResizeObserver(() => { resize(); draw(); });
    const mo = new MutationObserver(() => { readColors(); draw(); });
    io.observe(el); ro.observe(el); mo.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'class']});
    return () => { cancelAnimationFrame(frame); io.disconnect(); ro.disconnect(); mo.disconnect(); };
  }, []);
  return <canvas ref={ref} className={styles.flow} aria-hidden="true"/>;
}
