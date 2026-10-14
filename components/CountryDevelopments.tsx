'use client';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from 'next/link';
import {useEffect,useState} from 'react';
import {chronological, occurrenceDateLabel, type CountryDevelopments as Data} from '@/lib/news/developments';
import NewsTimeline from './NewsTimeline';
import NewsRefresh from './NewsRefresh';
import styles from './NewsTimeline.module.css';

export default function CountryDevelopments({country,initial}:{country:string;initial:Data}) {
 const {t}=useLanguage();
 const [data,setData]=useState(initial);
 const [error,setError]=useState(false);
 const [refreshVersion,setRefreshVersion]=useState(0);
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
 },[country,refreshVersion]);
 return <div className={styles.section}>
  <NewsRefresh onComplete={()=>setRefreshVersion(v=>v+1)} />
  <p className={styles.meta}><I18nText>{"Selected retained evidence"}</I18nText><I18nText>{data.asOf?` · As of ${new Date(data.asOf).toLocaleDateString('en-GB',{timeZone:'Europe/Warsaw'})}`:''}</I18nText><I18nText>{data.coverage==='stale'?' · Source checks are outdated':''}</I18nText></p>
  {error&&<p className={styles.notice}><I18nText>{"Update unavailable. Showing the last saved view."}</I18nText></p>}
  {data.truncated&&<p className={styles.notice}><I18nText>{"The retained selection is incomplete."}</I18nText></p>}
  <p className={styles.notice}><Link href={`/macro/world?country=${country.toUpperCase()}`}><I18nText>{"World context for this country →"}</I18nText></Link></p>
  {data.cases.length>0&&<details className={styles.details}><summary><I18nText>{"World context · continuing cases"}</I18nText></summary><section aria-label={t("Active cases")}><h2 className={styles.meta}><I18nText>{"Active cases"}</I18nText></h2><div className={styles.cases}>{data.cases.map(record=>{
   const events=chronological(data.occurrences.filter(e=>e.caseSlugs.includes(record.slug)));
   return <Link className={styles.case} href={`/macro/cases/${record.slug}?publication=${data.publicationId}`} key={record.id}><strong>{record.title}</strong><p><I18nText>{events.length}</I18nText><I18nText>{" selected development"}</I18nText><I18nText>{events.length===1?'':'s'}</I18nText><I18nText>{events[0]?` · ${occurrenceDateLabel(events[0])}`:''}</I18nText></p><p><I18nText>{"Limited retained coverage"}</I18nText></p></Link>;
  })}</div></section></details>}
  {data.publicationId?<NewsTimeline occurrences={data.occurrences} publicationId={data.publicationId} asOf={data.asOf!} legacy={data.legacy}/>:<p className={styles.empty}><I18nText>{"No retained news publication is available for this country."}</I18nText></p>}
 </div>;
}
