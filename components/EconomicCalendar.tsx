"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from 'react';
import type {SharedCalendar} from '@/lib/calendar/service.server';
import {CALENDAR_ZONE,calendarDayClosed,calendarRange,impactLevel,localDay} from '@/lib/calendar/view';
import styles from './EconomicCalendar.module.css';
import {hasCurrentSchedule} from '@/lib/calendar/schedule';
import SectionToolbar from './SectionToolbar';
export default function EconomicCalendar({currency,version=0,embedded=false,initial,publicSnapshot=false}:{currency?:string;version?:number;embedded?:boolean;initial?:SharedCalendar;publicSnapshot?:boolean}) {
 const {t}=useLanguage();
 const [refreshState,setRefreshState]=useState<{status:string;enabled:boolean;cooling:boolean;nextAllowedAt:string|null;errorCode:string|null;resultsErrorCode:string|null}>();
 const [requesting,setRequesting]=useState(false);const [refreshError,setRefreshError]=useState(false);
 const [refreshVersion,setRefreshVersion]=useState(0);const inFlight=useRef(false);
 const [data,setData]=useState<SharedCalendar|undefined>(initial);const [error,setError]=useState(false);
 const [period,setPeriod]=useState<'day'|'week'|'month'>('week');const [moving,setMoving]=useState(true);
 const [selected,setSelected]=useState('all');const [dayOverrides,setDayOverrides]=useState<Map<string,boolean>>(new Map());
 useEffect(()=>{
  if(publicSnapshot)return;
  let active=true,useInitial=!!initial&&version===0&&refreshVersion===0;let timer:ReturnType<typeof setTimeout>;const controller=new AbortController();
  async function poll(){let busy=false;
   try{const saved=useInitial;useInitial=false;const [r,status]=await Promise.all([saved?null:fetch('/api/calendar',{signal:controller.signal,cache:'no-store'}),fetch('/api/calendar/refresh',{signal:controller.signal,cache:'no-store'})]);
    if(r&&!r.ok)throw Error();const next=r?await r.json() as SharedCalendar:initial;
    if(active&&next){setData(next);setError(false);}
    if(status.ok){const state=await status.json();busy=['queued','running'].includes(state.status);if(active)setRefreshState(state);}
   }catch{if(active)setError(true);}
   finally{if(active)timer=setTimeout(()=>void poll(),busy?3000:60000);}
  }
  void poll();return()=>{active=false;controller.abort();clearTimeout(timer);};
 },[version,refreshVersion,initial,publicSnapshot]);
 async function refresh(){
  if(inFlight.current)return;inFlight.current=true;setRequesting(true);setRefreshError(false);
  try{const response=await fetch('/api/calendar/refresh',{method:'POST'});const next=await response.json();if(!response.ok)throw Error();setRefreshState(next);setRefreshVersion(v=>v+1);}
  catch{setRefreshError(true);}finally{inFlight.current=false;setRequesting(false);}
 }
 const busy=!!refreshState&&['queued','running'].includes(refreshState.status);
 const cooling=refreshState?.cooling===true;
 const days=useMemo(()=>{
  if(!data)return [];const range=calendarRange(new Date(data.asOf),period);
  const events=data.events.filter(e=>e.providerTimestamp>=range.from&&e.providerTimestamp<range.to&&(!currency||e.currency===currency)&& (selected==='all'||e.currency===selected)&&(!moving||impactLevel(e.impact)>=2))
   .sort((a,b)=>a.providerTimestamp.localeCompare(b.providerTimestamp)||impactLevel(b.impact)-impactLevel(a.impact)||a.title.localeCompare(b.title));
  const groups=new Map<string,typeof events>();for(const event of events){const day=localDay(event.providerTimestamp);groups.set(day,[...(groups.get(day)??[]),event]);}return [...groups];
 },[data,period,moving,selected,currency]);
 const isClosed=(day:string)=>calendarDayClosed(day,data?.asOf??new Date(),dayOverrides.get(day));
 const count=days.reduce((sum,[,events])=>sum+events.length,0);
 const oldWeek=!publicSnapshot&&!!data&&!hasCurrentSchedule(data.coverage.scheduleWeeks??[],data.asOf);
 return <section className={`${styles.calendar} economic-calendar`} aria-label={t("Economic calendar")}>
  <SectionToolbar title={embedded?undefined:'ECONOMIC CALENDAR'} controlActions={publicSnapshot?undefined:
   <button type="button" onClick={refresh} disabled={!refreshState?.enabled||requesting||busy||cooling} title={t(cooling&&!busy?'Calendar checks are limited to once per hour; provider failures may extend the wait.':undefined)}><I18nText>{requesting||busy?'Updating calendar…':cooling?'Refresh on cooldown':'Refresh calendar'}</I18nText></button>
  } meta={<span><I18nText>{data?`${count} EVENTS · ${period.toUpperCase()}`:'LOADING'}</I18nText></span>}>
   <div role="group" aria-label={t('Calendar period')}>{(['day','week','month'] as const).map(p=><button type="button" key={p} onClick={()=>setPeriod(p)} aria-pressed={period===p}><I18nText>{p.toUpperCase()}</I18nText></button>)}</div>
   <div role="group" aria-label={t('Calendar impact')}><button type="button" onClick={()=>setMoving(false)} aria-pressed={!moving}><I18nText>{"ALL EVENTS"}</I18nText></button><button type="button" onClick={()=>setMoving(true)} aria-pressed={moving}><I18nText>{"MARKET MOVING"}</I18nText></button></div>
   {!currency&&<label className={styles.currencyFilter}><span><I18nText>{"CURRENCY"}</I18nText></span><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="all"><I18nText>{"ALL CURRENCIES"}</I18nText></option>{['USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD','CNY'].map(c=><option key={c} value={c}><I18nText>{c.toUpperCase()}</I18nText></option>)}</select></label>}
  </SectionToolbar>
  {(refreshError||refreshState?.status==='failed')&&<p className={styles.notice} role="status"><I18nText>{"Calendar refresh unavailable. Saved events are retained."}</I18nText></p>}
  {refreshState?.resultsErrorCode&&<p className={styles.notice} role="status"><I18nText>{"Release results update unavailable. Saved values are retained."}</I18nText></p>}
  {error&&<p className={styles.notice}><I18nText>{"Calendar update unavailable. Showing the last loaded data."}</I18nText></p>}
  {oldWeek&&<p className={styles.notice}><I18nText>{"Current week is not loaded."}</I18nText></p>}
  {data?.hasMore&&<p className={styles.notice}><I18nText>{"Some archived events exceed the read limit."}</I18nText></p>}
  {data&&!count&&<p className={styles.notice}><I18nText>{publicSnapshot?"No demonstration events match these filters.":"No saved events match this period and filter. Coverage is limited to the archived FF export."}</I18nText></p>}
  {days.map(([day,events])=><section key={day}><button className={styles.day} aria-expanded={!isClosed(day)} onClick={()=>setDayOverrides(previous=>{const next=new Map(previous);next.set(day,!calendarDayClosed(day,data?.asOf??new Date(),previous.get(day)));return next;})}><span><I18nText>{new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB',{timeZone:CALENDAR_ZONE,weekday:'short',day:'2-digit',month:'short'}).toUpperCase()}</I18nText></span><span><I18nText>{`${events.length} EVENTS`}</I18nText>{" · "}<I18nText>{isClosed(day)?'+':'−'}</I18nText></span></button>{!isClosed(day)&&events.map(e=><div className={styles.row} key={e.occurrenceId} data-occurrence-id={e.occurrenceId} data-revision-id={e.revisionId}>
   <span className={styles.dots} role="img" aria-label={t(`${e.impact} impact`)} title={t(`${e.impact} impact`)}>{[1,2,3].map(n=><i key={n} className={n<=impactLevel(e.impact)?styles.filled:undefined}/>)}</span>
   <strong className={styles.currency}><I18nText>{e.currency.toUpperCase()}</I18nText></strong><time className={styles.time} title={t(publicSnapshot?"Synthetic demonstration":"Time from FF export; not verified")}><I18nText>{new Date(e.providerTimestamp).toLocaleTimeString('en-GB',{timeZone:CALENDAR_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</I18nText><small><I18nText>{"EST."}</I18nText></small></time>
   <div className={styles.event}><Link href={`/calendar/${e.occurrenceId}`}><I18nText>{e.title}</I18nText></Link><small><I18nText>{"Actual "}</I18nText>{e.result?<a href={e.result.sourceUrl} target="_blank" rel="noreferrer" title={t(publicSnapshot?"Synthetic demonstration":"Reported by Forex Factory")}><I18nText>{e.actual}</I18nText></a>:e.actual??'—'}<I18nText>{" · "}</I18nText><span title={t(e.result?.forecastQuality==='post-release-report'?'Forecast reported after release; no earlier saved expectation':e.result?'Expectation saved before scheduled release':undefined)}><I18nText>{"Forecast "}</I18nText><I18nText>{e.forecast??'—'}</I18nText></span><I18nText>{" · Previous "}</I18nText><I18nText>{e.previous??'—'}</I18nText>{e.result?.revisedPrevious&&<span title={t(`Previously reported: ${e.result.reportedPrevious??'unknown'}`)}><I18nText>{" (revised)"}</I18nText></span>}</small></div>
  </div>)}</section>)}
 </section>;
}
