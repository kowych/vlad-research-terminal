"use client";
import {dailyMarkets,type DailyMarket} from '@/lib/fx-tracker/daily-markets';
import {resolveInstrument} from '@/lib/market/catalog';
import {journalInstrument} from '@/lib/journal/instruments';
import {poiTag} from '@/lib/market/price-location';
import PairResearch from './PairResearch';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import {technicalReasons} from '@/lib/fx-tracker/presentation';
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {AssessedTrackerSnapshot} from "@/lib/market/context-contract";
import type { TrackerJob } from "@/lib/fx-tracker/types";
import styles from "./FxTracker.module.css";
import {dailyRiskLabel,visibleDailyRisk} from '@/lib/market/daily-risk';
const riskTime=(date:string,locale:string)=>new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(date));
import {availableMarketFilters, matchesMarketFilter, ASSET_FILTERS, matchesAssetFilter, type AssetFilter, type MarketFilter} from "@/lib/fx-tracker/presentation";
const active=(job:TrackerJob|null)=>!!job && ['queued','running'].includes(job.status);
function Card({row,snapshot,expanded,onExpanded,now}:{row:DailyMarket;snapshot:AssessedTrackerSnapshot;expanded:boolean;onExpanded:(open:boolean)=>void;now:string}) {
 const {t,locale}=useLanguage();
 const {card,point,instrumentId,symbol}=row;
 const instrument=resolveInstrument(instrumentId);
 const isFx=instrument?.assetClass==='fx'&&!!instrument.baseCurrency&&!!instrument.quoteCurrency;
 const risk=visibleDailyRisk(snapshot.dailyRisk?.[instrumentId],now);
 const firstRelease=risk?.events[0];
 const lines=card?.verdict.split('\n')??[];
 const bias=(lines[0]??'').replace('Bias - ','');
 return <article className={styles.card} data-instrument={symbol} data-instrument-id={instrumentId} data-state={row.state} data-screening={row.screening}>
  <details open={expanded} onToggle={e=>onExpanded(e.currentTarget.open)}><summary className={styles.cardTop}>
   <span className={styles.cardHeadline}><h2><I18nText>{symbol}</I18nText></h2>{risk?.state==='skip'&&<span className={styles.badge} data-risk={risk.state}><I18nText>{dailyRiskLabel(risk)}</I18nText></span>}<span className={styles.cardToggle} aria-hidden="true">{expanded?'−':'+'}</span></span>
   {point&&<span className={styles.poiTag} data-poi-tag={point.timeframe}><I18nText>{poiTag(point)}</I18nText></span>}
   {firstRelease&&<span className={styles.riskSummary}><span className={styles.releaseTitle} title={t(firstRelease.title)}><I18nText>{firstRelease.currency+' · '+firstRelease.title}</I18nText></span><time dateTime={firstRelease.scheduledAt}>~{riskTime(firstRelease.scheduledAt,locale)}</time></span>}
  </summary><div className={styles.cardBody}>
  {isFx?<PairResearch research={snapshot.pairResearch?.[instrumentId]} now={now}/>:card?<section className={styles.verdict} aria-label={t('Bias')}><p><strong><I18nText>{bias||'Unavailable'}</I18nText></strong></p><p><I18nText>{technicalReasons(card.verdict).filter(line=>!line.startsWith('D1 close-bias')).slice(0,2).join('. ')}</I18nText></p></section>:<PairResearch/>}
  <p><Link href={`/instruments/${instrumentId}?context=${snapshot.contextVersion.id}`}><I18nText>{"Context"}</I18nText></Link>{journalInstrument(instrumentId)&&<><I18nText>{" · "}</I18nText><Link href={`/journal?instrument=${encodeURIComponent(instrumentId)}`}><I18nText>Record in journal</I18nText></Link></>}</p>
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
 const [asset,setAsset]=useState<AssetFilter>('all');
 const [expanded,setExpanded]=useState<Set<string>>(new Set());
 const [search,setSearch]=useState('');
 const inFlight=useRef(false);
 const controller=useRef<AbortController|null>(null);
 const pollNow=useRef<()=>void>(()=>{});
 const jobRunning=active(job);
 const reviewing=active(job)&&job?.phase.startsWith('analysis');
 const analysis=useMemo(()=>snapshot?.assessment??null,[snapshot]);
 useEffect(()=>{
  let disposed=false,first=true,wasBusy=false,polling=false,rerun=false;
  let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   if(polling){rerun=true;return;}polling=true;
   const abort=new AbortController();controller.current=abort;let busy=false;
   try{
    const status=await fetch('/api/fx-tracker/refresh',{cache:'no-store',signal:abort.signal});
    if(!status.ok)throw Error('Refresh status is unavailable.');
    const state:{job:TrackerJob|null}=await status.json();busy=active(state.job);
    if(!disposed)setJob(state.job);
    // Poll cheap job state while working. Read the visible snapshot once on completion.
    if(!busy&&(!first||!initialSnapshot)||wasBusy&&!busy){
     const data=await fetch('/api/fx-tracker?view=daily',{cache:'no-store',signal:abort.signal});
     if(!data.ok)throw Error('Market cache is unavailable. Last saved values remain on screen.');
     const next:AssessedTrackerSnapshot=await data.json();
     if(!disposed){setSnapshot(next);setNow(next.observedAt);setError('');}
    }
   }catch(err){if(!disposed)setError(err instanceof Error?err.message:'Could not read market data.');}
   finally{polling=false;first=false;wasBusy=busy;if(!disposed){timer=setTimeout(poll,rerun?0:busy?3000:60000);rerun=false;}}
  }
  pollNow.current=()=>{clearTimeout(timer);void poll();};
  void poll();
  return ()=>{disposed=true;clearTimeout(timer);controller.current?.abort();pollNow.current=()=>{};};
 },[initialSnapshot]);
 const refresh=useCallback(async(scope?:string)=>{
  if(inFlight.current || active(job))return;
  inFlight.current=true;setStarting(true);setError('');
  try{
   const response=await fetch('/api/fx-tracker/refresh'+(scope?'?scope='+scope:''),{method:'POST'});
   const result=await response.json();
   if(!response.ok)throw new Error(result.message || 'Refresh could not be started.');
   setJob(result.job);pollNow.current();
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
 const assetRows=rows.filter(row=>matchesAssetFilter(row.instrumentId,asset));
 const availableFilters=availableMarketFilters(assetRows);
 const effectiveFilter=availableFilters.some(item=>item.value===filter)?filter:'all';
 const allCollapsed=!rows.some(c=>expanded.has(c.symbol));
 const cards=assetRows.filter(c=>matchesMarketFilter(c.state,effectiveFilter,c.screening) && c.symbol.toLowerCase().includes(search.trim().toLowerCase()));
 return <div className={styles.tracker}>
  {error&&<p className={styles.error} role="alert"><I18nText>{error}</I18nText></p>}
  <section className={styles.overview}><div className={styles.overviewHeader}>
  {analysis&&analysis.strength.ranking.length>0&&<section className={styles.strength} aria-label={t("Currency strength")}><h2><I18nText>{"Currency strength · 5D"}</I18nText></h2>{analysis.strength.ranking.map((row)=><span className={`${styles.currencyChip} ${row.avg>0.15?styles.positive:row.avg< -0.15?styles.negative:styles.neutralChip}`} key={row.ccy}><I18nText>{row.ccy}</I18nText> <strong><I18nText>{row.avg>=0?'+':''}</I18nText><I18nText>{row.avg.toFixed(1)}</I18nText><I18nText>{"%"}</I18nText></strong></span>)}</section>}
  <div className={styles.toolbar}>
   <button onClick={()=>void refresh('daily')} disabled={!refreshEnabled||starting||active(job)}><I18nText>{starting?'Starting…':active(job)&&!reviewing?'Refreshing…':'Refresh Data →'}</I18nText></button>
   <button onClick={()=>void refresh('analysis')} disabled={!refreshEnabled||starting||active(job)}><I18nText>{reviewing?'Reviewing…':'Update analysis'}</I18nText></button>
  </div>
  </div><div className={styles.overviewBody}>

  <div className={styles.filters}>
   <div className={styles.stateFilters} role="group" aria-label={t('Asset class')}>{ASSET_FILTERS.filter(item=>item.value==='all'||rows.some(row=>matchesAssetFilter(row.instrumentId,item.value))).map(item=><button key={item.value} type="button" aria-pressed={asset===item.value} onClick={()=>setAsset(item.value)}><I18nText>{item.label}</I18nText></button>)}</div>
   <div className={styles.stateFilters} role="group" aria-label={t("Market state")}>{availableFilters.map(item=><button key={item.value} type="button" aria-label={t(item.label)} aria-pressed={effectiveFilter===item.value} onClick={()=>setFilter(item.value)}><I18nText>{item.label}</I18nText><span className={styles.filterCount}><I18nText>{item.count}</I18nText></span></button>)}</div>
   <label className={styles.filterLabel}><I18nText>{"Instrument"}</I18nText><input aria-label={t("Find instrument")} placeholder={t("Search markets")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <span className={styles.marketCount}>{locale==='ru'?t(`${cards.length} markets`):`${cards.length} ${cards.length===1?'market':'markets'}`}</span>
   <button type="button" disabled={!rows.length} onClick={()=>setExpanded(allCollapsed?new Set(rows.map(c=>c.symbol)):new Set())}><I18nText>{allCollapsed?"Expand all":"Collapse all"}</I18nText></button>
  </div>
  <div className={styles.grid}>{snapshot&&cards.map(card=><Card key={card.instrumentId} row={card} snapshot={snapshot} expanded={expanded.has(card.symbol)} now={now} onExpanded={open=>setExpanded(previous=>{if(previous.has(card.symbol)===open)return previous;const next=new Set(previous);if(open)next.add(card.symbol);else next.delete(card.symbol);return next;})}/>)}</div>
  {!cards.length&&<p className={styles.empty}><I18nText>{rows.length?'No markets match this filter.':'No market data yet. Use Refresh Data to load the Tracker.'}</I18nText></p>}
  {snapshot?.markets.some(m=>m.status==='missing')&&<p className={styles.notice}><I18nText>{"Missing instruments: "}</I18nText><I18nText>{snapshot.markets.filter(m=>m.status==='missing').map(m=>m.instrument).join(', ')}</I18nText><I18nText>{". DXY needs all five basket constituents."}</I18nText></p>}
  </div></section>


 </div>;
}
