'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import PublicPublicationStatus from '@/components/PublicPublicationStatus';
import {useRouter} from 'next/navigation';
import type {JournalOverview as Overview,JournalOverviewRow} from '@/lib/journal/contracts';
import {journalInstrument} from '@/lib/journal/instruments';
import {monthLabel,shiftMonth,validMonth} from '@/lib/journal/model';
import {JournalConflict} from '@/lib/journal/client';
import {useLanguage} from '@/components/LanguageProvider';
import useJournalText from './useJournalText';
import InstrumentPicker from './InstrumentPicker';
import {AuthorCopy} from './AuthorContent';
import useMemoryGuard from './useMemoryGuard';
import MemoryLeaveDialog from './MemoryLeaveDialog';
import s from './MonthlyJournal.module.css';

function SummaryEditor({row,kind,onSave,onReload,onClose}:{row:JournalOverviewRow;kind:'original'|'translation';onSave:(version:string,input:Record<string,unknown>)=>Promise<void>;onReload:()=>Promise<JournalOverviewRow>;onClose:()=>void}){
 const t=useJournalText(),[base,setBase]=useState(row),[value,setValue]=useState(kind==='translation'?row.summary?.translation?.fields.text??'':row.summary?.text??''),[source,setSource]=useState(row.summary?.sourceLanguage??'ru');
 const [original]=useState({value,source}),submitting=useRef(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[conflict,setConflict]=useState(false),[reloaded,setReloaded]=useState(false);
 const guard=useMemoryGuard(busy||value!==original.value||source!==original.source),textarea=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{textarea.current?.focus();},[]);
 async function save(event:FormEvent){event.preventDefault();if(submitting.current||conflict)return;submitting.current=true;setBusy(true);setError('');
  try{await onSave(base.summaryVersion!,{kind,text:value,...(kind==='original'?{sourceLanguage:source,originalVersion:base.summarySourceVersion}:{sourceRevision:base.summary?.revision??1})});guard.release();onClose();}
  catch(e){setError(e instanceof Error?e.message:'Save failed. Your draft is retained.');setConflict(e instanceof JournalConflict);}
  finally{submitting.current=false;setBusy(false);}
 }
 return <><form className={s.summaryForm} onSubmit={save}>
  <p>{t('Visible with published analyses for this month.')}</p>
  {kind==='original'?<label>{t('Original content language')}<select name="summaryLanguage" value={source} disabled={busy} onChange={e=>setSource(e.target.value as 'ru'|'en')}><option value="ru">{t('Russian')}</option><option value="en">{t('English')}</option></select></label>:<p className={s.summaryOriginal}><strong>{t('Original')} ({(base.summary?.sourceLanguage??'ru').toUpperCase()})</strong><span lang={base.summary?.sourceLanguage??'ru'}>{base.summary?.text}</span></p>}
  <label>{t(kind==='original'?'Monthly summary':base.summary?.sourceLanguage==='en'?'Russian translation':'English translation')}<textarea ref={textarea} name="monthlySummary" maxLength={1000} required={kind==='translation'} rows={3} value={value} disabled={busy} onChange={e=>setValue(e.target.value)}/></label>
  {error&&<p role="alert">{t(error)}</p>}{conflict&&<button className={s.textButton} type="button" disabled={busy} onClick={async()=>{setBusy(true);try{setBase(await onReload());setConflict(false);setReloaded(true);setError('');}catch(e){setError(e instanceof Error?e.message:'Saved journal could not be loaded.');}finally{setBusy(false);}}}>{t('Load latest summary')}</button>}
  {reloaded&&<p>{t('Your draft is retained. Saving replaces the latest saved summary with this text.')}{kind==='original'&&<span className={s.summaryOriginal} lang={base.summary?.sourceLanguage??'ru'}>{base.summary?.text}</span>}</p>}
  <div><button className={s.textButton} type="button" disabled={busy} onClick={()=>guard.requestDiscard(onClose)}>{t('Cancel')}</button><button className={s.solidButton} type="submit" disabled={busy||conflict}>{t(busy?'Saving summary…':kind==='original'?'Save summary':'Save translation revision')}</button></div>
 </form><MemoryLeaveDialog kind={guard.pending?.kind??null} onDecision={guard.decide}/></>;
}

export default function JournalOverview({month,initial,owner,writable,basePath='/journal',summaryOnly=false,returnTo}:{month:string;initial:Overview|null;owner:boolean;writable:boolean;basePath?:string;summaryOnly?:boolean;returnTo?:string}){
 const t=useJournalText(),router=useRouter(),[data,setData]=useState(initial),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[adding,setAdding]=useState(false);
 const {locale}=useLanguage(),[editor,setEditor]=useState<{instrumentId:string;kind:'original'|'translation'}|null>(null);
 useEffect(()=>{if(!owner)return;const abort=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;const stopAt=Date.now()+120000;
  const refresh=async()=>{try{const r=await fetch(`/api/journal?month=${month}`,{cache:'no-store',signal:abort.signal}),next=await r.json();if(!r.ok)throw Error(next.message??'Saved journal could not be loaded.');if(!next.owner)throw Error('Owner session expired. Sign in again.');if(!abort.signal.aborted){setData(next);if(next.translationPending&&Date.now()<stopAt)timer=setTimeout(refresh,1500);}}catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Saved journal could not be loaded.');}};
  void refresh();return()=>{abort.abort();clearTimeout(timer);};
 },[owner,month,attempt,locale,editor]);
 async function saveSummary(row:JournalOverviewRow,version:string,input:Record<string,unknown>){
  const response=await fetch('/api/journal',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({instrumentId:row.instrumentId,month,version,input})}),result=await response.json();
  if(!response.ok)throw response.status===409?new JournalConflict(result.message):Error(result.message??'Save failed. Your draft is retained.');
  setData(current=>current?{...current,instruments:current.instruments.map(i=>i.instrumentId===row.instrumentId?result:i)}:current);
 }
 async function reloadSummary(instrumentId:string){const r=await fetch(`/api/journal?month=${month}`,{cache:'no-store'}),next=await r.json();if(!r.ok||!next.owner)throw Error(next.message??'Owner session expired. Sign in again.');const row=next.instruments.find((i:JournalOverviewRow)=>i.instrumentId===instrumentId);if(!row)throw Error('Journal month not found.');return row as JournalOverviewRow;}
 return <section className={s.journal}>
  {!summaryOnly&&<header className={s.overviewHeader}><div><p className={s.miniLabel}>{t('Trading Journal')}</p><h1>{t(monthLabel(month))}</h1></div><nav className={s.periodNav} aria-label={t('Journal months')}>
   {[-1,1].map(delta=>{const next=shiftMonth(month,delta);return validMonth(next)?<Link key={delta} href={`${basePath}?month=${next}`} aria-label={t(delta<0?'Previous month':'Next month')}>{delta<0?'←':'→'}</Link>:<span key={delta}/>;})}
  </nav></header>}
  {owner&&!summaryOnly&&<PublicPublicationStatus changed={JSON.stringify(data?.instruments.map(i=>i.summaryVersion))}/>}
  {owner&&!summaryOnly&&writable&&!editor&&<div className={s.overviewActions}><button type="button" className={s.solidButton} aria-expanded={adding} onClick={()=>setAdding(v=>!v)}>{t('Add analysis')} ＋</button>{adding&&<div className={s.overviewPicker}><InstrumentPicker initial="" onChoose={id=>router.push(`/journal?instrument=${id}&month=${month}&new=1`)}/></div>}</div>}
  {error?<p role="alert" className={s.error}>{t(error)} <button className={s.textButton} onClick={()=>{setError('');setAttempt(n=>n+1);}}>{t('Retry loading')}</button></p>:!data?<p role="status" className={s.emptyMonth}>{t('Loading saved journal…')}</p>:!data.instruments.length?<p className={s.emptyMonth}>{t(owner?'No analyses this month.':'No analyses published this month.')}</p>:<div className={s.monthList}>
   {data.instruments.map(row=>{const instrument=journalInstrument(row.instrumentId);if(!instrument)return null;return <div className={s.monthRow} key={row.instrumentId}><Link className={s.monthInstrument} href={`${basePath}?instrument=${row.instrumentId}&month=${month}${returnTo?'&overview='+encodeURIComponent(returnTo):''}`}><span>{instrument.label}</span>{instrument.id==='wti-crude'&&<small>WTI crude oil</small>}<span aria-hidden="true" className={s.rowArrow}>↗</span></Link><div className={s.monthSummary}>
    {row.summary?.text.trim()&&<AuthorCopy key={row.instrumentId+locale+row.summary.revision} record={row.summary} text={row.summary.text} name="text" english={locale==='en'} compact/>}
    {owner&&writable&&row.summaryEditable&&!editor&&<div className={s.summaryActions}><button type="button" className={s.textButton} onClick={()=>{setAdding(false);setEditor({instrumentId:row.instrumentId,kind:'original'});}}>{t(row.summary?.text.trim()?'Edit summary':'Add summary')}</button>{row.summary?.text.trim()&&<button type="button" className={s.textButton} onClick={()=>{setAdding(false);setEditor({instrumentId:row.instrumentId,kind:'translation'});}}>{t('Edit translation')}</button>}</div>}
    {editor?.instrumentId===row.instrumentId&&<SummaryEditor key={row.instrumentId+editor.kind} row={row} kind={editor.kind} onSave={(version,input)=>saveSummary(row,version,input)} onReload={()=>reloadSummary(row.instrumentId)} onClose={()=>setEditor(null)}/>}
   </div></div>;})}
  </div>}
 </section>;
}
