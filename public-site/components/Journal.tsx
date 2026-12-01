'use client';
import {useMemo} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import MonthlyJournal from '@/components/journal/MonthlyJournal';
import JournalIdeaBoard from '@/components/journal/JournalIdeaBoard';
import DealLine from '@/components/journal/DealLine';
import DealStats from '@/components/journal/DealStats';
import useJournalText from '@/components/journal/useJournalText';
import {useLanguage} from '@/components/LanguageProvider';
import {validMonth,monthLabel} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {publicJournalPage,publicJournalMonthHref,publicJournalIdeas} from '@/lib/public-site/journal-overview';
import {dealLineData} from '@/lib/journal/deal-line';
import {recordedRLabel} from '@/lib/journal/results';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
import s from '@/components/journal/OwnerMonthlyOverview.module.css';

export default function PublicJournal({data}:{data:Pick<PublicSnapshot,'asOf'|'month'|'journal'>}){
 const params=useSearchParams(),router=useRouter(),{locale}=useLanguage(),t=useJournalText(),month=params.get('month')??data.month,instrument=params.get('instrument');
 // Public ideas only (allowlisted snapshot); the line, its months and the totals come from the same list.
 const line=useMemo(()=>dealLineData(publicJournalIdeas(data.journal),data.month),[data]);
 if(!validMonth(month)||(instrument&&!journalInstrument(instrument)))return <section className="page-shell"><p>{t('Choose a valid instrument and month.')}</p><Link href="/journal">{t('Trading Journal')}</Link></section>;
 if(instrument){const view=data.journal.views[instrument+'|'+month]??{journal:null,ideas:[],versions:{},instruments:[]};return <section className="page-shell"><MonthlyJournal key={instrument+month} initialMonth={month} instrumentId={instrument} initial={view} owner={false} writable={false} publicViews={data.journal.views} publicPath="/journal"/></section>;}
 const page=publicJournalPage(data,month,params.get('after')),offset=page.next?Number(page.next)-50:Math.max(0,page.total-page.ideas.length),returnTo=publicJournalMonthHref(month,offset);
 const ideaHref=(m:{instrumentId:string;month:string;id:string})=>'/journal?'+new URLSearchParams({instrument:m.instrumentId,month:m.month,idea:m.id})+'#idea-'+m.id;
 return <section className="page-shell"><section id="journal-board" className={s.overview} aria-label={t('Monthly idea overview')}>
  <header className={s.header}><div className={s.headerTop}><p className={s.eyebrow}>{locale==='en'?'Trading journal':'Торговый журнал'}</p></div><div className={s.monthResultRow}><h1>{t(monthLabel(month))}</h1>{page.monthResult!.known>0&&<p className={s.monthResult}>{t('Recorded P/L')} {recordedRLabel(page.monthResult!.resultR!)}{page.monthResult!.missing>0&&<span> · {t('Incomplete records')}</span>}</p>}</div></header>
  <JournalIdeaBoard data={page} month={month} returnTo={returnTo} locale={locale} t={t}/>
  <nav className={s.pagination} aria-label={t('Idea pages')}>{Object.entries(page.groupTotals).some(([g,n])=>n>0&&!page.ideas.some(i=>i.group===g))&&<p>{t('More ideas on other pages')}</p>}{offset>0&&<Link href={publicJournalMonthHref(month)}>{t('First page')}</Link>}{page.next&&<Link href={publicJournalMonthHref(month,Number(page.next))}>{t('Next page')} →</Link>}</nav>
  <DealLine boardId="journal-board" marks={line.marks} months={line.months} month={month} locale={locale} href={ideaHref} onSelect={m=>router.push(publicJournalMonthHref(m),{scroll:false})}
   labels={{instrument:id=>journalInstrument(id)?.label??id,month:m=>t(monthLabel(m))}}/>
  <DealStats ideas={line.marks.length} months={line.months.length} withEntries={line.withEntries} total={line.total} locale={locale}/>
 </section></section>;
}
