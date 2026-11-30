'use client';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from 'next/link';
import {useEffect,useState} from 'react';
import {chronological, occurrenceDateLabel, type CountryDevelopments as Data} from '@/lib/news/developments';
import NewsTimeline from './NewsTimeline';
import styles from './NewsTimeline.module.css';

export default function CountryDevelopments({country,initial,owner=false}:{country:string;initial:Data;owner?:boolean}) {
 const {t,locale}=useLanguage();
 const [data,setData]=useState(initial);
 const [error,setError]=useState(false);
 useEffect(()=>{
  let active=true,pending=false;const controller=new AbortController();
  const refresh=async()=>{
   if(pending||document.visibilityState==='hidden')return;pending=true;
   try {
    const response=await fetch(`/api/news/countries/${country.toLowerCase()}`,{cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error();const next=await response.json() as Data;
    if(active){setData(next);setError(false);}
   }catch{if(active)setError(true);}finally{pending=false;}
  };
  void refresh();const timer=setInterval(()=>void refresh(),60000);
  return()=>{active=false;controller.abort();clearInterval(timer);};
 },[country]);
 const date=(stamp:string)=>new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(stamp));
 const sources=data.sources??[];
 const sourceStatus=!sources.length?'Source coverage not confirmed':sources.some(s=>s.status==='outdated')?'Sources need checking':sources.every(s=>s.status==='current')?'Sources checked':'Some sources need attention';
 return <section className={styles.countrySection} aria-label={t('Country news')}>
  <header className={styles.countryHeading}>
   <h2><I18nText>{'NEWS'}</I18nText></h2>
   <div className={styles.countryActions}><Link href={`/macro/world?country=${country.toUpperCase()}`}><I18nText>{'World context →'}</I18nText></Link>{owner&&<Link href="/daily"><I18nText>{'Update in Daily →'}</I18nText></Link>}</div>
  </header>
  <div className={styles.countryStatus}>
   <p>{data.asOf?<><I18nText>{'Saved'}</I18nText>{' '}<time dateTime={data.asOf}>{date(data.asOf)}</time>{' · Europe/Warsaw'}</>:<I18nText>{'No saved publication'}</I18nText>}</p>
   <details><summary><I18nText>{sourceStatus}</I18nText></summary>
    <p><I18nText>{'Source checks and saved news have separate dates. Opening this page does not collect news.'}</I18nText></p>
    <ul>{sources.map(s=><li key={s.name}><strong>{s.name}</strong>{' · '}<I18nText>{({current:'Checked',outdated:'Check overdue',attention:'Needs attention',pending:'Not checked'})[s.status]}</I18nText>{s.checkedAt&&<>{' · '}<time dateTime={s.checkedAt}>{date(s.checkedAt)}</time></>}{s.httpStatus&&<>{' · HTTP '}{s.httpStatus}</>}{s.excludedItems>0&&<>{' · '}<I18nText>{'Excluded by validation'}</I18nText>{': '}{s.excludedItems}</>}</li>)}</ul>
    <p><I18nText>{'Only saved reports linked to this country are shown. Trading requires a confirmed asset link; other relevant reports remain in World context.'}</I18nText></p>
    <p><I18nText>{'The archive covers selected reports from the last 45 days, not a complete news history.'}</I18nText></p>
    {data.truncated&&<p><I18nText>{'The retained selection is incomplete.'}</I18nText></p>}
   </details>
  </div>
  {error&&<p className={styles.notice} role="status"><I18nText>{'Saved news could not be checked. Showing the last available view.'}</I18nText></p>}
  {data.publicationId?<NewsTimeline countryView readError={error} occurrences={data.occurrences} publicationId={data.publicationId} asOf={data.asOf!} legacy={data.legacy}/>:!error&&<p className={styles.empty}><I18nText>{'No saved news for this country yet.'}</I18nText></p>}
  {data.cases.length>0&&<details className={styles.details}><summary><I18nText>{"World context · continuing cases"}</I18nText></summary><section aria-label={t("Active cases")}><h2 className={styles.meta}><I18nText>{"Active cases"}</I18nText></h2><div className={styles.cases}>{data.cases.map(record=>{
   const events=chronological(data.occurrences.filter(e=>e.caseSlugs.includes(record.slug)));
   return <Link className={styles.case} href={`/macro/cases/${record.slug}?publication=${data.publicationId}`} key={record.id}><strong>{record.title}</strong><p>{events[0]?occurrenceDateLabel(events[0],locale):''}</p></Link>;
  })}</div></section></details>}
 </section>;
}
