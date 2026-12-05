'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {useLanguage} from '@/components/LanguageProvider';
import {monthlyOverviewHref,overviewState,newJournalIdeaHref} from '@/lib/journal/overview-navigation';
import {percentLabel} from '@/lib/journal/percent';
import {monthLabel,shiftMonth,validMonth} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {journalIdeaHref} from '@/lib/journal/idea-navigation';
import {withMonth,type DealLineData} from '@/lib/journal/deal-line';
import type {OwnerJournalPage} from '@/lib/journal/contracts';
import JournalIdeaBoard from './JournalIdeaBoard';
import JournalAccess from './JournalAccess';
import DealLine from './DealLine';
import DealStats from './DealStats';
import JournalNow from './JournalNow';
import AccountSizes from './AccountSizes';
import useJournalText from './useJournalText';
import s from './OwnerMonthlyOverview.module.css';
import line_s from './DealLine.module.css';

export default function OwnerMonthlyOverview({month,writable,notion=false}:{month:string;writable:boolean;notion?:boolean}){
 const t=useJournalText(),router=useRouter(),params=useSearchParams(),{locale}=useLanguage();
 const {filter,after,href:returnTo}=overviewState(params,month);const q='',observation='';
 useEffect(()=>{if(params.has('filter')||params.has('q')||params.has('observation'))router.replace(returnTo,{scroll:false});},[params,returnTo,router]);
 const [state,setState]=useState<{query:string;data:OwnerJournalPage|null;error:string}>({query:'',data:null,error:''}),[attempt,setAttempt]=useState(0);
 const query=new URLSearchParams({view:'owner-overview',month,filter,q,after,observation}).toString();
 useEffect(()=>{const controller=new AbortController();
  void fetch('/api/journal?'+query,{cache:'no-store',credentials:'same-origin',signal:controller.signal}).then(async r=>{const value=await r.json();if(!r.ok||value.owner!==true)throw Error(value.message??'Saved journal could not be loaded.');if(!controller.signal.aborted)setState({query,data:value,error:''});}).catch(e=>{if(!controller.signal.aborted)setState({query,data:null,error:e instanceof Error?e.message:'Saved journal could not be loaded.'});});
  return()=>controller.abort();
 },[query,attempt]);
 // A response from another filter/page is never presented as the current result.
 const data=state.data?.month===month&&state.data.filter===filter&&state.data.q===q&&(state.data.observation??'')===observation?state.data:null;
 const loading=state.query!==query||!data&&!state.error;
 // The deal line covers every month, so it loads once and independently: a failure hides only the line, never the board.
 const [line,setLine]=useState<DealLineData|null>(null),[lineSettled,setLineSettled]=useState(false);
 useEffect(()=>{const controller=new AbortController();
  void fetch('/api/journal?view=owner-deal-line',{cache:'no-store',credentials:'same-origin',signal:controller.signal}).then(async r=>{const value=await r.json();if(r.ok&&value.owner===true&&!controller.signal.aborted)setLine(value);}).catch(()=>{}).finally(()=>{if(!controller.signal.aborted)setLineSettled(true);});
  return()=>controller.abort();
 },[attempt]);
 const error=state.query===query?state.error:'';

 return <section className={s.overview} aria-label={t('Monthly idea overview')}>
  <div className={s.toolbar}><JournalAccess owner month={month}/>{(writable||notion)&&<div className={s.actions}>{notion&&<Link className={s.secondary} href="/journal/notion">{t('Notion drafts')}</Link>}{writable&&<Link className={s.primary} prefetch={false} href={newJournalIdeaHref(month,'',returnTo)}>{t('New idea')} ＋</Link>}</div>}</div>
  {/* Until the line arrives, an invisible empty copy holds its height so the month header does not jump; it never shows numbers. */}
  {!line&&!lineSettled&&<div className={line_s.hero} aria-hidden="true" style={{visibility:'hidden'}}><DealStats ideas={0} open={0} total={{resultR:null,known:0,missing:0}} locale={locale}/><DealLine marks={[]} months={[month]} month={month} curve={[]} locale={locale} href={()=>''} onSelect={()=>{}} labels={{instrument:id=>id,month:m=>m}}/></div>}
  {line&&<div className={line_s.hero}>
   <DealStats ideas={line.marks.length} open={line.open} total={line.total} locale={locale} openHref="#journal-now"/>
   <DealLine marks={line.marks} months={withMonth(line.months,month)} month={month} curve={line.curve} locale={locale}
    href={m=>journalIdeaHref(m.instrumentId,m.month,m.id,returnTo)} onSelect={m=>router.push(monthlyOverviewHref(m,filter,q,'',observation),{scroll:false})}
    labels={{instrument:id=>journalInstrument(id)?.label??id,month:m=>t(monthLabel(m))}}/>
  </div>}
  {line?.now&&<JournalNow items={line.now} locale={locale} href={i=>journalIdeaHref(i.instrumentId,i.month,i.id,returnTo)}/>}
  <header className={s.header}><div className={s.monthResultRow}><h1>{t(monthLabel(month))}</h1>{!loading&&!error&&data?.monthResult&&data.monthResult.known>0&&typeof data.monthResult.resultR==='number'&&<p className={s.monthResult}>{t('Recorded P/L')} {percentLabel(data.monthResult.resultR!)}<span> · {t('by close date, Warsaw time')}</span>{data.monthResult.missing>0&&<span> · {t('Incomplete records')}</span>}</p>}</div></header>
  <nav className={s.period} aria-label={t('Journal months')}>{[-1,1].map(d=>{const next=shiftMonth(month,d);return validMonth(next)?<Link key={d} href={monthlyOverviewHref(next,filter,q,'',observation)} scroll={false}>{t(d<0?'Previous month':'Next month')} {d<0?'←':'→'}</Link>:null;})}</nav>
  <div className={s.list} aria-busy={loading}>
   {loading?<p role="status">{t('Loading saved journal…')}</p>:error?<p role="alert">{t(error)} <button type="button" onClick={()=>{setState({query:'',data:null,error:''});setAttempt(n=>n+1);}}>{t('Retry loading')}</button> {after&&<Link href={monthlyOverviewHref(month,filter,q,'',observation)}>{t('First page')}</Link>}</p>:data&&<>
    {!data.total&&<div className={s.empty}><h2>{t(filter||q||observation?'No ideas match these filters.':'No ideas this month.')}</h2>{(filter||q||observation)&&<Link href={monthlyOverviewHref(month)}>{t('Clear filters')}</Link>}</div>}
    <JournalIdeaBoard data={data} month={month} returnTo={returnTo} locale={locale} t={t}/>
    <nav className={s.pagination} aria-label={t('Idea pages')}>{Object.entries(data.groupTotals).some(([g,n])=>n>0&&!data.ideas.some(i=>i.group===g))&&<p>{t('More ideas on other pages')}</p>}{after&&<Link href={monthlyOverviewHref(month,filter,q,'',observation)}>{t('First page')}</Link>}{data.next&&<Link href={monthlyOverviewHref(month,filter,q,data.next,observation)}>{t('Next page')} →</Link>}</nav>
   </>}
  </div>
  {/* I-20: the old dashboard archive stays reachable, below the month, out of the panel's first row. */}
  {writable&&<AccountSizes t={t} onSaved={()=>setAttempt(n=>n+1)}/>}
  <p className={s.archive}><Link href={'/journal/archive?returnTo='+encodeURIComponent(returnTo)}>{t('Archive')}</Link></p>
 </section>;
}
