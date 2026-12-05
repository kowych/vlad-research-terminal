'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import {useEffect,useMemo,useRef,useState,type KeyboardEvent,type PointerEvent,type ReactNode} from 'react';
import type {Idea} from '@/lib/journal/model';
import {journalDate,price,type JournalTimelineItem} from '@/lib/journal/presentation';
import {recordedRLabel} from '@/lib/journal/results';
import {ideaAtStep,knownMap,stageStep,startStep,timeMachineSteps,timeScale,tradeMap,type MachineStep,type MapEntry} from '@/lib/journal/time-machine';
import {AuthorCopy} from './AuthorContent';
import useJournalText from './useJournalText';
import s from './TimeMachine.module.css';
import j2 from './MonthlyJournal.module.css';
const Viewer=dynamic(()=>import('./ScreenshotViewer'),{ssr:false,loading:()=> <p role="status">…</p>});

type T=(v:string)=>string;
const sign=(r:number|null|undefined)=>r==null?undefined:r>0?'up':r<0?'down':undefined;
function kind(step:MachineStep){const it=step.item;if(!it)return 'idea';if(it.kind==='entry')return 'entry';if(it.kind==='followup')return it.event.change.kind;return it.activity.kind==='review'?'review':'observation';}
const LEGEND:Record<string,string>={idea:'idea',entry:'entry',note:'update',stop:'level change',targets:'level change','idea-level':'level change',close:'close',cancel:'cancel',observation:'end of observation',review:'review'};
function closeSign(step:MachineStep){const it=step.item;return it?.kind==='followup'&&it.event.change.kind==='close'?sign(it.event.change.resultR):undefined;}

// One glyph per record type, drawn around (0,0).
function Mark({step,direction}:{step:MachineStep;direction:Idea['direction']}){switch(kind(step)){
 case 'idea':return <circle r="4" className={s.hollow}/>;
 case 'entry':return <path d={direction==='SHORT'?'M-4.5-3h9L0 4.5z':'M-4.5 3h9L0-4.5z'} className={s.fill}/>;
 case 'close':return <circle r="4" className={s.closeMark} data-sign={closeSign(step)}/>;
 case 'stop':case 'targets':case 'idea-level':return <rect x="-4.5" y="-1.25" width="9" height="2.5" className={s.fill}/>;
 case 'cancel':return <path d="M-3.5-3.5l7 7M3.5-3.5l-7 7" className={s.stroke}/>;
 case 'observation':return <rect x="-1" y="-5.5" width="2" height="11" className={s.fill}/>;
 case 'review':return <path d="M0-5l5 5-5 5-5-5z" className={s.hollow}/>;
 default:return <circle r="2.25" className={s.fill}/>;}}

function duration(ms:number,t:T){const m=ms/6e4;if(m<60)return Math.max(1,Math.round(m))+' '+t('min');const h=m/60;return h<48?Math.round(h)+' '+t('h'):Math.round(h/24)+' '+t('d');}
const shortDate=(at:string,english:boolean)=>new Intl.DateTimeFormat(english?'en-GB':'ru-RU',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));
const dayMonth=(at:string,english:boolean)=>new Intl.DateTimeFormat(english?'en-GB':'ru-RU',{timeZone:'Europe/Warsaw',day:'numeric',month:'short'}).format(new Date(at));

// Time scale: real time with a minimum gap; later steps are plain dots, their type stays hidden.
function Scale({steps,i,direction,width}:{steps:MachineStep[];i:number;direction:Idea['direction'];width:number}){
 const W=Math.max(width,160),H=46,y=16,pad=12,{at,breaks,gaps}=timeScale(steps,W-2*pad),x=(f:number)=>pad+f*(W-2*pad),t=useJournalText();
 return <svg className={s.scale} viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
  {gaps.map((g,k)=>{const a=x(at[k])+6,b=x(at[k+1])-6,c=k<i?s.done:s.todo;if(b<=a)return null;if(!breaks[k])return <line key={k} className={c} x1={a} x2={b} y1={y} y2={y}/>;const m=(a+b)/2;
   return <g key={k}><line className={c} x1={a} x2={m-5} y1={y} y2={y}/><line className={c} x1={m+5} x2={b} y1={y} y2={y}/><path className={s.cut} d={`M${m-7} ${y+4}l4-8M${m+3} ${y+4}l4-8`}/><text className={s.cutLabel} x={m} y={y+20} textAnchor="middle">{duration(g,t)}</text></g>;})}
  {steps.map((st,j)=>j>i?<circle key={st.id} className={s.futureTick} cx={x(at[j])} cy={y} r="2"/>:<g key={st.id} transform={`translate(${x(at[j])} ${y})`}><title>{t(LEGEND[kind(st)])}</title><Mark step={st} direction={direction}/></g>)}
  <circle className={s.ring} cx={x(at[i])} cy={y} r="9"/>
 </svg>;
}

// Fixed frame in R, so the boxes never move between steps: the entry line sits at one height for the idea's direction,
// the stop 1R away, the first target to scale and clipped past FAR. The frame uses no later record.
const FAR=4,NEAR=1.3;
function MapView({entries,i,focus,direction,t}:{entries:MapEntry[];i:number;focus:number;direction:Idea['direction'];t:T}){
 const W=300,H=180,axis=92,x=6,w=W-axis-12,k=knownMap(entries,i),e=k.find(v=>v.n===focus)??k.at(-1);
 if(!e)return <svg className={s.map} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Trade map')+': '+t('No entry yet')}><text className={s.mapEmpty} x={x+w/2} y={H/2} textAnchor="middle">{t('No entry yet')}</text></svg>;
 const top=direction==='LONG'?FAR:NEAR,bottom=direction==='LONG'?-NEAR:-FAR,risk=Math.abs(e.price-e.stop)||1;
 const r=(p:number)=>(p-e.price)/risk,y=(p:number)=>8+(top-Math.max(bottom,Math.min(top,r(p))))/(top-bottom)*(H-16);
 const target=e.targets[0],stop=e.stops.at(-1)?.value,clipped=target!==undefined&&Math.abs(r(target))>FAR;
 const labels:[number,string][]=[[y(e.price),'E'+e.n+' '+price(e.price)],[y(e.stop),'SL '+price(e.stop)]];
 if(target!==undefined)labels.push([y(target),'TP '+price(target)]);if(stop!==undefined)labels.push([y(stop),'SL → '+price(stop)]);
 labels.sort((a,b)=>a[0]-b[0]);let last=-1e9;
 const axisText=labels.map(([v,l],n)=>{const yy=Math.max(v+3,last+12);last=yy;return <text key={n} className={s.level} x={W-axis+8} y={yy}>{l}</text>;});
 const described=k.map(v=>`E${v.n} ${direction} ${price(v.price)}, SL ${price(v.stops.at(-1)?.value??v.stop)}${v.targets.length?', TP '+price(v.targets[0]):''}${v.closes.map(c=>', '+c.percent+'%'+(c.resultR!==null?' '+recordedRLabel(c.resultR):'')).join('')}`).join('; ');
 return <svg className={s.map} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Trade map')+': '+described}>
  <rect className={s.risk} x={x} width={w} y={Math.min(y(e.price),y(e.stop))} height={Math.abs(y(e.stop)-y(e.price))}/>
  {target!==undefined&&<rect className={s.reward} x={x} width={w} y={Math.min(y(e.price),y(target))} height={Math.abs(y(target)-y(e.price))}/>}
  {clipped&&<path className={s.cut} d={`M${x+w/2-9} ${y(target)+4}l5-8M${x+w/2+1} ${y(target)+4}l5-8`}/>}
  <line className={s.entryLine} x1={x} x2={x+w} y1={y(e.price)} y2={y(e.price)}/>
  {stop!==undefined&&<line className={s.stopMove} x1={x} x2={x+w} y1={y(stop)} y2={y(stop)}/>}
  {e.closes.map((c,m)=><circle key={m} className={s.closeMark} data-sign={sign(c.resultR)} cx={x+w-10-m*12} cy={y(c.price)} r="4"/>)}
  {axisText}
 </svg>;
}

function Stage({steps,i,t}:{steps:MachineStep[];i:number;t:T}){
 const j=stageStep(steps,i),images=j<0?[]:steps[j].images,[n,setN]=useState(0),k=Math.min(n,images.length-1),img=images[k],dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLButtonElement>(null),[open,setOpen]=useState(false);
 const close=()=>{dialog.current?.close();setOpen(false);};
 return <figure className={s.stage}>
  <div className={s.shot}>{img?<button ref={opener} type="button" aria-label={t('Enlarge screenshot')+' '+(k+1)} onClick={()=>{setOpen(true);dialog.current?.showModal();}}><Image unoptimized fill sizes="(max-width: 1023px) 100vw, 1100px" src={img.url} alt={t('Screenshot')+' '+(k+1)}/></button>:<span>{t('No screenshot yet')}</span>}</div>
  <figcaption>{j>=0&&j<i?<>{t('No new screenshot at this step · showing step')} {j+1}</>:images.length>1&&images.map((x,m)=><button key={x.id} type="button" aria-pressed={m===k} onClick={()=>setN(m)}>{t('Screenshot')} {m+1}</button>)}</figcaption>
  <dialog ref={dialog} aria-label={t('Screenshot viewer')} className={j2.lightbox+' '+j2.wideLightbox} onClose={()=>{setOpen(false);opener.current?.focus();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>{open&&img&&<Viewer images={images} initial={k} onClose={close}/>}</dialog>
 </figure>;
}

export function TimeMachineLink({idea,english}:{idea:Idea;english:boolean}){
 const t=useJournalText(),steps=useMemo(()=>timeMachineSteps(idea),[idea]);if(steps.length<2)return null;
 const W=96,{at}=timeScale(steps,W-10,6);
 return <a className={s.cta} href={'#time-machine-'+idea.id}><svg viewBox={`0 0 ${W} 14`} width={W} height="14" aria-hidden="true"><line className={s.todo} x1="5" x2={W-5} y1="7" y2="7"/>{steps.map((st,j)=><g key={st.id} transform={`translate(${5+at[j]*(W-10)} 7) scale(.7)`}><Mark step={st} direction={idea.direction}/></g>)}</svg>
  <span>{t('Replay this idea')} · {steps.length} {t('steps')} · {dayMonth(steps[0].at,english)} – {dayMonth(steps.at(-1)!.at,english)}</span><span aria-hidden="true">→</span></a>;
}

// Replaces the record feed: one step at a time, showing only what was recorded by then. The full feed stays one click away and in print.
export default function TimeMachine({idea,english,owner,body,list}:{idea:Idea;english:boolean;owner:boolean;body:(item:JournalTimelineItem,view:Idea)=>ReactNode;list:ReactNode}){
 const t=useJournalText(),steps=useMemo(()=>timeMachineSteps(idea),[idea]),entries=tradeMap(idea,steps);
 const [mode,setMode]=useState<'replay'|'list'>('replay'),[index,setIndex]=useState(()=>startStep(steps)),[width,setWidth]=useState(900);
 const section=useRef<HTMLElement>(null),listBox=useRef<HTMLDivElement>(null),scale=useRef<HTMLDivElement>(null),touch=useRef<{x:number;y:number}|null>(null);
 const i=Math.min(index,steps.length-1),step=steps[i],item=step.item;
 const date=(at:string)=>journalDate(at,english?'en':'ru'),id='time-machine-'+idea.id;
 useEffect(()=>{const open=()=>{const hash=decodeURIComponent(location.hash);if(!hash.startsWith('#record-'))return;const k=steps.findIndex(x=>x.id===hash.slice(8));if(k<0)return;setMode('replay');setIndex(k);section.current?.scrollIntoView();};open();window.addEventListener('hashchange',open);return()=>window.removeEventListener('hashchange',open);},[steps]);
 useEffect(()=>{const el=scale.current;if(!el)return;const o=new ResizeObserver(([e])=>setWidth(e.contentRect.width));o.observe(el);return()=>o.disconnect();},[mode]);
 // Ctrl+F reaches the hidden feed where the browser supports it; a match switches to the feed.
 useEffect(()=>{const el=listBox.current;if(!el)return;if(mode==='list')el.removeAttribute('hidden');else el.setAttribute('hidden','until-found');const f=()=>setMode('list');el.addEventListener('beforematch',f);return()=>el.removeEventListener('beforematch',f);},[mode]);
 useEffect(()=>{for(const k of [i-1,i+1,i+2]){const url=steps[k]?.images[0]?.url;if(url)new window.Image().src=url;}},[i,steps]);
 function go(k:number){const n=Math.max(0,Math.min(steps.length-1,k));setIndex(n);history.replaceState(history.state,'',location.pathname+location.search+'#record-'+steps[n].id);}
 function keys(e:KeyboardEvent){if((e.target as HTMLElement).closest('input,textarea,select,summary,dialog,[contenteditable]'))return;
  const k=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1,PageDown:3,PageUp:-3} as Record<string,number>)[e.key];
  if(k){go(i+k);e.preventDefault();}else if(e.key==='Home'){go(0);e.preventDefault();}else if(e.key==='End'){go(steps.length-1);e.preventDefault();}}
 const down=(e:PointerEvent)=>{touch.current=e.pointerType==='mouse'?null:{x:e.clientX,y:e.clientY};};
 const up=(e:PointerEvent)=>{const s0=touch.current;touch.current=null;if(!s0)return;const dx=e.clientX-s0.x,dy=e.clientY-s0.y;if(Math.abs(dx)>48&&Math.abs(dx)>1.5*Math.abs(dy))go(i+(dx<0?1:-1));};
 const pick=(clientX:number)=>{const r=scale.current!.getBoundingClientRect(),W=Math.max(r.width,160),{at}=timeScale(steps,W-24),f=(clientX-r.left-12)/(W-24);let b=0;at.forEach((p,k)=>{if(Math.abs(p-f)<Math.abs(at[b]-f))b=k;});go(b);};
 const gap=i?Date.parse(step.at)-Date.parse(steps[i-1].at):0;
 const entryOf=(it:JournalTimelineItem|null)=>it?.kind==='entry'?idea.entries.findIndex(e=>e.id===it.entry.id)+1:it?.kind==='followup'&&it.event.entryId?idea.entries.findIndex(e=>e.id===it.event.entryId)+1:0;
 const focus=entryOf(item)||Math.max(0,...knownMap(entries,i).map(e=>e.n));
 // Every step's text sits in one grid cell; only the current one is visible, so the cell keeps the tallest height and nothing below moves.
 const texts=steps.map((st,k)=>{const it=st.item,n=it?.kind==='followup'?entryOf(it):0;return <>{n>0&&<p className={s.of}>{t('ENTRY ').trim()} {n}</p>}
  {it?body(it,owner?idea:ideaAtStep(idea,steps,k)):<><h3>{t('Idea recorded')}</h3>{idea.entryConditions.trim()&&<><h4>{t('Entry conditions')}</h4><p><AuthorCopy record={idea} text={idea.entryConditions} name="entryConditions" english={english} quiet/></p></>}{idea.invalidation.trim()&&<><h4>{t('Cancellation conditions')}</h4><p><AuthorCopy record={idea} text={idea.invalidation} name="invalidation" english={english} quiet/></p></>}</>}</>;});
 const label=`${t('Step')} ${i+1} ${t('of')} ${steps.length}, ${date(step.at)}`;
 const toggle=<button type="button" className={s.modeButton} aria-pressed={mode==='list'} aria-label={t('All records')} title={t('All records')} onClick={()=>setMode(mode==='list'?'replay':'list')}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" className={s.stroke}/></svg></button>;
 return <section ref={section} id={id} className={s.machine} aria-label={t('Time machine')}>
  <noscript><style>{`.${s.replay}{display:none}.${s.list}{display:block!important}`}</style></noscript>
  {mode==='replay'&&<div className={s.replay} onKeyDown={keys}>
   <div className={s.nav}><button type="button" disabled={i===0} onClick={()=>go(i-1)} aria-label={t('Previous step')}>←</button>
    <p aria-live="polite"><strong>{t('Step')} {i+1} {t('of')} {steps.length}</strong><time dateTime={step.at}><span className={s.longDate}>{date(step.at)}</span><span className={s.shortDate}>{shortDate(step.at,english)}</span></time>{i>0&&<span>{english?duration(gap,t)+' '+t('later'):t('later')+' '+duration(gap,t)}</span>}</p>
    <button type="button" disabled={i===steps.length-1} onClick={()=>go(i+1)} aria-label={t('Next step')}>→</button>{toggle}</div>
   <div ref={scale} className={s.scaleBox} role="slider" tabIndex={0} aria-label={t('Step in the idea history')} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i+1} aria-valuetext={label} onClick={e=>pick(e.clientX)}><Scale steps={steps} i={i} direction={idea.direction} width={width}/></div>
   <div className={s.stageRow}>
    <div onPointerDown={down} onPointerUp={up} className={s.swipe}><Stage key={step.id} steps={steps} i={i} t={t}/></div>
    <div className={s.side}>
     <dl className={s.state}><div><dt>{t('Open at this moment')}</dt><dd>{step.open.length?step.open.map(o=>`E${o.entry} · ${o.remaining}%`).join(', '):'—'}</dd></div>
      <div><dt>{t('R recorded so far')}</dt><dd data-sign={sign(step.resultR)}>{step.resultR===null?'—':recordedRLabel(step.resultR)}</dd></div></dl>
     {entries.length>0&&<figure className={s.mapFigure}><figcaption>{t('Trade map')} · {t('recorded prices only')}</figcaption><MapView entries={entries} i={i} focus={focus} direction={idea.direction} t={t}/></figure>}
     <div className={s.texts}>{texts.map((x,k)=><div key={steps[k].id} className={s.record} data-current={k===i||undefined} aria-hidden={k!==i||undefined} inert={k!==i}>{x}</div>)}</div>
    </div>
   </div>
  </div>}
  <div ref={listBox} className={s.list} hidden>{mode==='list'&&<div className={s.listBar}>{toggle}</div>}{list}</div>
 </section>;
}
