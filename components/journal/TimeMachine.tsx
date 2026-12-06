'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import {useEffect,useMemo,useRef,useState,type KeyboardEvent,type PointerEvent,type ReactNode} from 'react';
import {warsawInput,type Idea} from '@/lib/journal/model';
import {journalDate,price,type JournalTimelineItem} from '@/lib/journal/presentation';
import {percentLabel} from '@/lib/journal/percent';
import {ideaAtStep,knownMap,mapStatus,stageStep,startStep,timeMachineSteps,timeScale,tradeMap,tradeMapTime,type MachineStep,type MapEntry,type MapOutcome} from '@/lib/journal/time-machine';
import {AuthorCopy} from './AuthorContent';
import useJournalText from './useJournalText';
import s from './TimeMachine.module.css';
import j2 from './MonthlyJournal.module.css';
const Viewer=dynamic(()=>import('./ScreenshotViewer'),{ssr:false,loading:()=> <p role="status">…</p>});

type T=(v:string)=>string;
const sign=(r:number|null|undefined)=>r==null?undefined:r>0?'up':r<0?'down':undefined;
function kind(step:MachineStep){const it=step.item;if(!it)return 'idea';if(it.kind==='entry')return 'entry';if(it.kind==='followup')return it.event.change.kind;return it.activity.kind==='review'?'review':'observation';}
const LEGEND:Record<string,string>={idea:'idea',entry:'entry',note:'update',stop:'level change',targets:'level change','idea-level':'level change',close:'close',cancel:'cancel',observation:'end of observation',review:'review'};
function closeSign(step:MachineStep){const it=step.item;return it?.kind==='followup'&&it.event.change.kind==='close'?sign(it.event.change.resultPct):undefined;}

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

function closeLabel(close: MapEntry['closes'][number], t: T) {
 const share = close.percent + '%';
 if(close.resultR === null) return t('Closed {share} · result unknown').replace('{share}',share);
 const [whole, fraction=''] = percentLabel(close.resultR).slice(0,-1).split('.');
 const result = whole + '.' + fraction.padEnd(2,'0') + '%';
 return t('Closed {share} · {result} of account').replace('{share}',share).replace('{result}',result);
}
const closeTag=(e:MapEntry,c:MapEntry['closes'][number],t:T)=>c.reason==='target'?'TP':c.reason==='manual'?t('manual'):Math.abs(c.price-e.price)<=Math.abs(e.price-e.stop)*1e-6?'BE':'SL';
const STATUS:Record<MapOutcome,string>={open:'Position open',partial:'Partly closed',target:'Target hit',stopped:'Stopped out',breakeven:'Closed at breakeven',closed:'Closed manually'};

// Price runs up, time runs right. The vertical frame is set in R from the entry's own stop and first targets, so the zones
// never move between steps and no later price is hinted at; levels outside it are pinned to the edge with an arrow.
// Zones (risk red, target green, locked profit deeper green) run from the entry to now and fade as the position is closed.
const FAR=4;
function MapView({entries,steps,i,focus,direction,english,t}:{entries:MapEntry[];steps:MachineStep[];i:number;focus:number;direction:Idea['direction'];english:boolean;t:T}){
 const e=entries.find(v=>v.n===focus)??entries.at(-1)!,st=mapStatus(e,direction);
 const W=340,H=172,L=8,PR=238,TOP=10,BOT=142,base=148;
 const time=tradeMapTime(steps,entries,i),right=L+time.width*(PR-24-L),x=(step:number)=>L+time.at(step)*(right-L);
 const d=direction==='LONG'?1:-1,risk=Math.abs(e.price-e.stop)||1,R=(p:number)=>(p-e.price)/risk,side=(p:number)=>Math.abs(p-e.price)<=risk*1e-6?0:Math.sign(d*(p-e.price));
 const reach=Math.min(FAR,Math.max(1,...e.firstTargets.map(v=>d*R(v))))+.3,hi=d>0?reach:1.3,lo=d>0?-1.3:-reach;
 const clip=(p:number)=>R(p)>hi?1:R(p)<lo?-1:0,y=(p:number)=>TOP+(hi-Math.max(lo,Math.min(hi,R(p))))/(hi-lo)*(BOT-TOP);
 // An open position runs a short stub past "now" so it reads as still open (and has width on its entry step); a closed one stops at its last close.
 const OPEN=16,until=(v:MapEntry)=>mapStatus(v,direction).remaining>0?right+OPEN:x(v.closes.at(-1)!.step);
 const start=x(e.step),end=until(e),entryY=y(e.price);
 // Stop, first target and open share as they stood over time.
 const marks=[...e.stops.map(m=>({step:m.step,stop:m.value})),...e.targetMoves.map(m=>({step:m.step,target:m.values[0]})),...e.closes.map(c=>({step:c.step,close:c.percent}))].sort((a,b)=>a.step-b.step);
 const segs:{a:number;b:number;stop:number;target?:number;rem:number}[]=[];let now={a:start,stop:e.stop,target:e.firstTargets[0] as number|undefined,rem:100};
 for(const m of marks){const at=x(m.step);if(at>now.a)segs.push({...now,b:at});now={...now,a:Math.max(now.a,at)};if('stop' in m)now.stop=m.stop;if('target' in m)now.target=m.target;if('close' in m)now.rem-=m.close;}
 if(now.rem>0&&end>now.a)segs.push({...now,b:end});
 const band=(p:number)=>({y:Math.min(entryY,y(p)),height:Math.abs(y(p)-entryY)});
 const step=(pick:(g:typeof segs[number])=>number|undefined)=>segs.map((g,k)=>{const v=pick(g);return v===undefined?'':`${k&&pick(segs[k-1])!==undefined?'L':'M'}${g.a} ${y(v)}H${g.b}`;}).join('');
 const arrow=(p:number)=>clip(p)>0?' ↑':clip(p)<0?' ↓':'';
 const levels=[...st.targets.map((v,k)=>({cls:s.tpText,label:(st.targets.length>1?'TP'+(k+1):'TP')+' '+price(v)+arrow(v),v})),
  {cls:s.entryText,label:'E'+e.n+' '+price(e.price),v:e.price},
  {cls:st.guard>0?s.tpText:s.slText,label:st.guard===0?'SL = BE':'SL '+price(st.stop)+arrow(st.stop),v:st.stop}].sort((a,b)=>y(a.v)-y(b.v)||(a.cls===s.entryText?-1:1));
 const ys=levels.map(l=>y(l.v)+3.5);for(let k=1;k<ys.length;k++)ys[k]=Math.max(ys[k],ys[k-1]+13);ys[ys.length-1]=Math.min(ys.at(-1)!,BOT+6);for(let k=ys.length-2;k>=0;k--)ys[k]=Math.min(ys[k],ys[k+1]-13);
 const closes=entries.flatMap(entry=>entry.closes.map(close=>({entry,close}))).sort((a,b)=>a.close.step-b.close.step);
 const text=(entry:MapEntry,close:MapEntry['closes'][number])=>(entries.length>1?'E'+entry.n+' · ':'')+closeTag(entry,close,t)+' · '+closeLabel(close,t);
 const startAt=steps[time.first].at,endAt=steps[time.last].at,sameDay=warsawInput(startAt).slice(0,10)===warsawInput(endAt).slice(0,10),sameYear=startAt.slice(0,4)===endAt.slice(0,4);
 const tick=(at:string)=>sameDay?warsawInput(at).slice(11):dayMonth(at,english)+(sameYear?'':' '+warsawInput(at).slice(0,4));
 const total=e.closes.reduce<number|null>((a,c)=>a===null||c.resultR===null?null:a+c.resultR,0);
 const status=t(STATUS[st.outcome])+(st.remaining>0?' · '+st.remaining+'% '+t('open'):total!==null?' · '+percentLabel(total):'')+(st.remaining>0&&st.guard===0?' · '+t('stop at breakeven'):st.remaining>0&&st.guard>0?' · '+t('profit locked'):'');
 const tri=(cx:number,cy:number)=>d>0?`M${cx-4.5} ${cy+3.5}h9L${cx} ${cy-4.5}z`:`M${cx-4.5} ${cy-3.5}h9L${cx} ${cy+4.5}z`;
 return <figure className={s.mapFigure}>
  <figcaption>{t('Trade map')} · {t('recorded prices only')}</figcaption>
  <p className={s.mapStatus} data-sign={st.remaining>0?undefined:sign(total)}>{entries.length>1&&'E'+e.n+' · '}{status}</p>
  <svg className={s.map} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Trade map')+': '+status+'. '+levels.map(l=>l.label).join(', ')+(closes.length?'. '+closes.map(({entry,close})=>text(entry,close)).join('; '):'')}>
   {segs.map((g,k)=><g key={k} opacity={.4+.6*g.rem/100}>
    {g.target!==undefined&&<rect className={s.reward} x={g.a} width={g.b-g.a} {...band(g.target)}/>}
    {side(g.stop)!==0&&<rect className={side(g.stop)<0?s.risk:s.locked} x={g.a} width={g.b-g.a} {...band(g.stop)}/>}
   </g>)}
   <line className={s.axisLine} x1={L} x2={right} y1={base} y2={base}/>
   <path className={s.targetLine} d={step(g=>g.target)}/>
   <path className={s.stopLine} d={step(g=>g.stop)}/>
   {end>start&&<line className={s.entryLine} x1={start} x2={end} y1={entryY} y2={entryY}/>}
   {st.targets.slice(1).map((v,k)=>end>start&&<line key={k} className={s.extraTarget} x1={start} x2={end} y1={y(v)} y2={y(v)}/>)}
   {entries.filter(v=>v!==e).map(v=><g key={v.n} className={s.other}><line className={s.entryLine} x1={x(v.step)} x2={until(v)} y1={y(v.price)} y2={y(v.price)}/><path className={s.fill} d={tri(x(v.step),y(v.price))}/>{v.closes.map(c=><circle key={c.step} className={s.closeMark} data-sign={sign(c.resultR)} cx={x(c.step)} cy={y(c.price)} r={3}/>)}</g>)}
   <path className={s.fill} d={tri(start,entryY)}><title>E{e.n} · {price(e.price)} · {journalDate(steps[e.step].at,english?'en':'ru')}</title></path>
   {e.closes.map(c=>{const cx=x(c.step),cy=y(c.price);return <g key={steps[c.step].id} className={s.outcome} data-sign={sign(c.resultR)}>
    <title>{journalDate(steps[c.step].at,english?'en':'ru')} · {price(c.price)} · {text(e,c)}</title>
    <line className={s.closeStick} x1={cx} x2={cx} y1={entryY} y2={cy}/>
    {c.step===i&&<circle className={s.closeRing} cx={cx} cy={cy} r={7.5}/>}
    <circle className={s.closePoint} cx={cx} cy={cy} r={4}/>
    <text className={s.closeShare} x={cx+(cx>right-44?-7:7)} y={cy+(cy<entryY?-6:12)} textAnchor={cx>right-44?'end':'start'}>{closeTag(e,c,t)} {c.percent}%</text>
   </g>;})}
   {levels.map((l,k)=><g key={k}><path className={s.leader} d={`M${end+3} ${y(l.v)}H${PR}L${PR+5} ${ys[k]-3.5}`}/><text className={l.cls} x={PR+8} y={ys[k]}>{l.label}</text></g>)}
   {right-L<96||tick(endAt)===tick(startAt)?<text className={s.level} x={L} y={H-6}>{tick(startAt)}{tick(endAt)!==tick(startAt)&&' – '+tick(endAt)}</text>
    :<><text className={s.level} x={L} y={H-6}>{tick(startAt)}</text><text className={s.level} x={right} y={H-6} textAnchor="end">{tick(endAt)}</text></>}
  </svg>
  <div className={s.closeLabels}>
   {!!closes.length&&<ul tabIndex={closes.length>2?0:undefined}>{closes.map(({entry,close})=><li key={steps[close.step].id} className={s.outcome} data-sign={sign(close.resultR)}>{text(entry,close)}</li>)}</ul>}
  </div>
 </figure>;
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

// Replaces the record feed: one step at a time, showing only what was recorded by then, for the owner and guests alike
// (`body` gets the idea as it stood at the step; its buttons act on the live idea). The full feed stays one click away and in print.
export default function TimeMachine({idea,english,body,list}:{idea:Idea;english:boolean;body:(item:JournalTimelineItem,view:Idea,replay:true)=>ReactNode;list:ReactNode}){
 const t=useJournalText(),steps=useMemo(()=>timeMachineSteps(idea),[idea]),entries=tradeMap(idea,steps);
 const [mode,setMode]=useState<'replay'|'list'>('replay'),[index,setIndex]=useState(()=>startStep(steps)),[width,setWidth]=useState(900);
 const section=useRef<HTMLElement>(null),listBox=useRef<HTMLDivElement>(null),scale=useRef<HTMLDivElement>(null),touch=useRef<{x:number;y:number}|null>(null),toggleButton=useRef<HTMLButtonElement>(null),toggled=useRef(false);
 const i=Math.min(index,steps.length-1),step=steps[i],item=step.item;
 const date=(at:string)=>journalDate(at,english?'en':'ru'),id='time-machine-'+idea.id;
 useEffect(()=>{const open=()=>{const hash=decodeURIComponent(location.hash);if(!hash.startsWith('#record-'))return;const k=steps.findIndex(x=>x.id===hash.slice(8));if(k<0)return;setMode('replay');setIndex(k);section.current?.scrollIntoView();};open();window.addEventListener('hashchange',open);return()=>window.removeEventListener('hashchange',open);},[steps]);
 useEffect(()=>{const el=scale.current;if(!el)return;const o=new ResizeObserver(([e])=>setWidth(e.contentRect.width));o.observe(el);return()=>o.disconnect();},[mode]);
 // Ctrl+F reaches the hidden feed where the browser supports it; a match switches to the feed.
 useEffect(()=>{const el=listBox.current;if(!el)return;if(mode==='list')el.removeAttribute('hidden');else el.setAttribute('hidden','until-found');const f=()=>setMode('list');el.addEventListener('beforematch',f);return()=>el.removeEventListener('beforematch',f);},[mode]);
 // The toggle is re-created in the other mode's bar; keep keyboard focus on it so the next Tab enters that mode's content.
 useEffect(()=>{if(toggled.current){toggled.current=false;toggleButton.current?.focus();}},[mode]);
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
 const known=knownMap(entries,i),focus=entryOf(item);
 // Hidden steps keep their local UI state without reserving space above the map.
 const texts=steps.map((st,k)=>{const it=st.item,n=it?.kind==='followup'?entryOf(it):0,entry=n?idea.entries[n-1]:undefined;return <>
  {it?body(it,ideaAtStep(idea,steps,k),true):<><p><AuthorCopy record={idea} text={idea.thought} name="thought" english={english} quiet/></p>{idea.entryConditions.trim()&&<><h4>{t('Entry conditions')}</h4><p><AuthorCopy record={idea} text={idea.entryConditions} name="entryConditions" english={english} quiet/></p></>}{idea.invalidation.trim()&&<><h4>{t('Cancellation conditions')}</h4><p><AuthorCopy record={idea} text={idea.invalidation} name="invalidation" english={english} quiet/></p></>}</>}
  {entry&&<p className={s.of}>{t('ENTRY ').trim()} {n} · {t(idea.direction)}{t(' at ')}{price(entry.price)}</p>}
 </>;});
 const label=`${t('Step')} ${i+1} ${t('of')} ${steps.length}, ${date(step.at)}`;
 const toggle=<button ref={toggleButton} type="button" className={s.modeButton} aria-pressed={mode==='list'} aria-label={t('All records')} title={t('All records')} onClick={()=>{toggled.current=true;setMode(mode==='list'?'replay':'list');}}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" className={s.stroke}/></svg></button>;
 return <section ref={section} id={id} className={s.machine} aria-label={t('Time machine')}>
  <noscript><style>{`.${s.replay}{display:none}.${s.list}{display:block!important}`}</style></noscript>
  {mode==='replay'&&<div className={s.replay} onKeyDown={keys}>
   <div className={s.nav}><button type="button" disabled={i===0} onClick={()=>go(i-1)} aria-label={t('Previous step')}>←</button>
    <p aria-live="polite"><strong>{t('Step')} {i+1} {t('of')} {steps.length}</strong><time dateTime={step.at}><span className={s.longDate}>{date(step.at)}</span><span className={s.shortDate}>{shortDate(step.at,english)}</span></time>{i>0&&<span>{english?duration(gap,t)+' '+t('later'):t('later')+' '+duration(gap,t)}</span>}</p>
    <button type="button" disabled={i===steps.length-1} onClick={()=>go(i+1)} aria-label={t('Next step')}>→</button>{toggle}</div>
   <div ref={scale} className={s.scaleBox} role="slider" tabIndex={0} aria-label={t('Step in the idea history')} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i+1} aria-valuetext={label} onClick={e=>pick(e.clientX)}><Scale steps={steps} i={i} direction={idea.direction} width={width}/></div>
   <div className={s.stageRow}>
    <div className={s.side}>
     <div className={s.texts}>{texts.map((x,k)=><div key={steps[k].id} className={s.record} data-current={k===i||undefined} aria-hidden={k!==i||undefined} inert={k!==i}>{x}</div>)}</div>
     <dl className={s.state}><div><dt>{t('Open at this moment')}</dt><dd>{step.open.length?step.open.map(o=>`E${o.entry} · ${o.remaining}%`).join(', '):'—'}</dd></div>
      <div><dt>{t('Result so far')}</dt><dd data-sign={sign(step.resultR)}>{step.resultR===null?'—':percentLabel(step.resultR)}</dd></div></dl>
     {known.length?<MapView entries={known} steps={steps} i={i} focus={focus} direction={idea.direction} english={english} t={t}/>:<figure className={s.mapFigure}><figcaption>{t('Trade map')} · {t('recorded prices only')}</figcaption><div className={s.mapPlaceholder}>{t('No entry yet')}</div></figure>}
    </div>
    <div onPointerDown={down} onPointerUp={up} className={s.swipe}><Stage key={step.id} steps={steps} i={i} t={t}/></div>
   </div>
  </div>}
  <div ref={listBox} className={s.list} hidden>{mode==='list'&&<div className={s.listBar}>{toggle}</div>}{list}</div>
 </section>;
}
