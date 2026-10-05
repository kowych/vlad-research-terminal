"use client";

import { TransformComponent, TransformWrapper, useControls, useTransformComponent } from "react-zoom-pan-pinch";

type TradeCanvasProps = { src: string; width: number; height: number; label: string; onClose?: () => void };

function CanvasToolbar({ onClose }: { onClose?: () => void }) {
  const { fitToView, zoomIn, zoomOut } = useControls();
  const scale = useTransformComponent((context) => context.state.scale);

  return <div className="trade-canvas-toolbar">
    <p>SCROLL OR PINCH TO ZOOM · DRAG TO PAN · ARROWS / + − / 0 · {Math.round(scale * 100)}%</p>
    <div>
      <button type="button" onClick={() => zoomOut(0.08)} aria-label="Zoom out">−</button>
      <button type="button" onClick={() => fitToView({ animationTime: 160 })}>FIT</button>
      <button type="button" onClick={() => zoomIn(0.08)} aria-label="Zoom in">+</button>
      {onClose && <button className="trade-canvas-close" type="button" onClick={onClose}>CLOSE CANVAS ×</button>}
    </div>
  </div>;
}

function CanvasViewport({ src, width, height, label }: Omit<TradeCanvasProps, "onClose">) {
  const { fitToView } = useControls();

  return <TransformComponent
    wrapperClass="trade-canvas-viewport"
    contentClass="trade-canvas-stage"
    wrapperStyle={{ width: "100%", height: "min(44rem, 72vh)" }}
    contentStyle={{ width, height }}
    wrapperProps={{
      role: "region",
      "aria-label": `${label}. Scroll or pinch to zoom; drag to pan; use arrow keys to pan, plus or minus to zoom, and zero to fit the full canvas.`,
      onKeyDownCapture: (event) => {
        if (event.key !== "0" || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        void fitToView({ animationTime: 160 });
      },
    }}
  >
    <object className="trade-canvas-object" data={src} type="image/svg+xml" aria-label={label} tabIndex={-1} />
  </TransformComponent>;
}

export default function TradeCanvas({ src, width, height, label, onClose }: TradeCanvasProps) {
  return <section className="trade-canvas" aria-label={label}>
    <TransformWrapper
      minScale={0.04}
      maxScale={1.2}
      centerOnInit
      centerZoomedOut
      fitOnInit="contain"
      smooth={false}
      wheel={{ step: 0.02, touchPadDisabled: false }}
      panning={{ velocityDisabled: true, allowLeftClickPan: true }}
      pinch={{ disabled: false, allowPanning: true }}
      trackPadPanning={{ disabled: true }}
      keyboard={{ disabled: false, panStep: 120, zoomStep: 0.08 }}
      doubleClick={{ disabled: false, mode: "zoomIn", step: 0.16 }}
    >
      <CanvasToolbar onClose={onClose} />
      <CanvasViewport src={src} width={width} height={height} label={label} />
    </TransformWrapper>
  </section>;
}
