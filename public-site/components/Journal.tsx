'use client';
import {useMemo} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import MonthlyJournal from '@/components/journal/MonthlyJournal';
import JournalIdeaBoard from '@/components/journal/JournalIdeaBoard';
import DealLine from '@/components/journal/DealLine';
import DealStats from '@/components/journal/DealStats';
import JournalNow from '@/components/journal/JournalNow';
import useJournalText from '@/components/journal/useJournalText';
import {useLanguage} from '@/components/LanguageProvider';
import {validMonth,monthLabel,shiftMonth} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {publicJournalPage,publicJournalMonthHref,publicJournalIdeas} from '@/lib/public-site/journal-overview';
import {dealLineData,withMonth} from '@/lib/journal/deal-line';
import {recordedRLabel} from '@/lib/journal/results';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
import s from '@/components/journal/OwnerMonthlyOverview.module.css';
import hero from '@/components/journal/DealLine.module.css';

export default function PublicJournal({data}:{data:Pick<PublicSnapshot,'asOf'|'month'|'journal'>}){
 const params=useSearchParams(),router=useRouter(),{locale}=useLanguage(),t=useJournalText(),month=params.get('month')??data.month,instrument=params.get('instrument');
 // Public ideas only (allowlisted snapshot); the line, its months and the totals come from the same list.
 const line=useMemo(()=>dealLineData(publicJournalIdeas(data.journal),data.month),[data]);
 if(!validMonth(month)||(instrument&&!journalInstrument(instrument)))return <section className="page-shell"><p>{t('Choose a valid instrument and month.')}</p><Link href="/journal">{t('Trading Journal')}</Link></section>;
 if(instrument){const view=data.journal.views[instrument+'|'+month]??{journal:null,ideas:[],versions:{},instruments:[]};return <section className="page-shell"><MonthlyJournal key={instrument+month} initialMonth={month} instrumentId={instrument} initial={view} owner={false} writable={false} publicViews={data.journal.views} publicPath="/journal"/></section>;}
 const page=publicJournalPage(data,month,params.get('after')),offset=page.next?Number(page.next)-50:Math.max(0,page.total-page.ideas.length),returnTo=publicJournalMonthHref(month,offset);
 const ideaHref=(m:{instrumentId:string;month:string;id:string})=>'/journal?'+new URLSearchParams({instrument:m.instrumentId,month:m.month,idea:m.id})+'#idea-'+m.id;
 return <section className="page-shell"><section className={s.overview} aria-label={t('Monthly idea overview')}>
  <div className={hero.hero}>
   <DealStats ideas={line.marks.length} open={line.open} total={line.total} locale={locale} openHref="#journal-now"/>
   <DealLine marks={line.marks} months={withMonth(line.months,month)} month={month} curve={line.curve} locale={locale} href={ideaHref} onSelect={m=>router.push(publicJournalMonthHref(m),{scroll:false})}
    labels={{instrument:id=>journalInstrument(id)?.label??id,month:m=>t(monthLabel(m))}}/>
  </div>
  <JournalNow items={line.now} locale={locale} href={i=>ideaHref(i)}/>
  <header className={s.header}><div className={s.monthResultRow}><h1>{t(monthLabel(month))}</h1>{page.monthResult!.known>0&&<p className={s.monthResult}>{t('Recorded P/L')} {recordedRLabel(page.monthResult!.resultR!)}<span> · {t('by close date, Warsaw time')}</span>{page.monthResult!.missing>0&&<span> · {t('Incomplete records')}</span>}</p>}</div></header>
  <nav className={s.period} aria-label={t('Journal months')}>{[-1,1].map(d=>{const next=shiftMonth(month,d);return validMonth(next)?<Link key={d} href={publicJournalMonthHref(next)} scroll={false}>{t(d<0?'Previous month':'Next month')} {d<0?'←':'→'}</Link>:null;})}</nav>
  <JournalIdeaBoard data={page} month={month} returnTo={returnTo} locale={locale} t={t}/>
  <nav className={s.pagination} aria-label={t('Idea pages')}>{Object.entries(page.groupTotals).some(([g,n])=>n>0&&!page.ideas.some(i=>i.group===g))&&<p>{t('More ideas on other pages')}</p>}{offset>0&&<Link href={publicJournalMonthHref(month)}>{t('First page')}</Link>}{page.next&&<Link href={publicJournalMonthHref(month,Number(page.next))}>{t('Next page')} →</Link>}</nav>
 </section></section>;
}
