import Link from 'next/link';
import type {OwnerJournalPage} from '@/lib/journal/contracts';
import {journalInstrument} from '@/lib/journal/instruments';
import {journalIdeaHref} from '@/lib/journal/idea-navigation';
import {recordedRLabel} from '@/lib/journal/results';
import {overviewSavedDate} from '@/lib/journal/overview-presentation';
import {AuthorCopy} from './AuthorContent';
import s from './OwnerMonthlyOverview.module.css';

export default function JournalIdeaBoard({data,month,returnTo,locale,t}:{data:Pick<OwnerJournalPage,'ideas'|'groupTotals'>;month:string;returnTo:string;locale:'ru'|'en';t:(text:string)=>string}){
 return <div className={s.board}>{(['observing','open','closed'] as const).map(group=>{
  const ideas=data.ideas.filter(i=>i.group===group),label={open:'Open',observing:'Observing',closed:'Closed'}[group];
  return <section key={group} className={s.column} aria-labelledby={'journal-group-'+group} data-journal-group={group}>
   <h2 id={'journal-group-'+group} className={s.groupTitle}>{t(label)} <span>{data.groupTotals[group]}</span></h2>
   {ideas.map(i=><article className={s.row} key={i.id}>
    <div className={s.meta}><span>{journalInstrument(i.instrumentId)?.label??i.instrumentId}</span><span>{i.direction}</span>{group==='closed'&&i.entryCount>0&&typeof i.resultR==='number'&&<span className={s.recordedResult}>P/L {recordedRLabel(i.resultR)}</span>}</div>
    <h3><Link prefetch={false} href={journalIdeaHref(i.instrumentId,month,i.id,returnTo)}><AuthorCopy record={i} text={i.title} name="title" english={locale==='en'} heading/></Link></h3>
    
    <div className={s.rowFooter}>{i.savedAt&&<time dateTime={i.savedAt}>{overviewSavedDate(i.savedAt,locale)}</time>}<span>{t('Entries')}: {i.entryCount} · {t('Updates')}: {i.updateCount}</span></div>
   </article>)}
  </section>;
 })}</div>;
}
