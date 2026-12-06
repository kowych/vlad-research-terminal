'use client';
import type {activeJournalIdeas} from '@/lib/journal/repository.server';
import type {NotionDraftRecord} from '@/lib/journal/notion-import.server';
import {journalDate} from '@/lib/journal/presentation';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState,useTransition,type FormEvent} from 'react';
import {NOTION_JOURNAL_PAIRS} from '@/lib/journal/notion-pairs';
import {journalIdeaHref} from '@/lib/journal/idea-navigation';
import {journalInstrument} from '@/lib/journal/instruments';
import {useLanguage} from '@/components/LanguageProvider';
import useJournalText from './useJournalText';
import MemoryLeaveDialog from './MemoryLeaveDialog';
import s from './MonthlyJournal.module.css';
export type NotionIdeaSource={page:string;id:string;fields:Record<string,string>;title:string;excerpt:string;capturedAt:string;draft:NotionDraftRecord;fullNote?:string;active:Awaited<ReturnType<typeof activeJournalIdeas>>};
export type NotionMode='create'|'update'|'replace';
// Clear asks first (Cancel is the default); only the confirmed set is skipped, and the page then reports how many.
export function ClearNotionDrafts({draftIds,sourceIds}:{draftIds:string[];sourceIds:string[]}){
 const t=useJournalText(),router=useRouter();
 const [busy,startTransition]=useTransition(),[failed,setFailed]=useState(false);
 const [selection,setSelection]=useState<{draftIds:string[];sourceIds:string[]}|null>(null);
 const count=selection?selection.draftIds.length+selection.sourceIds.length:0;
 const clear=()=>{
  if(busy||!selection)return;
  setFailed(false);
  startTransition(async()=>{
   try{
    const response=await fetch('/api/journal/notion',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'clear',...selection})});
    if(!response.ok)throw Error('Clear drafts failed');
    const {skipped}=await response.json() as {skipped:number};
    router.replace('/journal/notion?'+new URLSearchParams({cleared:String(skipped)}));
   }catch{setFailed(true);}
  });
 };
 return <div className={s.importQueueActions}>
  <MemoryLeaveDialog kind={selection?'skip-drafts':null} count={count} onDecision={ok=>{if(ok)clear();setSelection(null);}}/>
  <button className={s.outlineButton} type="button" disabled={busy} aria-busy={busy} onClick={()=>{if(!busy)setSelection({draftIds,sourceIds});}}>{t(busy?'Clearing drafts…':'Clear drafts')}</button>
  {failed&&<p role="alert">{t('Could not clear drafts. Try again.')}</p>}
 </div>;
}
export function NotionDestination({source,mode,onChange}:{source:NotionIdeaSource;mode:NotionMode;onChange:(mode:NotionMode)=>void}){
 const t=useJournalText(),{locale}=useLanguage(),active=source.active,idea=active[0];
 if(!idea)return null;
 return <section className={s.importDestination} aria-label={t('Active Journal idea')}>
  <p>{t(active.length>1?'Multiple active ideas. Resolve them in Journal before applying this draft.':'Active Journal idea')}</p>
  <ul>{active.map(i=><li key={i.id}><Link href={journalIdeaHref(source.draft.instrument,i.month,i.id,'')}>{i.title}</Link> · {t(i.direction)} · {t(i.isPublic?'Public idea':'Private idea')} · {t(i.group==='open'?'Position open':'Watching')} · {journalDate(i.at,locale)}</li>)}</ul>
  {active.length===1&&<><label>{t('Apply draft as')}<select value={mode} onChange={e=>onChange(e.target.value as NotionMode)}>
   <option value="update">{t('Add update')}</option>
   {idea.group==='observing'&&<option value="replace">{t('End observation and create a new idea')}</option>}
  </select></label>
  {idea.group==='open'&&<p>{t('This idea has open entries. You can add an update.')}</p>}
  {mode==='update'&&(!source.draft.at||source.draft.at<idea.createdAt||source.draft.at<idea.at)&&
   <p>{t('Enter an update time on or after the idea was created. The original time and Daily stay saved.')}</p>}</>}
 </section>;
}
export function NotionInstrumentChoice({page,existing}:{page:string;existing:string[]}){
 const t=useJournalText(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pairs=NOTION_JOURNAL_PAIRS.filter(p=>!existing.includes(p.id));
 if(!pairs.length)return null;
 async function choose(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const instrumentId=new FormData(e.currentTarget).get('instrumentId');
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/journal/notion?'+new URLSearchParams({page}),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'choose',instrumentId})});
   const result=await r.json();
   if(!r.ok)throw Error(result.message);
   window.location.assign('/journal/notion?'+new URLSearchParams({page,draft:result.id}));
  }catch(e){setError(e instanceof Error?e.message:'Notion source or instrument unavailable.');setBusy(false);}
 }
 return <form className={s.importDestination} onSubmit={choose}><label>{t('Choose an instrument')} <select name="instrumentId" required defaultValue=""><option value="" disabled>{t('Choose an instrument')}</option>{pairs.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label><button className={s.outlineButton} disabled={busy} type="submit">{t('Open draft')}</button>{error&&<p role="alert">{t(error)}</p>}</form>;
}
export function NotionSourceLink({page}:{page:string}){const t=useJournalText();return <a href={'https://www.notion.so/'+page.replaceAll('-','')} target="_blank" rel="noreferrer noopener">{t('Open in Notion')} ↗</a>;}
export function NotionLevels({draft}:{draft:NotionDraftRecord}){
 const t=useJournalText(),conflicts=draft.issues.filter(i=>i.startsWith('Conflicting levels: ')),general=draft.issues.filter(i=>!conflicts.includes(i));
 // Preserve each original conflict verbatim; associate it only with its explicit label.
 const warnings=(kind:string)=>conflicts.filter(i=>new RegExp(kind,'iu').test(i.slice('Conflicting levels: '.length)));
 const cells=[{label:draft.execution==='filled'?'Reported fill':draft.execution==='pending'?'Planned order':'Entry level',value:draft.entry?.evidence,issues:warnings('вход|entry|open|вош[её]л|ордер|order')},
  {label:'SL',value:draft.stop?.evidence,issues:warnings('стоп|stop|\\bSL\\b')},{label:'TP',value:draft.target?.evidence,issues:warnings('тейк|take|target|\\bTP\\b|ориентир|цель')},
  {label:'R/R',value:!draft.entry||!draft.stop||!draft.target||draft.rr===null?null:String(draft.rr),issues:[]}];
 return <section className={s.importLevels} aria-label={t('Levels from source')}><p className={s.helper}>{t('Source levels for manual review; no position is created.')}</p><dl>{cells.map(c=><div key={c.label}><dt>{t(c.label)}</dt><dd>{c.value??t(c.issues.length?'Conflicting — check source':c.label==='R/R'?'Not calculated: verified entry, stop and target required.':'Not recognized')}{c.label===cells[0].label&&draft.orderType&&<small>{t({limit:'Limit order',stop:'Stop order',market:'Market order'}[draft.orderType])}</small>}{c.issues.map(issue=><small className={s.importWarning} key={issue}>{t('Conflicting levels')}: {issue.slice('Conflicting levels: '.length)}</small>)}</dd></div>)}</dl>
  {general.length>0&&<ul className={s.importWarnings}>{general.map(i=><li key={i}>{t(i)}</li>)}</ul>}
  {!draft.at&&<p className={s.importWarning}>{t('Original thought time is unknown; Daily is not linked.')}</p>}
 </section>;
}
export function NotionContext({source}:{source:NotionIdeaSource}){
 const t=useJournalText(),{locale}=useLanguage(),{draft}=source,daily=draft.daily;
 const labels:Record<string,string>={support:'Support',resistance:'Resistance','sr-support':'S/R support','sr-resistance':'S/R resistance','bullish-ob':'Bullish OB','bearish-ob':'Bearish OB','bullish-fvg':'Bullish FVG','bearish-fvg':'Bearish FVG',active:'Active',unbroken:'Unbroken',fresh:'Fresh',broken:'Broken',invalidated:'Invalidated',retested:'Retested','broken-awaiting-retest':'Broken; awaiting retest'};
 return <div className={s.importContext}>
  <details><summary>{t(source.fullNote===undefined?'Source excerpt':'Full Notion note')}</summary><p>{source.title} · {journalInstrument(draft.instrument)?.label}</p><pre>{(source.fullNote??source.excerpt)||t('No source excerpt was recognized for this pair.')}</pre></details>
  {daily?<details><summary>{t('Daily at the original thought time')} · {journalDate(daily.asOf,locale)}</summary>
   {daily.scenario&&<p className={s.reviewText}>{daily.scenario}</p>}
   <ul>{daily.candles.map(c=><li key={c.frame}>{c.frame} · {c.close} · {journalDate(c.closedAt,locale)}</li>)}{daily.zones.map(z=><li key={z.id}>{z.frame} · {t(labels[z.kind]??z.kind)} · {z.low}–{z.high} · {t(labels[z.state]??z.state)}</li>)}</ul>
   <details><summary>{t('Snapshot data')}</summary><dl><dt>{t('Run ID')}</dt><dd>{daily.runId}</dd><dt>{t('Snapshot time')}</dt><dd>{daily.asOf}</dd><dt>{t('Saved at')}</dt><dd>{daily.publishedAt}</dd></dl><pre>{JSON.stringify({candles:daily.candles,zones:daily.zones},null,2)}</pre></details>
  </details>:<p className={s.helper}>{t(draft.at?'No Daily snapshot available at the note time.':'Original thought time is unknown; Daily is not linked.')}</p>}
  <details><summary>{t('Source details')}</summary><dl><dt>{t('Received')}</dt><dd>{journalDate(source.capturedAt,locale)}</dd><dt>{t('Original thought time')}</dt><dd>{draft.at?journalDate(draft.at,locale):t('Not specified')}</dd></dl></details>
 </div>;
}

export function NotionDraftList({rows}:{rows:{page:string;sourceTitle:string;capturedAt:string;draft:NotionDraftRecord;idea:{id:string;instrument_slug:string;month:string}|null;ideaName?:string|null;status?:string|null}[]}){
 const t=useJournalText(),{locale}=useLanguage();
 return <ul className={s.importList}>{rows.map(row=><li key={row.draft.id}><Link href={row.idea?journalIdeaHref(row.idea.instrument_slug,row.idea.month,row.idea.id,''):'/journal/notion?'+new URLSearchParams({page:row.page,draft:row.draft.id})}>
  <strong>{journalInstrument(row.draft.instrument)?.label??row.draft.instrument}</strong><span>{row.ideaName??row.sourceTitle}{row.status&&<><br/><small>{row.status}</small></>}</span><span className={s.importListState}>{t(row.idea?'Saved':row.draft.issues.length||!row.draft.at||!row.draft.direction?'Needs review':'Draft')}</span>
  <small>{t('Received')}: <time dateTime={row.capturedAt}>{journalDate(row.capturedAt,locale)}</time><br/>{t('Original thought time')}: {row.draft.at?<time dateTime={row.draft.at}>{journalDate(row.draft.at,locale)}</time>:t('Not specified')}</small>
 </Link></li>)}</ul>;
}
