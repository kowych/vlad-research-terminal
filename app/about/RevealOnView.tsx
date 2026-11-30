'use client';
import {useEffect, useRef} from 'react';
// Releases the paused CSS animation of the closest [data-wait] block once 40% of it is on screen.
export default function RevealOnView() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const block = ref.current?.closest<HTMLElement>('[data-wait]');
    if (!block) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { block.removeAttribute('data-wait'); io.disconnect(); } }, {threshold: .4});
    io.observe(block);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} hidden/>;
}
