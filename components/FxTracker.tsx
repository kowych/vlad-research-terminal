"use client";
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import {technicalReasons} from '@/lib/fx-tracker/presentation';
import NewsReasons,{SharedHeadlines} from './NewsReasons';
import {MacroAssessmentLinks} from './MacroAssessment';
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type {AssessedTrackerSnapshot} from "@/lib/market/context-contract";
import type { TrackerCard } from "@/lib/fx-tracker/analysis";
import type { TrackerJob } from "@/lib/fx-tracker/types";
import { PATTERN_PROBS } from "@/lib/fx-tracker/patterns";
import styles from "./FxTracker.module.css";
import CalendarReasons from "./CalendarReasons";
import EconomicCalendar from "./EconomicCalendar";
import {availableMarketFilters, matchesMarketFilter, stateLabel, type MarketFilter} from "@/lib/fx-tracker/presentation";
const stamp=(date:string|null)=>date ? new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(date))+' Warsaw' : 'No snapshot';
const active=(job:TrackerJob|null)=>!!job && ['queued','running'].includes(job.status);
function Card({card,snapshot,expanded,onExpanded}:{card:TrackerCard;snapshot:AssessedTrackerSnapshot;expanded:boolean;onExpanded:(open:boolean)=>void}) {
 const {t}=useLanguage();
 const pattern=card.pattern?PATTERN_PROBS[card.pattern]:null;
 const market=snapshot.markets.find(m=>m.instrument===card.pair);
 const dependencies=snapshot.markets.filter(m=>['EUR/USD','USD/JPY','GBP/USD','USD/CAD','USD/CHF'].includes(m.instrument));
 const stale=market ? market.status!=='fresh' : dependencies.some(m=>m.status!=='fresh');
 const lines=card.verdict.split('\n');
 const bias=lines[0].replace('Bias - ','');
 return <article className={styles.card} data-instrument={card.pair} data-state={card.state}>
  <details open={expanded} onToggle={e=>onExpanded(e.currentTarget.open)}><summary className={styles.cardTop}><h2><I18nText>{card.pair}</I18nText></h2><span className={styles.badge}><I18nText>{stateLabel(card.state)}</I18nText></span><span className={styles.cardToggle} aria-hidden="true"><I18nText>{expanded?"−":"+"}</I18nText></span></summary><div className={styles.cardBody}>
  <div className={styles.metrics}>
   <span><I18nText>{"Range "}</I18nText><strong><I18nText>{card.metrics.expansion.toFixed(1)}</I18nText><I18nText>{"×"}</I18nText></strong><I18nText>{" ATR"}</I18nText></span>
   <span><I18nText>{"ATR "}</I18nText><strong><I18nText>{card.metrics.atrTrend>=1.12?'↑':card.metrics.atrTrend<=0.88?'↓':'→'}</I18nText> <I18nText>{(card.metrics.atrTrend*100).toFixed(0)}</I18nText><I18nText>{"%"}</I18nText></strong></span>
   <span><I18nText>{"5D "}</I18nText><strong><I18nText>{card.metrics.compression.toFixed(1)}</I18nText><I18nText>{"×"}</I18nText></strong><I18nText>{" ATR"}</I18nText></span>
   <span title={t(card.latest.date)}><I18nText>{card.isLive?'Forming D1':'Closed D1'}</I18nText></span>
   <span><I18nText>{"2-candle bias: "}</I18nText><strong className={card.closeBias?.sig==='long'?styles.up:card.closeBias?.sig==='short'?styles.down:styles.neutral}><I18nText>{card.closeBias?.label || 'Unavailable'}</I18nText></strong></span>
   {pattern&&<span title={t("Fixed legacy heuristic, not a measured win rate")}><I18nText>{"D1: "}</I18nText><strong><I18nText>{pattern.label}</I18nText></strong></span>}
   {stale&&<span className={styles.warning}><I18nText>{market?.gap?'Data gap':'Stale snapshot'}</I18nText></span>}
  </div>
  <div className={styles.biasStrip} aria-label={t("Ten daily close biases")}><span className={styles.biasLabel}><I18nText>{"10D bias"}</I18nText></span>{[...card.biasStrip].reverse().map((b,index)=><div key={`${b.date}-${index}`} title={t(`${b.date}: ${b.sig}${b.live?' (forming)':''}`)}><i aria-hidden="true" className={`${styles.biasCell} ${b.sig==='long'?styles.bull:b.sig==='short'?styles.bear:styles.flat} ${b.live?styles.forming:''}`}><I18nText>{b.sig==='long'?'↑':b.sig==='short'?'↓':'·'}</I18nText></i><span><I18nText>{b.live?'LIVE':b.dow}</I18nText></span></div>)}</div>
  <div className={styles.verdict}><p><I18nText>{"Bias "}</I18nText><strong className={bias==='Long'?styles.up:bias==='Short'?styles.down:styles.neutral}><I18nText>{bias}</I18nText></strong></p><span className={styles.reasonsLabel}><I18nText>{"Reasons:"}</I18nText></span><ul>{technicalReasons(card.verdict).filter(line=>!line.startsWith('D1 close-bias')).map((line,i)=><li key={i}><I18nText>{line}</I18nText></li>)}</ul><CalendarReasons news={snapshot.newsReasons?.[card.instrumentId]} evidence={snapshot.calendarReasons?.[card.instrumentId]} asOf={snapshot.contextVersion.asOf}/><NewsReasons evidence={snapshot.newsReasons?.[card.instrumentId]} calendarIds={snapshot.calendarReasons?.[card.instrumentId]?.items.map(e=>e.occurrenceId)}/></div>
  <p><Link href={`/instruments/${card.instrumentId}?context=${snapshot.contextVersion.id}`}><I18nText>{"Instrument context →"}</I18nText></Link><I18nText>{" · "}</I18nText><Link href={`/positions/new?instrument=${encodeURIComponent(card.instrumentId)}&context=${snapshot.contextVersion.id}`}><I18nText>{"Save to Positions →"}</I18nText></Link></p>
  </div></details>
 </article>;
}
export default function FxTracker({initialSnapshot,refreshEnabled}:{initialSnapshot:AssessedTrackerSnapshot|null;refreshEnabled:boolean}) {
 const {t}=useLanguage();
 const [snapshot,setSnapshot]=useState(initialSnapshot);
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
    if(!disposed){setSnapshot(next);setJob(state.job);setError(status.ok?'':'Refresh status is unavailable.');}
    busy=active(state.job);
   }catch(err){if(!disposed)setError(err instanceof Error?err.message:'Could not read market data.');}
   finally{if(!disposed)timer=setTimeout(poll,busy?3000:60000);}
  }
  void poll();
  return ()=>{disposed=true;clearTimeout(timer);controller.current?.abort();};
 },[jobRunning]);
 async function refresh(){
  if(inFlight.current || active(job))return;
  inFlight.current=true;setStarting(true);setError('');
  try{
   const response=await fetch('/api/fx-tracker/refresh',{method:'POST'});
   const result=await response.json();
   if(!response.ok)throw new Error(result.message || 'Refresh could not be started.');
   setJob(result.job);
  }catch(err){setError(err instanceof Error?err.message:'Refresh failed.');}
  finally{inFlight.current=false;setStarting(false);}
 }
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
 const availableFilters=availableMarketFilters(analysis?.cards ?? []);
 const effectiveFilter=availableFilters.some(item=>item.value===filter)?filter:'all';
 const allCollapsed=!analysis?.cards.some(c=>expanded.has(c.pair));
 const cards=analysis?.cards.filter(c=>matchesMarketFilter(c.state,effectiveFilter) && c.pair.toLowerCase().includes(search.trim().toLowerCase())) || [];
 return <div className={styles.tracker}>
  {job && <div className={styles.job} role="status"><span><I18nText>{active(job)?`${job.phase} · ${job.completed}/${job.total}`:job.phase}</I18nText></span>{active(job)&&<progress value={job.completed} max={job.total || 1} />}{job.failedInstruments.length>0&&<span className={styles.warning}><I18nText>{"Retained prices: "}</I18nText><I18nText>{job.failedInstruments.join(', ')}</I18nText></span>}</div>}
  {error&&<p className={styles.error} role="alert"><I18nText>{error}</I18nText></p>}
  <section className={styles.overview}><div className={styles.overviewHeader}><h2 className={styles.sectionTitle}><I18nText>{"Volatility & Catalyst — where movement is likely today"}</I18nText></h2><div className={styles.toolbar}><button onClick={refresh} disabled={!refreshEnabled||starting||active(job)}><I18nText>{starting?'Starting…':active(job)?'Refreshing…':refreshEnabled?'Refresh Data →':'Refresh disabled'}</I18nText></button></div></div><div className={styles.overviewBody}>
  {analysis&&analysis.strength.ranking.length>0&&<section className={styles.strength} aria-label={t("Currency strength")}><h2><I18nText>{"Currency strength · 5D"}</I18nText></h2>{analysis.strength.ranking.map((row)=><span className={`${styles.currencyChip} ${row.avg>0.15?styles.positive:row.avg< -0.15?styles.negative:styles.neutralChip}`} key={row.ccy}><I18nText>{row.ccy}</I18nText> <strong><I18nText>{row.avg>=0?'+':''}</I18nText><I18nText>{row.avg.toFixed(1)}</I18nText><I18nText>{"%"}</I18nText></strong></span>)}</section>}

  <div className={styles.filters}>
   <div className={styles.stateFilters} role="group" aria-label={t("Market state")}>{availableFilters.map(item=><button key={item.value} type="button" aria-label={t(item.label)} aria-pressed={effectiveFilter===item.value} onClick={()=>setFilter(item.value)}><I18nText>{item.label}</I18nText><span className={styles.filterCount}><I18nText>{item.count}</I18nText></span></button>)}</div>
   <label className={styles.filterLabel}><I18nText>{"Instrument"}</I18nText><input aria-label={t("Find instrument")} placeholder={t("Search markets")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <span className={styles.marketCount}><I18nText>{cards.length}</I18nText><I18nText>{" markets"}</I18nText></span>
   <button type="button" disabled={!analysis?.cards.length} onClick={()=>setExpanded(allCollapsed?new Set(analysis?.cards.map(c=>c.pair)??[]):new Set())}><I18nText>{allCollapsed?"Expand all":"Collapse all"}</I18nText></button>
  </div>
  <div className={styles.grid}>{snapshot&&cards.map(card=><Card key={card.pair} card={card} snapshot={snapshot} expanded={expanded.has(card.pair)} onExpanded={open=>setExpanded(previous=>{if(previous.has(card.pair)===open)return previous;const next=new Set(previous);if(open)next.add(card.pair);else next.delete(card.pair);return next;})}/>)}</div>
  {!cards.length&&<p className={styles.empty}><I18nText>{analysis?.cards.length?'No markets match this filter.':'No market data yet. Use Refresh Data to load the Tracker.'}</I18nText></p>}
  {snapshot?.markets.some(m=>m.status==='missing')&&<p className={styles.notice}><I18nText>{"Missing instruments: "}</I18nText><I18nText>{snapshot.markets.filter(m=>m.status==='missing').map(m=>m.instrument).join(', ')}</I18nText><I18nText>{". DXY needs all five basket constituents."}</I18nText></p>}
  </div></section>
  <p className={styles.snapshotStatus}><I18nText>{snapshot?`Market data · ${snapshot.marketStatus}`:'Cache unavailable'}</I18nText><I18nText>{job?.finishedAt?` · Checked ${stamp(job.finishedAt)}`:''}</I18nText></p>
  <details ref={calendarPanel} className={styles.calendarDisclosure} open onToggle={e=>savePanel('fx-calendar-open',e.currentTarget.open)}><summary><I18nText>{"Economic calendar"}</I18nText></summary><EconomicCalendar embedded version={Date.parse(job?.finishedAt || '') || 0}/></details>
  <details ref={macroPanel} className={styles.disclosure} onToggle={e=>savePanel('fx-macro-open',e.currentTarget.open)}><summary><span><I18nText>{"Macro Watch"}</I18nText></span></summary><div className={styles.macro}><div><h3><I18nText>{"Policy & regime"}</I18nText></h3><MacroAssessmentLinks versions={snapshot?.macroVersions??[]}/></div><div><h3><I18nText>{"Headlines"}</I18nText></h3><SharedHeadlines version={snapshot?.newsVersion} asOf={snapshot?.observedAt??new Date().toISOString()}/></div></div></details>
  <details className={styles.disclosure}><summary><I18nText>{"Methodology"}</I18nText></summary><p className={styles.notice}><I18nText>{"Range / ATR14 ≥ 1.5 indicates expansion. ATR5 / ATR14 ≥ 1.12 indicates rising volatility; ≤ 0.88 indicates falling volatility. 5D range / ATR14 below 1.4 indicates compression. ATR14 uses closed daily bars. Two-candle bias compares the latest close or forming price with the previous candle body: above → Long, below → Short, inside → Skip. The strip runs oldest to newest. Pattern percentages are fixed legacy heuristics, not validated win rates."}</I18nText></p></details>
 </div>;
}
