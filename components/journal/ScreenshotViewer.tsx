'use client';
import {useRef,useState} from 'react';
import {TransformWrapper,TransformComponent,type ReactZoomPanPinchRef} from 'react-zoom-pan-pinch';
import type {DemoImage} from '@/lib/journal/model';
import Screenshot from './Screenshot';
import useJournalText from './useJournalText';
import s from './MonthlyJournal.module.css';
export default function ScreenshotViewer({images,initial,onClose}:{images:DemoImage[];initial:number;onClose:()=>void}){
 const t=useJournalText(),[index,setIndex]=useState(initial),zoom=useRef<ReactZoomPanPinchRef>(null),root=useRef<HTMLDivElement>(null);
 function move(step:number){setIndex(i=>(i+step+images.length)%images.length);}
 const duration=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?0:120;
 return <div ref={root} className={s.viewer} onKeyDown={e=>{if(e.target instanceof HTMLButtonElement&&e.key==='Enter')return;if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}if(e.key==='ArrowRight'){e.preventDefault();move(1);}}}>
  <header className={s.viewerControls}><strong>{t('Screenshot')} {index+1} / {images.length}</strong><button autoFocus type="button" onClick={()=>zoom.current?.zoomOut(.3,duration())} aria-label={t('Zoom out')}>−</button><button type="button" onClick={()=>zoom.current?.zoomIn(.3,duration())} aria-label={t('Zoom in')}>＋</button><button type="button" onClick={()=>zoom.current?.resetTransform(duration())}>{t('Reset zoom')}</button><button type="button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});else void root.current?.requestFullscreen?.().catch(()=>{});}}>{t('Fullscreen')}</button><button type="button" onClick={onClose} aria-label={t('Close image')}>{t('Close')} ×</button></header>
  <div className={s.viewerStage}><TransformWrapper key={images[index].id} ref={zoom} minScale={1} maxScale={6} initialScale={1} centerOnInit doubleClick={{mode:'toggle',animationTime:duration()}} zoomAnimation={{animationTime:duration()}} autoAlignment={{animationTime:duration(),velocityAlignmentTime:duration()}} velocityAnimation={{disabled:true}}><TransformComponent wrapperStyle={{width:'100%',height:'100%'}} contentStyle={{width:'100%',height:'100%'}}><Screenshot key={images[index].id} url={images[index].url} index={index} large/></TransformComponent></TransformWrapper></div>
  <nav className={s.viewerControls} aria-label={t('Screenshot navigation')}><button type="button" disabled={images.length<2} onClick={()=>move(-1)}>{t('Previous image')}</button><span>{t('Scroll or pinch to zoom; drag to move.')}</span><button type="button" disabled={images.length<2} onClick={()=>move(1)}>{t('Next image')}</button></nav>
  {images.length>1&&<div className={s.viewerThumbnails}>{images.map((image,i)=><button key={image.id} type="button" aria-label={t('Screenshot')+' '+(i+1)} aria-pressed={i===index} onClick={()=>setIndex(i)}>{i+1}</button>)}</div>}
 </div>;
}
