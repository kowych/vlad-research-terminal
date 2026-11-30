'use client';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from 'next/link';
import NewsAssetTags from './NewsAssetTags';
import {useState} from 'react';
import {chronological, inTimelinePeriod, occurrenceDateLabel, occurrenceDay, occurrenceHref, selectedTimelineChannel, type TimelineChannel, type NewsOccurrence} from '@/lib/news/developments';
import styles from './NewsTimeline.module.css';

export default function NewsTimeline({occurrences, publicationId, asOf, legacy=false, caseView=false,countryView=false,readError=false}: {
 occurrences: NewsOccurrence[]; publicationId: string; asOf: string; legacy?: boolean; caseView?: boolean;countryView?:boolean;readError?:boolean;
}) {
 const {t,locale}=useLanguage();
 const [explicitChannel,setChannel]=useState<TimelineChannel|null>(caseView?'all':countryView?null:'essential');
 const [period,setPeriod]=useState<'day'|'week'|'month'|'retained'>(caseView?'retained':'week');
 const [limit,setLimit]=useState(30);
 const dated=occurrences.filter(e=>inTimelinePeriod(e,asOf,period));
 const counts={essential:dated.filter(e=>!!e.decision).length,context:dated.filter(e=>!e.decision).length,all:dated.length};
 const channel=selectedTimelineChannel(dated,explicitChannel);
 const visible=chronological(dated.filter(e=>channel==='all'||(channel==='essential'?!!e.decision:!e.decision)));
 const groups=new Map<string,NewsOccurrence[]>();
 for(const event of visible.slice(0,limit)) {const day=occurrenceDay(event)??'unknown';groups.set(day,[...(groups.get(day)??[]),event]);}
 return <section className={countryView?styles.countryTimeline:styles.section} aria-label={t("Development timeline")}>
  {!countryView&&<div className={styles.heading}><h2><I18nText>{"What changed"}</I18nText></h2><span className={styles.meta}><I18nText>{visible.length}</I18nText><I18nText>{" retained development"}</I18nText><I18nText>{visible.length===1?'':'s'}</I18nText></span></div>}
  <div className={styles.filters}>
   <div className={styles.group} role="group" aria-label={t("Development channel")}>{(['essential','context','all'] as const).map(value=><button className={styles.button} key={value} aria-pressed={channel===value} onClick={()=>{setChannel(value);setLimit(30);}}><I18nText>{value==='all'?'All':value==='essential'?'Trading':'World context'}</I18nText>{!countryView&&<> ({counts[value]})</>}</button>)}</div>
   <div className={styles.group} role="group" aria-label={t("Development period")}>{(['day','week','month','retained'] as const).map(value=><button className={styles.button} key={value} aria-pressed={period===value} onClick={()=>{setPeriod(value);setLimit(30);}}><I18nText>{value==='retained'?(countryView?'Archive':'Retained'):value[0].toUpperCase()+value.slice(1)}</I18nText></button>)}</div>
  </div>
  {period==='retained'&&!countryView&&<p className={styles.notice}><I18nText>{"Selected evidence in the retained 45-day window, including undated reports. This is not a complete case history."}</I18nText></p>}
  {[...groups].map(([day,events])=><div className={styles.dateGroup} key={day}>
   <h3><I18nText>{occurrenceDateLabel(events[0],countryView?locale:'en')}</I18nText></h3>
   {events.map(event=><Link className={styles.row} href={occurrenceHref(event,publicationId,legacy)} key={event.id}>
    <NewsAssetTags decision={event.decision}/><h4>{event.title}</h4>{event.summary&&<p>{event.summary}</p>}
    {event.decision&&<p><I18nText>{event.decision.review}</I18nText></p>}<div className={styles.rowMeta}>{!countryView&&<span><I18nText>{event.decision?'Trading context':'World context'}</I18nText></span>}<span><I18nText>{event.state[0].toUpperCase()+event.state.slice(1)}</I18nText></span><span><I18nText>{countryView?([...new Set(event.evidence.map(e=>e.source))].join(' · ')||'Saved report'):event.evidence.length?`${new Set(event.evidence.map(e=>e.sourceId)).size} publisher${new Set(event.evidence.map(e=>e.sourceId)).size===1?'':'s'} · ${event.evidence.length} report${event.evidence.length===1?'':'s'}`:'Retained source evidence'}</I18nText></span></div>
   </Link>)}
  </div>)}
  {!visible.length&&countryView&&!readError&&<p className={styles.empty}><I18nText>{!occurrences.length?'No saved news for this country yet.':channel==='essential'&&counts.context>0?'No trading reports in this period. Other reports are available under World context.':'No reports match these filters. Try another period or category.'}</I18nText></p>}
  {!visible.length&&!countryView&&<div className={styles.empty}>
   <p><I18nText>{"No "}</I18nText><I18nText>{channel==='all'?'selected':channel==='essential'?'Trading':'World context'}</I18nText><I18nText>{" developments in this view."}</I18nText></p>
   {channel==='essential'&&counts.context>0&&<button className={styles.button} onClick={()=>setChannel('context')}><I18nText>{"Show "}</I18nText><I18nText>{counts.context}</I18nText><I18nText>{" World context development"}</I18nText><I18nText>{counts.context===1?'':'s'}</I18nText></button>}
   {period!=='retained'&&occurrences.length>dated.length&&<p><I18nText>{"Older or undated evidence is available in "}</I18nText><button className={styles.button} onClick={()=>setPeriod('retained')}><I18nText>{"Retained"}</I18nText></button><I18nText>{"."}</I18nText></p>}
   {!occurrences.length&&<p><I18nText>{"Missing reports do not establish that no relevant action occurred."}</I18nText></p>}
  </div>}
  {visible.length>limit&&<button className={styles.button} onClick={()=>setLimit(n=>n+30)}><I18nText>{"Show more ("}</I18nText><I18nText>{visible.length-limit}</I18nText><I18nText>{" remaining)"}</I18nText></button>}
 </section>;
}
