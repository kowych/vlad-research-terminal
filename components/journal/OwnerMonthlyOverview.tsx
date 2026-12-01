'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {useLanguage} from '@/components/LanguageProvider';
import {monthlyOverviewHref,overviewState,newJournalIdeaHref} from '@/lib/journal/overview-navigation';
import {recordedRLabel} from '@/lib/journal/results';
import {monthLabel} from '@/lib/journal/model';
import {journalInstrument} from '@/lib/journal/instruments';
import {journalIdeaHref} from '@/lib/journal/idea-navigation';
import type {DealLineData} from '@/lib/journal/deal-line';
import type {OwnerJournalPage} from '@/lib/journal/contracts';
import JournalIdeaBoard from './JournalIdeaBoard';
import DealLine from './DealLine';
import DealStats from './DealStats';
import useJournalText from './useJournalText';
import s from './OwnerMonthlyOverview.module.css';

export default function OwnerMonthlyOverview({month,writable}:{month:string;writable:boolean}){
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
 const [line,setLine]=useState<DealLineData|null>(null);
 useEffect(()=>{const controller=new AbortController();
  void fetch('/api/journal?view=owner-deal-line',{cache:'no-store',credentials:'same-origin',signal:controller.signal}).then(async r=>{const value=await r.json();if(r.ok&&value.owner===true&&!controller.signal.aborted)setLine(value);}).catch(()=>{});
  return()=>controller.abort();
 },[attempt]);
 const error=state.query===query?state.error:'';

 return <section id="journal-board" className={s.overview} aria-label={t('Monthly idea overview')}>
  <header className={s.header}><div className={s.headerTop}><p className={s.eyebrow}>{locale==='en'?'Trading journal':'Торговый журнал'}</p>{writable&&<Link className={s.primary} prefetch={false} href={newJournalIdeaHref(month,'',returnTo)}>{t('New idea')} ＋</Link>}</div><div className={s.monthResultRow}><h1>{t(monthLabel(month))}</h1>{!loading&&!error&&data?.monthResult&&data.monthResult.known>0&&typeof data.monthResult.resultR==='number'&&<p className={s.monthResult}>{t('Recorded P/L')} {recordedRLabel(data.monthResult.resultR!)}{data.monthResult.missing>0&&<span> · {t('Incomplete records')}</span>}</p>}</div></header>
  <div className={s.list} aria-busy={loading}>
   {loading?<p role="status">{t('Loading saved journal…')}</p>:error?<p role="alert">{t(error)} <button type="button" onClick={()=>{setState({query:'',data:null,error:''});setAttempt(n=>n+1);}}>{t('Retry loading')}</button> {after&&<Link href={monthlyOverviewHref(month,filter,q,'',observation)}>{t('First page')}</Link>}</p>:data&&<>
    {!data.total&&<div className={s.empty}><h2>{t(filter||q||observation?'No ideas match these filters.':'No ideas this month.')}</h2>{(filter||q||observation)&&<Link href={monthlyOverviewHref(month)}>{t('Clear filters')}</Link>}</div>}
    <JournalIdeaBoard data={data} month={month} returnTo={returnTo} locale={locale} t={t}/>
    <nav className={s.pagination} aria-label={t('Idea pages')}>{Object.entries(data.groupTotals).some(([g,n])=>n>0&&!data.ideas.some(i=>i.group===g))&&<p>{t('More ideas on other pages')}</p>}{after&&<Link href={monthlyOverviewHref(month,filter,q,'',observation)}>{t('First page')}</Link>}{data.next&&<Link href={monthlyOverviewHref(month,filter,q,data.next,observation)}>{t('Next page')} →</Link>}</nav>
   </>}
  </div>
  {line&&<>
   <DealLine boardId="journal-board" marks={line.marks} months={line.months.includes(month)?line.months:[...line.months,month].sort()} month={month} locale={locale}
    href={m=>journalIdeaHref(m.instrumentId,m.month,m.id,returnTo)} onSelect={m=>router.push(monthlyOverviewHref(m,filter,q,'',observation),{scroll:false})}
    labels={{instrument:id=>journalInstrument(id)?.label??id,month:m=>t(monthLabel(m))}}/>
   <DealStats ideas={line.marks.length} months={line.months.length} withEntries={line.withEntries} total={line.total} locale={locale}/>
  </>}
 </section>;
}
