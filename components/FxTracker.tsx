"use client";
import {dailyMarkets,type DailyMarket} from '@/lib/fx-tracker/daily-markets';
import {poiTag} from '@/lib/market/price-location';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import {technicalReasons} from '@/lib/fx-tracker/presentation';
import NewsReasons,{SharedHeadlines} from './NewsReasons';
import {MacroAssessmentLinks} from './MacroAssessment';
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {AssessedTrackerSnapshot} from "@/lib/market/context-contract";
import type { TrackerJob } from "@/lib/fx-tracker/types";
import { PATTERN_PROBS } from "@/lib/fx-tracker/patterns";
import styles from "./FxTracker.module.css";
import CalendarReasons from "./CalendarReasons";
import {dailyRiskLabel,visibleDailyRisk} from '@/lib/market/daily-risk';
const riskTime=(date:string,locale:string)=>new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(date));
import EconomicCalendar from "./EconomicCalendar";
import {availableMarketFilters, matchesMarketFilter, stateLabel, type MarketFilter} from "@/lib/fx-tracker/presentation";
const active=(job:TrackerJob|null)=>!!job && ['queued','running'].includes(job.status);
function Card({row,snapshot,expanded,onExpanded,now}:{row:DailyMarket;snapshot:AssessedTrackerSnapshot;expanded:boolean;onExpanded:(open:boolean)=>void;now:string}) {
 const {t,locale}=useLanguage();
 const {card,poi,point,instrumentId,symbol}=row;
 const pattern=card?.pattern?PATTERN_PROBS[card.pattern]:null;
 const market=snapshot.markets.find(m=>m.instrumentId===instrumentId);
 const dependencies=snapshot.markets.filter(m=>['EUR/USD','USD/JPY','GBP/USD','USD/CAD','USD/CHF'].includes(m.instrument));
 const stale=market ? market.status!=='fresh' : dependencies.some(m=>m.status!=='fresh');
 const risk=visibleDailyRisk(snapshot.dailyRisk?.[instrumentId],now);
 const firstRelease=risk?.events[0];
 const calendarEvidence=snapshot.calendarReasons?.[instrumentId];
 const remainingItems=calendarEvidence?.items.filter(e=>!risk?.events.some(r=>r.occurrenceId===e.occurrenceId))??[];
 const remainingCalendar=calendarEvidence?{...calendarEvidence,items:remainingItems,truncated:remainingItems.length>0&&calendarEvidence.truncated}:undefined;
 const lines=card?.verdict.split('\n')??[];
 const bias=(lines[0]??'').replace('Bias - ','');
 return <article className={styles.card} data-instrument={symbol} data-instrument-id={instrumentId} data-state={row.state} data-screening={row.screening}>
  <details open={expanded} onToggle={e=>onExpanded(e.currentTarget.open)}><summary className={styles.cardTop}>
   <span className={styles.cardHeadline}><h2><I18nText>{symbol}</I18nText></h2><span className={styles.badge} data-risk={risk?.state??'check-data'}><I18nText>{dailyRiskLabel(risk)}</I18nText></span><span className={styles.cardToggle} aria-hidden="true">{expanded?'−':'+'}</span></span>
   {point&&<span className={styles.poiTag} data-poi-tag={point.timeframe}><I18nText>{poiTag(point)}</I18nText></span>}
   {firstRelease&&<span className={styles.riskSummary}><span className={styles.releaseTitle} title={t(firstRelease.title)}><I18nText>{firstRelease.currency+' · '+firstRelease.title}</I18nText></span><time dateTime={firstRelease.scheduledAt}>~{riskTime(firstRelease.scheduledAt,locale)}</time></span>}
   {!card&&poi?.price!=null&&<span className={styles.summaryPrice}>{poi.price.toFixed(symbol.endsWith('/JPY')?3:5)}</span>}
  </summary><div className={styles.cardBody}>
  {poi&&<div className={styles.poiDetails}>{poi.price!=null&&<p>{poi.price.toFixed(symbol==='XAU/USD'?2:symbol.endsWith('/JPY')?3:5)}</p>}{point&&<p><I18nText>{poiTag(point)}</I18nText>{' · '}{point.low}{point.low!==point.high?' – '+point.high:''}{' · '}{point.distanceAtr?.toFixed(2)} ATR H4</p>}</div>}
  {!!risk?.events.length&&<div className={styles.riskDetails}>{risk.events.map(e=><p key={e.occurrenceId}><Link href={`/calendar/${e.occurrenceId}?asOf=${encodeURIComponent(risk.assessedAt)}`}><I18nText>{e.currency+' · '+e.title}</I18nText></Link>{' · ~'}{riskTime(e.scheduledAt,locale)}</p>)}</div>}
  {card&&<>
  <div className={styles.metrics}>
   <span><I18nText>{stateLabel(row.state)}</I18nText></span>
   <span><I18nText>{"Range "}</I18nText><strong><I18nText>{card.metrics.expansion.toFixed(1)}</I18nText><I18nText>{"×"}</I18nText></strong><I18nText>{" ATR"}</I18nText></span>
   <span><I18nText>{"ATR "}</I18nText><strong><I18nText>{card.metrics.atrTrend>=1.12?'↑':card.metrics.atrTrend<=0.88?'↓':'→'}</I18nText> <I18nText>{(card.metrics.atrTrend*100).toFixed(0)}</I18nText><I18nText>{"%"}</I18nText></strong></span>
   <span><I18nText>{"5D "}</I18nText><strong><I18nText>{card.metrics.compression.toFixed(1)}</I18nText><I18nText>{"×"}</I18nText></strong><I18nText>{" ATR"}</I18nText></span>
   <span title={t(card.latest.date)}><I18nText>{card.isLive?'Forming D1':'Closed D1'}</I18nText></span>
   <span><I18nText>{"2-candle bias: "}</I18nText><strong className={card.closeBias?.sig==='long'?styles.up:card.closeBias?.sig==='short'?styles.down:styles.neutral}><I18nText>{card.closeBias?.label || 'Unavailable'}</I18nText></strong></span>
   {pattern&&<span title={t("Fixed legacy heuristic, not a measured win rate")}><I18nText>{"D1: "}</I18nText><strong><I18nText>{pattern.label}</I18nText></strong></span>}
   {stale&&<span className={styles.warning}><I18nText>{market?.gap?'Data gap':'Stale snapshot'}</I18nText></span>}
  </div>
  <div className={styles.biasStrip} aria-label={t("Ten daily close biases")}><span className={styles.biasLabel}><I18nText>{"10D bias"}</I18nText></span>{[...card.biasStrip].reverse().map((b,index)=><div key={`${b.date}-${index}`} title={t(`${b.date}: ${b.sig}${b.live?' (forming)':''}`)}><i aria-hidden="true" className={`${styles.biasCell} ${b.sig==='long'?styles.bull:b.sig==='short'?styles.bear:styles.flat} ${b.live?styles.forming:''}`}><I18nText>{b.sig==='long'?'↑':b.sig==='short'?'↓':'·'}</I18nText></i><span><I18nText>{b.live?'LIVE':b.dow}</I18nText></span></div>)}</div>
  <div className={styles.verdict}><p><I18nText>{"Bias "}</I18nText><strong className={bias==='Long'?styles.up:bias==='Short'?styles.down:styles.neutral}><I18nText>{bias}</I18nText></strong></p><span className={styles.reasonsLabel}><I18nText>{"Reasons:"}</I18nText></span><ul>{technicalReasons(card.verdict).filter(line=>!line.startsWith('D1 close-bias')).map((line,i)=><li key={i}><I18nText>{line}</I18nText></li>)}</ul><CalendarReasons news={snapshot.newsReasons?.[instrumentId]} evidence={remainingCalendar} asOf={snapshot.contextVersion.asOf}/><NewsReasons evidence={snapshot.newsReasons?.[instrumentId]} calendarIds={snapshot.calendarReasons?.[instrumentId]?.items.map(e=>e.occurrenceId)}/></div>
  </>}
  {!card&&<><CalendarReasons news={snapshot.newsReasons?.[instrumentId]} evidence={remainingCalendar} asOf={snapshot.contextVersion.asOf}/><NewsReasons evidence={snapshot.newsReasons?.[instrumentId]} calendarIds={snapshot.calendarReasons?.[instrumentId]?.items.map(e=>e.occurrenceId)}/></>}
  <p><Link href={`/instruments/${instrumentId}?context=${snapshot.contextVersion.id}`}><I18nText>{"Instrument context →"}</I18nText></Link><I18nText>{" · "}</I18nText><Link href={`/positions/new?instrument=${encodeURIComponent(instrumentId)}&context=${snapshot.contextVersion.id}`}><I18nText>{"Save to Positions →"}</I18nText></Link></p>
  </div></details>
 </article>;
}
export default function FxTracker({initialSnapshot,refreshEnabled}:{initialSnapshot:AssessedTrackerSnapshot|null;refreshEnabled:boolean}) {
 const {t,locale}=useLanguage();
 const [snapshot,setSnapshot]=useState(initialSnapshot);
 const [now,setNow]=useState(initialSnapshot?.observedAt??new Date().toISOString());
 useEffect(()=>{const tick=()=>setNow(new Date().toISOString());tick();const timer=setInterval(tick,30000);window.addEventListener('focus',tick);return()=>{clearInterval(timer);window.removeEventListener('focus',tick);};},[]);
 const [job,setJob]=useState<TrackerJob|null>(null);
 const [error,setError]=useState('');
 const [starting,setStarting]=useState(false);
 const [filter,setFilter]=useState<MarketFilter>('all');
 const [expanded,setExpanded]=useState<Set<string>>(new Set());
 const [search,setSearch]=useState('');
 const calendarPanel=useRef<HTMLDetailsElement>(null);
 const macroPanel=useRef<HTMLDetailsElement>(null);
 const panelsRestored=useRef(false);
 useEffect(()=>{
  try {for(const [ref,key] of [[calendarPanel,'fx-calendar-open'],[macroPanel,'fx-macro-open']] as const){const saved=localStorage.getItem(key);if(saved!==null&&ref.current)ref.current.open=saved==='1';}}
  catch { /* Storage can be disabled without affecting the dashboard. */ }
  panelsRestored.current=true;
 },[]);
 const savePanel=(key:string,open:boolean)=>{if(panelsRestored.current)try{localStorage.setItem(key,open?'1':'0');}catch{}};
 const inFlight=useRef(false);
 const controller=useRef<AbortController|null>(null);
 const jobRunning=active(job);
 const analysis=useMemo(()=>snapshot?.assessment??null,[snapshot]);
 useEffect(()=>{
  let disposed=false;
  let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   const abort=new AbortController(); controller.current=abort;
   let busy=false;
   try{
    const [data,status]=await Promise.all([fetch('/api/fx-tracker',{cache:'no-store',signal:abort.signal}),fetch('/api/fx-tracker/refresh',{cache:'no-store',signal:abort.signal})]);
    if(!data.ok) throw new Error('Market cache is unavailable. Last saved values remain on screen.');
    const next:AssessedTrackerSnapshot=await data.json();
    const state: {job:TrackerJob|null}=status.ok ? await status.json() : {job:null};
    if(!disposed){setSnapshot(next);setNow(next.observedAt);setJob(state.job);setError(status.ok?'':'Refresh status is unavailable.');}
    busy=active(state.job);
   }catch(err){if(!disposed)setError(err instanceof Error?err.message:'Could not read market data.');}
   finally{if(!disposed)timer=setTimeout(poll,busy?3000:60000);}
  }
  void poll();
  return ()=>{disposed=true;clearTimeout(timer);controller.current?.abort();};
 },[jobRunning]);
 const refresh=useCallback(async(scope?:string)=>{
  if(inFlight.current || active(job))return;
  inFlight.current=true;setStarting(true);setError('');
  try{
   const response=await fetch('/api/fx-tracker/refresh'+(scope?'?scope='+scope:''),{method:'POST'});
   const result=await response.json();
   if(!response.ok)throw new Error(result.message || 'Refresh could not be started.');
   setJob(result.job);
  }catch(err){setError(err instanceof Error?err.message:'Refresh failed.');}
  finally{inFlight.current=false;setStarting(false);}
 },[job]);
 useEffect(()=>{
  if(!refreshEnabled || !initialSnapshot?.markets.some(m=>m.gap))return;
  const loopback=['localhost','127.0.0.1','[::1]'].includes(window.location.hostname);
  if(!loopback)return;
  const key='fx-recovery:'+initialSnapshot.markets.map(m=>m.expectedClosedDate).join(',');
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{return;}
  const abort=new AbortController();
  void fetch('/api/fx-tracker/refresh?scope=prices',{method:'POST',signal:abort.signal}).then(async response=>{
   const result=await response.json();if(!response.ok)throw new Error(result.message || 'Automatic gap recovery could not start.');setJob(result.job);
  }).catch(err=>{if(!abort.signal.aborted)setError(err instanceof Error?err.message:'Gap recovery failed.');});
  return ()=>abort.abort();
 },[initialSnapshot,refreshEnabled]);
 const autoPoiHour=useRef<number|null>(null);
 useEffect(()=>{
  if(!refreshEnabled||jobRunning||starting||!snapshot?.priceLocation?.rows.every(r=>r.priceAt))return;
  if(!['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)||document.visibilityState!=='visible')return;
  const due=snapshot.priceLocation.rows.filter(r=>r.nextCheckAt&&Date.parse(r.nextCheckAt)<=Date.parse(now)).map(r=>Date.parse(r.nextCheckAt!));
  if(!due.length)return;const boundary=Math.min(...due);
  if(autoPoiHour.current===boundary)return;
  autoPoiHour.current=boundary;
  try{const key='poi-h4-refresh:'+boundary;if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{return;}
  const timer=setTimeout(()=>void refresh('poi'),0);return()=>clearTimeout(timer);
 },[now,snapshot,refreshEnabled,jobRunning,starting,refresh]);
 const rows=useMemo(()=>dailyMarkets(analysis?.cards??[],snapshot?.priceLocation,now),[analysis,snapshot,now]);
 const availableFilters=availableMarketFilters(rows);
 const effectiveFilter=availableFilters.some(item=>item.value===filter)?filter:'all';
 const allCollapsed=!rows.some(c=>expanded.has(c.symbol));
 const cards=rows.filter(c=>matchesMarketFilter(c.state,effectiveFilter,c.screening) && c.symbol.toLowerCase().includes(search.trim().toLowerCase()));
 return <div className={styles.tracker}>
  {job&&(active(job)||job.status==='partial'||job.status==='failed')&&<div className={styles.job} role="status"><span><I18nText>{active(job)?'Refreshing…':job.status==='partial'?'Refresh incomplete':'Refresh failed.'}</I18nText>{active(job)&&` ${job.completed}/${job.total}`}</span>{active(job)&&<progress value={job.completed} max={job.total||1}/>} {!!job.failedInstruments.length&&<span>{job.failedInstruments.join(', ')}</span>}</div>}
  {error&&<p className={styles.error} role="alert"><I18nText>{error}</I18nText></p>}
  <section className={styles.overview}><div className={styles.overviewHeader}><div className={styles.toolbar}><button onClick={()=>void refresh('all')} disabled={!refreshEnabled||starting||active(job)}><I18nText>{starting?'Starting…':active(job)?'Refreshing…':refreshEnabled?'Refresh Data →':'Refresh disabled'}</I18nText></button></div></div><div className={styles.overviewBody}>
  {analysis&&analysis.strength.ranking.length>0&&<section className={styles.strength} aria-label={t("Currency strength")}><h2><I18nText>{"Currency strength · 5D"}</I18nText></h2>{analysis.strength.ranking.map((row)=><span className={`${styles.currencyChip} ${row.avg>0.15?styles.positive:row.avg< -0.15?styles.negative:styles.neutralChip}`} key={row.ccy}><I18nText>{row.ccy}</I18nText> <strong><I18nText>{row.avg>=0?'+':''}</I18nText><I18nText>{row.avg.toFixed(1)}</I18nText><I18nText>{"%"}</I18nText></strong></span>)}</section>}

  <div className={styles.filters}>
   <div className={styles.stateFilters} role="group" aria-label={t("Market state")}>{availableFilters.map(item=><button key={item.value} type="button" aria-label={t(item.label)} aria-pressed={effectiveFilter===item.value} onClick={()=>setFilter(item.value)}><I18nText>{item.label}</I18nText><span className={styles.filterCount}><I18nText>{item.count}</I18nText></span></button>)}</div>
   <label className={styles.filterLabel}><I18nText>{"Instrument"}</I18nText><input aria-label={t("Find instrument")} placeholder={t("Search markets")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <span className={styles.marketCount}>{locale==='ru'?t(`${cards.length} markets`):`${cards.length} ${cards.length===1?'market':'markets'}`}</span>
   <button type="button" disabled={!rows.length} onClick={()=>setExpanded(allCollapsed?new Set(rows.map(c=>c.symbol)):new Set())}><I18nText>{allCollapsed?"Expand all":"Collapse all"}</I18nText></button>
  </div>
  <div className={styles.grid}>{snapshot&&cards.map(card=><Card key={card.instrumentId} row={card} snapshot={snapshot} expanded={expanded.has(card.symbol)} now={now} onExpanded={open=>setExpanded(previous=>{if(previous.has(card.symbol)===open)return previous;const next=new Set(previous);if(open)next.add(card.symbol);else next.delete(card.symbol);return next;})}/>)}</div>
  {!cards.length&&<p className={styles.empty}><I18nText>{rows.length?'No markets match this filter.':'No market data yet. Use Refresh Data to load the Tracker.'}</I18nText></p>}
  {snapshot?.markets.some(m=>m.status==='missing')&&<p className={styles.notice}><I18nText>{"Missing instruments: "}</I18nText><I18nText>{snapshot.markets.filter(m=>m.status==='missing').map(m=>m.instrument).join(', ')}</I18nText><I18nText>{". DXY needs all five basket constituents."}</I18nText></p>}
  </div></section>
  <details id="daily-calendar" ref={calendarPanel} className={styles.calendarDisclosure} open onToggle={e=>savePanel('fx-calendar-open',e.currentTarget.open)}><summary><I18nText>{"Economic calendar"}</I18nText></summary><EconomicCalendar embedded version={Date.parse(job?.finishedAt || '') || 0}/></details>
  <details ref={macroPanel} className={styles.disclosure} onToggle={e=>savePanel('fx-macro-open',e.currentTarget.open)}><summary><span><I18nText>{"Macro Watch"}</I18nText></span></summary><div className={styles.macro}><div><h3><I18nText>{"Policy & regime"}</I18nText></h3><MacroAssessmentLinks versions={snapshot?.macroVersions??[]}/></div><div><h3><I18nText>{"Headlines"}</I18nText></h3><SharedHeadlines version={snapshot?.newsVersion} asOf={snapshot?.observedAt??new Date().toISOString()}/></div></div></details>

 </div>;
}
