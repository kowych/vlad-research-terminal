'use client';
import {useSyncExternalStore} from 'react';
import Link from 'next/link';
import type {NowItem} from '@/lib/journal/deal-line';
import {journalInstrument} from '@/lib/journal/instruments';
import {price} from '@/lib/journal/presentation';
import {recordedRLabel} from '@/lib/journal/results';
import {AuthorCopy} from './AuthorContent';
import useJournalText from './useJournalText';
import s from './JournalNow.module.css';
const subscribeHydration=()=>()=>{};
let loadedAt=0;
const clientNow=()=>loadedAt||=Date.now(),serverNow=()=>null;

const STALE_DAYS=14;
// Recorded levels only: stop, entry and first target on one bar. No market price is shown.
function Levels({p}:{p:NonNullable<NowItem['position']>}){
 const target=p.targets[0],lo=Math.min(p.stop,p.price,target??p.price),hi=Math.max(p.stop,p.price,target??p.price),x=(v:number)=>hi===lo?50:(v-lo)/(hi-lo)*100;
 const span=(a:number,b:number)=>({left:Math.min(x(a),x(b))+'%',width:Math.abs(x(b)-x(a))+'%'});
 return <div className={s.levels} role="img" aria-label={`SL ${price(p.stop)}, ${price(p.price)}${target!==undefined?', TP '+price(target):''}`}>
  <span className={s.risk} style={span(p.stop,p.price)}/>{target!==undefined&&<span className={s.reward} style={span(p.price,target)}/>}
  <span className={s.tick} style={{left:x(p.price)+'%'}}/>
  <span className={s.label} style={{left:x(p.stop)+'%'}} data-edge={x(p.stop)<50?'start':'end'}>SL {price(p.stop)}</span>
  <span className={s.label} style={{left:x(p.price)+'%'}} data-pos="above">{price(p.price)}</span>
  {target!==undefined&&<span className={s.label} style={{left:x(target)+'%'}} data-edge={x(target)<50?'start':'end'}>TP {price(target)}</span>}
 </div>;
}

export default function JournalNow({items,href,locale}:{items:NowItem[];href:(item:NowItem)=>string;locale:'en'|'ru'}){
 const t=useJournalText(),now=useSyncExternalStore(subscribeHydration,clientNow,serverNow);
 // Days are counted in the reader's browser after load, so the static page never bakes in a stale count.
 if(!items.length)return null;
 const day=(at:string)=>new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short'}).format(new Date(at));
 return <section id="journal-now" className={s.now} aria-labelledby="journal-now-title">
  <h2 id="journal-now-title">{t('Now')}</h2>
  <p className={s.note}>{t('Open positions and ideas I am watching, from any month.')}</p>
  <ul className={s.cards}>{items.map(item=>{const days=now===null?null:Math.floor((now-Date.parse(item.lastAt))/864e5);return <li key={item.id}>
   <Link prefetch={false} className={s.card} href={href(item)}>
    <span className={s.top}><span className={s.symbol}>{journalInstrument(item.instrumentId)?.label??item.instrumentId} <small>{item.direction}</small></span>
     <span className={s.badge} data-group={item.group}><i aria-hidden="true"/>{t(item.group==='open'?'Position open':'Watching')}{item.resultR!==null&&<> · <b data-sign={item.resultR>0?'up':item.resultR<0?'down':undefined}>{recordedRLabel(item.resultR)}</b></>}</span></span>
    <span className={s.title}><AuthorCopy record={item} text={item.title} name="title" english={locale==="en"} quiet/></span>
    {item.position?<Levels p={item.position}/>:item.cancelLevel!==null&&<span className={s.meta}>{t('Cancellation level')}: {price(item.cancelLevel)}</span>}
    <span className={s.meta} data-stale={days!==null&&days>STALE_DAYS?'':undefined}>{t('Last update')}: <time dateTime={item.lastAt}>{day(item.lastAt)}</time>{days!==null&&<> · {days===0?t('today'):days===1?t('yesterday'):`${days} ${t('days ago')}`}</>}</span>
   </Link>
  </li>;})}</ul>
 </section>;
}
