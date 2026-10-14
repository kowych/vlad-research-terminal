"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";


import { TransformComponent, TransformWrapper, useControls, useTransformComponent } from "react-zoom-pan-pinch";

type TradeCanvasProps = { src: string; width: number; height: number; label: string; onClose?: () => void };

function CanvasToolbar({ onClose }: { onClose?: () => void }) {
 const {t}=useLanguage();
  const { fitToView, zoomIn, zoomOut } = useControls();
  const scale = useTransformComponent((context) => context.state.scale);

  return <div className="trade-canvas-toolbar">
    <p><I18nText>{"SCROLL OR PINCH TO ZOOM · DRAG TO PAN · ARROWS / + − / 0 · "}</I18nText><I18nText>{Math.round(scale * 100)}</I18nText><I18nText>{"%"}</I18nText></p>
    <div>
      <button type="button" onClick={() => zoomOut(0.08)} aria-label={t("Zoom out")}><I18nText>{"−"}</I18nText></button>
      <button type="button" onClick={() => fitToView({ animationTime: 160 })}><I18nText>{"FIT"}</I18nText></button>
      <button type="button" onClick={() => zoomIn(0.08)} aria-label={t("Zoom in")}><I18nText>{"+"}</I18nText></button>
      {onClose && <button className="trade-canvas-close" type="button" onClick={onClose}><I18nText>{"CLOSE CANVAS ×"}</I18nText></button>}
    </div>
  </div>;
}

function CanvasViewport({ src, width, height, label }: Omit<TradeCanvasProps, "onClose">) {
 const {t}=useLanguage();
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
    <object className="trade-canvas-object" data={src} type="image/svg+xml" aria-label={t(label)} tabIndex={-1} />
  </TransformComponent>;
}

export default function TradeCanvas({ src, width, height, label, onClose }: TradeCanvasProps) {
 const {t}=useLanguage();
  return <section className="trade-canvas" aria-label={t(label)}>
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
