'use client';
import Image from 'next/image';
import {useState,type MouseEvent} from 'react';
import useJournalText from './useJournalText';
import s from './MonthlyJournal.module.css';
export default function Screenshot({url,index,large=false,onOpen,disabled=false}:{url:string;index:number;large?:boolean;onOpen?:(event:MouseEvent<HTMLButtonElement>)=>void;disabled?:boolean}){
 const t=useJournalText(),[state,setState]=useState<'loading'|'ready'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 const source=attempt&&!url.startsWith('data:')?url+(url.includes('?')?'&':'?')+'retry='+attempt:url;
 return <div className={large?s.viewerImage:s.screenshot} aria-busy={state==='loading'}>
  {state!=='error'&&(onOpen?<button className={s.imageTrigger} type="button" disabled={disabled} aria-label={t('Enlarge screenshot')+' '+(index+1)} onClick={onOpen}><Image key={attempt} unoptimized src={source} alt={t('Screenshot')+' '+(index+1)} width={large?1600:900} height={large?1100:500} onLoad={()=>setState('ready')} onError={()=>setState('error')}/></button>:<Image key={attempt} unoptimized src={source} alt={t('Screenshot')+' '+(index+1)} width={large?1600:900} height={large?1100:500} onLoad={()=>setState('ready')} onError={()=>setState('error')}/>)}
  {state==='loading'&&<span role="status" className={s.imageState}>{t('Loading image…')}</span>}
  {state==='error'&&<span className={s.imageFailure} role="alert">{t('Image unavailable.')} <button type="button" onClick={e=>{e.stopPropagation();setState('loading');setAttempt(a=>a+1);}}>{t('Retry image')}</button></span>}
 </div>;
}
