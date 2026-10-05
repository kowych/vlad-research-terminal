"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyseTracker, snapshotInput } from "@/lib/fx-tracker/analysis";
import type { CalendarEvent, TrackerCard, TrackerSnapshot } from "@/lib/fx-tracker/analysis";
import type { TrackerJob } from "@/lib/fx-tracker/types";
import { PATTERN_PROBS } from "@/lib/fx-tracker/patterns";
import styles from "./FxTracker.module.css";
const stamp=(date:string|null)=>date ? new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(date))+' Warsaw' : 'No snapshot';
const signed=(value:number)=>`${value>=0?'+':''}${value.toFixed(2)}%`;
const price=(value:number)=>value.toLocaleString('en-US',{maximumFractionDigits:value<10?5:2});
const active=(job:TrackerJob|null)=>!!job && ['queued','running'].includes(job.status);
function Card({card,snapshot}:{card:TrackerCard;snapshot:TrackerSnapshot}) {
 const pattern=card.pattern?PATTERN_PROBS[card.pattern]:null;
 const market=snapshot.markets.find(m=>m.instrument===card.pair);
 const dependencies=snapshot.markets.filter(m=>['EUR/USD','USD/JPY','GBP/USD','USD/CAD','USD/CHF'].includes(m.instrument));
 const stale=market ? market.status!=='fresh' : dependencies.some(m=>m.status!=='fresh');
 const generatedAt=market?.generatedAt || dependencies.map(m=>m.generatedAt).filter((x):x is string=>!!x).sort()[0] || null;
 const lines=card.verdict.split('\n');
 const bias=lines[0].replace('Bias - ','');
 return <article className={`${styles.card} ${styles[card.state] || ''}`} data-instrument={card.pair}>
  <div className={styles.cardTop}><h2>{card.pair}</h2><span className={styles.badge}>{card.badge}</span></div>
  <div className={styles.metrics}>
   <span>Range <strong>{card.metrics.expansion.toFixed(1)}×</strong> ATR</span>
   <span>ATR <strong>{card.metrics.atrTrend>=1.12?'↑':card.metrics.atrTrend<=0.88?'↓':'→'} {(card.metrics.atrTrend*100).toFixed(0)}%</strong></span>
   <span>5D <strong>{card.metrics.compression.toFixed(1)}×</strong> ATR</span>
   <span title={card.latest.date}>{card.isLive?`LIVE D1 · ${card.latest.date.slice(5)}`:'Last closed D1'}</span>
   <span>2-candle bias: <strong className={card.closeBias?.sig==='long'?styles.up:card.closeBias?.sig==='short'?styles.down:styles.neutral}>{card.closeBias?.label || 'Unavailable'}</strong></span>
   {pattern&&<span title="Fixed legacy heuristic, not a measured win rate">D1: <strong>{pattern.label}</strong> {pattern.prob}% {pattern.dir==='bull'?'▲':pattern.dir==='bear'?'▼':'→'}</span>}
   {stale&&<span className={styles.warning}>{market?.gap?'Data gap':'Stale snapshot'}</span>}
  </div>
  <div className={styles.biasStrip} aria-label="Ten daily close biases"><span className={styles.biasLabel}>10D bias</span>{[...card.biasStrip].reverse().map((b,index)=><div key={`${b.date}-${index}`} title={`${b.date}: ${b.sig}${b.live?' (forming)':''}`}><i aria-hidden="true" className={`${styles.biasCell} ${b.sig==='long'?styles.bull:b.sig==='short'?styles.bear:styles.flat} ${b.live?styles.forming:''}`} /><span>{b.live?'LIVE':b.dow}</span></div>)}</div>
  <div className={styles.verdict}><p>Bias - <strong className={bias==='Long'?styles.up:bias==='Short'?styles.down:styles.neutral}>{bias}</strong></p><span className={styles.reasonsLabel}>Reasons:</span><ul>{lines.filter(line=>line.startsWith('- ')).map((line,i)=><li key={i}>{line.slice(2)}</li>)}</ul></div>
  <details className={styles.cardData}><summary>Data details</summary><p>Price {price(card.latest.c)} · {signed(card.metrics.momentum)} / 5D · ATR14 {price(card.atr14)}</p><p>{market?.provider || 'Synthetic USD basket · SEK leg omitted'}</p><p>{card.latest.date} · Updated {stamp(generatedAt)}</p><p>Pattern percentages are fixed legacy heuristics, not measured win rates.</p></details>
 </article>;
}
export default function FxTracker({initialSnapshot,refreshEnabled}:{initialSnapshot:TrackerSnapshot|null;refreshEnabled:boolean}) {
 const [snapshot,setSnapshot]=useState(initialSnapshot);
 const [job,setJob]=useState<TrackerJob|null>(null);
 const [error,setError]=useState('');
 const [starting,setStarting]=useState(false);
 const [filter,setFilter]=useState('all');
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
 const analysis=useMemo(()=>snapshot?analyseTracker(snapshotInput(snapshot),snapshot.observedAt):null,[snapshot]);
 useEffect(()=>{
  let disposed=false;
  let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   const abort=new AbortController(); controller.current=abort;
   let busy=false;
   try{
    const [data,status]=await Promise.all([fetch('/api/fx-tracker',{cache:'no-store',signal:abort.signal}),fetch('/api/fx-tracker/refresh',{cache:'no-store',signal:abort.signal})]);
    if(!data.ok) throw new Error('Market cache is unavailable. Last saved values remain on screen.');
    const next:TrackerSnapshot=await data.json();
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
  void fetch('/api/fx-tracker/refresh',{method:'POST',signal:abort.signal}).then(async response=>{
   const result=await response.json();if(!response.ok)throw new Error(result.message || 'Automatic gap recovery could not start.');setJob(result.job);
  }).catch(err=>{if(!abort.signal.aborted)setError(err instanceof Error?err.message:'Gap recovery failed.');});
  return ()=>abort.abort();
 },[initialSnapshot,refreshEnabled]);
 const calendar=snapshot?.feeds.find(f=>f.key==='calendar');
 const news=snapshot?.feeds.find(f=>f.key==='news');
 const context=snapshot?.feeds.find(f=>f.key==='context');
 const events=(calendar?.data?.weekEvents || []) as CalendarEvent[];
 const headlines=(news?.data?.items || []) as {title:string;source:string;url:string}[];
 const cards=analysis?.cards.filter(c=>(filter==='all'||analysis.activeOrder.includes(c.pair)) && c.pair.toLowerCase().includes(search.trim().toLowerCase())) || [];
 return <div className={styles.tracker}>
  {job && active(job) && <div className={styles.job} role="status"><span>{active(job)?`${job.phase} · ${job.completed}/${job.total}`:`Last refresh: ${job.status} · ${stamp(job.finishedAt)}`}</span>{active(job)&&<progress value={job.completed} max={job.total || 1} />}{job.failedInstruments.length>0&&<span className={styles.warning}>Retained last-good values: {job.failedInstruments.join(', ')}</span>}</div>}
  {error&&<p className={styles.error} role="alert">{error}</p>}
  {snapshot?.markets.some(m=>m.gap)&&<p className={styles.notice}>Some markets have a missing closed daily bar. Refresh Data retries them; saved values remain available.</p>}
  <section className={styles.overview}><div className={styles.overviewHeader}><h2 className={styles.sectionTitle}>Volatility &amp; Catalyst — where movement is likely today</h2><div className={styles.toolbar}><button onClick={refresh} disabled={!refreshEnabled||starting||active(job)}>{starting?'Starting…':active(job)?'Refreshing…':refreshEnabled?'Refresh Data →':'Refresh disabled'}</button></div></div><div className={styles.overviewBody}>
  {analysis&&analysis.strength.ranking.length>0&&<section className={styles.strength} aria-label="Currency strength"><h2>Currency strength · 5D</h2>{analysis.strength.ranking.map((row,i)=><span className={`${styles.currencyChip} ${row.avg>0.15?styles.positive:row.avg< -0.15?styles.negative:styles.neutralChip}`} key={row.ccy}>{row.ccy}{i===0?' 💪':i===analysis.strength.ranking.length-1?' 🩸':''} <strong>{row.avg>=0?'+':''}{row.avg.toFixed(1)}%</strong></span>)}</section>}

  <div className={styles.filters}><div role="group" aria-label="Market filter"><button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All markets</button><button aria-pressed={filter==='active'} onClick={()=>setFilter('active')}>🧨⚡🌀🔥 Watchlist</button></div><details className={styles.search}><summary aria-label="Find instrument">⌕</summary><input aria-label="Find instrument" placeholder="Find instrument…" value={search} onChange={e=>setSearch(e.target.value)} /></details></div>
  <div className={styles.grid}>{snapshot&&cards.map(card=><Card key={card.pair} card={card} snapshot={snapshot}/>)}</div>
  {!cards.length&&<p className={styles.empty}>{analysis?.cards.length?'No markets match this filter.':'No market data yet. Use Refresh Data to load the Tracker.'}</p>}
  {snapshot?.markets.some(m=>m.status==='missing')&&<p className={styles.notice}>Missing instruments: {snapshot.markets.filter(m=>m.status==='missing').map(m=>m.instrument).join(', ')}. DXY needs all five basket constituents.</p>}
  </div></section>
  <p className={styles.snapshotStatus}>{snapshot?`${snapshot.markets.filter(m=>m.status!=='missing').length}/17 markets · ${snapshot.marketStatus}`:'Cache unavailable'} · Europe/Warsaw{job&&!active(job)?` · Last refresh: ${job.status} · ${stamp(job.finishedAt)}`:''}</p>
  <details ref={calendarPanel} className={styles.disclosure} open onToggle={e=>savePanel('fx-calendar-open',e.currentTarget.open)}><summary><span>Economic calendar</span><small>{calendar?.status || 'missing'} · {stamp(calendar?.generatedAt || null)}</small></summary><p className={styles.notice}>Medium and high impact releases · Warsaw time · {calendar?.provider || 'No source'}</p>{calendar?.status!=='fresh'&&<p className={styles.warning}>Calendar is {calendar?.status || 'missing'}. Saved events do not supply current catalyst scores.</p>}{events.length?<div className={styles.calendar}>{events.map((event,i)=><div key={`${event.date}-${event.currency}-${i}`} className={event.past?styles.past:''}><time>{event.date}<br/>{event.time}</time><strong>{event.currency}</strong><span className={event.impact==='high'?styles.down:styles.warning}>{event.impact.toUpperCase()}</span><div>{event.title}<small>Actual {event.actual || '—'} · Forecast {event.forecast || '—'} · Previous {event.previous || '—'}</small></div><span>{event.past?'Released':'Upcoming'}</span></div>)}</div>:<p className={styles.empty}>{calendar?.status==='fresh'?'No scheduled events in this snapshot.':'Calendar data is unavailable.'}</p>}</details>
  <details ref={macroPanel} className={styles.disclosure} onToggle={e=>savePanel('fx-macro-open',e.currentTarget.open)}><summary><span>Macro Watch</span><small>Context {context?.status || 'missing'} · News {news?.status || 'missing'}</small></summary><div className={styles.macro}><div><h3>Central banks / data read</h3><p>Saved regime: USD {String((context?.data?.regime as Record<string,unknown> | undefined)?.usd || 'N/A')} · RISK {String((context?.data?.regime as Record<string,unknown> | undefined)?.risk || 'N/A')}</p><p className={styles.notice}>Regime updated {stamp(context?.generatedAt || null)}. Stale regime is excluded from current bias.</p>{analysis&&Object.values(analysis.macroRead.byCcy).map(row=><p key={row.ccy}><strong>{row.ccy} · {row.bank}</strong><span>{row.factShort || 'No measured surprise'}{row.nextTxt?` · Next: ${row.nextTxt}`:''}</span></p>)}</div><div><h3>Headlines</h3><p className={styles.notice}>Updated {stamp(news?.generatedAt || null)} · {news?.status || 'missing'}</p>{headlines.map((item,i)=><p key={i}>{item.url?<a href={item.url} target="_blank" rel="noopener noreferrer">{item.title} ↗</a>:item.title}<span>{item.source}</span></p>)}{!headlines.length&&<p>No cached headlines.</p>}</div></div></details>
  <details className={styles.disclosure}><summary>How to read the Tracker</summary><p className={styles.notice}>Range / ATR14 ≥ 1.5 indicates expansion. ATR5 / ATR14 ≥ 1.12 indicates rising volatility; ≤ 0.88 indicates falling volatility. 5D range / ATR14 below 1.4 indicates compression. ATR14 uses closed daily bars. Two-candle bias compares the latest close or forming price with the previous candle body: above → Long, below → Short, inside → Skip. The strip runs oldest to newest. Pattern percentages are fixed legacy heuristics, not validated win rates.</p></details>
  <p className={styles.footnote}>Watchlist highlights catalysts, volatility and compression; it is separate from Positions status. Forming D1 signals can change. DXY is an approximate synthetic basket. Manual refresh updates prices and calendar; regime and headlines follow the full digest.</p>
 </div>;
}
