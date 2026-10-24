'use client';
import {useEffect,useRef} from 'react';
import s from './MonthlyJournal.module.css';
export default function MemoryLeaveDialog({kind,onDecision}:{kind:'leave'|'reset'|null;onDecision:(allow:boolean)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLElement|null>(null);
 useEffect(()=>{if(kind){opener.current=document.activeElement as HTMLElement;dialog.current?.showModal();dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();}else{dialog.current?.close();opener.current?.focus();}},[kind]);
 return <dialog ref={dialog} className={s.modal} aria-label={kind==='reset'?'Reset demo changes':'Leave demo warning'} onCancel={e=>{e.preventDefault();onDecision(false);}}>
  <div className={s.modalHeader}><div><h2>{kind==='reset'?'Reset this demo?':'Leave this demo?'}</h2><p>Added records, edits, drafts and screenshots are only in memory. They will be lost.</p></div></div>
  <div className={s.formFooter}><button type="button" className={s.outlineButton} onClick={()=>onDecision(false)}>Stay here</button><button type="button" className={s.solidButton} onClick={()=>onDecision(true)}>{kind==='reset'?'Reset demo data':'Leave and lose demo data'}</button></div>
 </dialog>;
}
