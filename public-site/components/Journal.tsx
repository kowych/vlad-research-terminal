'use client';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import MonthlyJournal from '@/components/journal/MonthlyJournal';
import JournalIdeaBoard from '@/components/journal/JournalIdeaBoard';
import useJournalText from '@/components/journal/useJournalText';
import {useLanguage} from '@/components/LanguageProvider';
import {validMonth,monthLabel,shiftMonth} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {publicJournalPage,publicJournalMonthHref} from '@/lib/public-site/journal-overview';
import {recordedRLabel} from '@/lib/journal/results';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
import s from '@/components/journal/OwnerMonthlyOverview.module.css';
import JournalIntro from './JournalIntro';
import intro from './journal-intro.module.css';

export default function PublicJournal({data}:{data:Pick<PublicSnapshot,'asOf'|'month'|'journal'>}){
 const params=useSearchParams(),{locale}=useLanguage(),t=useJournalText(),month=params.get('month')??data.month,instrument=params.get('instrument');
 if(!validMonth(month)||(instrument&&!journalInstrument(instrument)))return <section className="page-shell"><p>{t('Choose a valid instrument and month.')}</p><Link href="/journal">{t('Trading Journal')}</Link></section>;
 if(instrument){const view=data.journal.views[instrument+'|'+month]??{journal:null,ideas:[],versions:{},instruments:[]};return <section className="page-shell"><MonthlyJournal key={instrument+month} initialMonth={month} instrumentId={instrument} initial={view} owner={false} writable={false} publicViews={data.journal.views} publicPath="/journal"/></section>;}
 const page=publicJournalPage(data,month,params.get('after')),offset=page.next?Number(page.next)-50:Math.max(0,page.total-page.ideas.length),returnTo=publicJournalMonthHref(month,offset);
 return <section className="page-shell"><p className={intro.eyebrow}>{locale==='en'?'Trading journal':'Торговый журнал'}</p><JournalIntro data={data}/><section className={s.overview} aria-label={t('Monthly idea overview')}>
  <header className={s.header}><div className={s.monthResultRow}><h1>{t(monthLabel(month))}</h1>{page.monthResult!.known>0&&<p className={s.monthResult}>{t('Recorded P/L')} {recordedRLabel(page.monthResult!.resultR!)}{page.monthResult!.missing>0&&<span> · {t('Incomplete records')}</span>}</p>}</div></header>
  {/* Only months that have published ideas; an empty month is a dead end for visitors. */}
  <nav className={s.period} aria-label={t('Journal months')}>{[-1,1].map(d=>{const next=shiftMonth(month,d);return validMonth(next)&&data.journal.overviews[next]?<Link key={d} href={publicJournalMonthHref(next)}>{t(d<0?'Previous month':'Next month')} {d<0?'←':'→'}</Link>:<span key={d}/>;})}</nav>
  <JournalIdeaBoard data={page} month={month} returnTo={returnTo} locale={locale} t={t}/>
  <nav className={s.pagination} aria-label={t('Idea pages')}>{Object.entries(page.groupTotals).some(([g,n])=>n>0&&!page.ideas.some(i=>i.group===g))&&<p>{t('More ideas on other pages')}</p>}{offset>0&&<Link href={publicJournalMonthHref(month)}>{t('First page')}</Link>}{page.next&&<Link href={publicJournalMonthHref(month,Number(page.next))}>{t('Next page')} →</Link>}</nav>
 </section></section>;
}
