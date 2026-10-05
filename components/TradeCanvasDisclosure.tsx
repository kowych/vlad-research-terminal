"use client";

import { useState } from "react";
import TradeCanvas from "@/components/TradeCanvas";

type TradeCanvasDisclosureProps = { src: string; width: number; height: number; label: string };

export default function TradeCanvasDisclosure({ src, width, height, label }: TradeCanvasDisclosureProps) {
  const [isOpen, setIsOpen] = useState(false);
  const canvasId = "trade-canvas";

  return <section className="trade-canvas-entry">
    <p className="article-label">PRICE-ACTION THOUGHTS</p>
    <p className="article-copy">A living visual journal for market structure, context and follow-up thoughts as the trade develops.</p>
    <button className="trade-canvas-toggle" type="button" onClick={() => setIsOpen((open) => !open)} aria-expanded={isOpen} aria-controls={canvasId}>{isOpen ? "CLOSE TRADE CANVAS ×" : "OPEN TRADE CANVAS →"}</button>
    {isOpen && <div id={canvasId}><TradeCanvas src={src} width={width} height={height} label={label} onClose={() => setIsOpen(false)} /></div>}
  </section>;
}
