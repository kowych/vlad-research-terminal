'use client';
import {useId,useRef,useState} from 'react';
import {confidenceDetails,type ConfidenceBand} from '@/lib/journal/confidence';
import useJournalText from './useJournalText';
import {useLanguage} from '@/components/LanguageProvider';
import styles from './MonthlyJournal.module.css';
export default function ConfidenceField({initial,rules}:{initial:number|null;rules:readonly ConfidenceBand[]}){
 const t=useJournalText(),{locale}=useLanguage(),id=useId(),hidden=useRef<HTMLInputElement>(null),range=useRef<HTMLInputElement>(null),[score,setScore]=useState<number|null>(initial),detail=confidenceDetails(score,rules,locale);
 if(!rules.length)return null;
 function choose(value:number|null){setScore(value);if(hidden.current){hidden.current.value=value===null?'':String(value);hidden.current.dispatchEvent(new Event('input',{bubbles:true}));}}
 return <div className={styles.confidence}>
  <div className={styles.confidenceHeading}><label htmlFor={id}>{t('Confidence')}</label><output htmlFor={id} aria-live="polite">{detail?`${detail.score}/10 · ${detail.grade}`:t('Not rated')}</output></div>
  <input ref={hidden} type="hidden" name="confidence" value={score===null?'':score}/>
  <div className={styles.confidenceScale}>
   <input ref={range} id={id} type="range" min={0} max={10} step={1} value={score??0} aria-valuetext={detail?`${detail.score}/10 · ${detail.grade}`:t('Not rated')} aria-describedby={id+'-comment '+id+'-help'} onInput={e=>choose(Number(e.currentTarget.value))} onPointerDown={e=>choose(Number(e.currentTarget.value))} onKeyDown={e=>{if(['Delete','Backspace'].includes(e.key)){e.preventDefault();choose(null);}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))choose(Number(e.currentTarget.value));}}/>

   <div className={styles.confidenceTicks} aria-hidden="true">{Array.from({length:11},(_,score)=><span key={score}><i/>{score}</span>)}</div>
  </div>
  <p id={id+'-comment'} className={styles.confidenceComment}>{detail?detail.comment:t('Optional manual rating.')}</p>
  <p id={id+'-help'} className={styles.helper}>{t('Arrow keys select a rating; Delete clears it.')}{score!==null&&<> · <button type="button" tabIndex={-1} className={styles.textButton} onClick={()=>{choose(null);range.current?.focus();}}>{t('Clear confidence')}</button></>}</p>
 </div>;
}
