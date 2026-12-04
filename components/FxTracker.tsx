"use client";
import {dailyMarkets,type DailyMarket} from '@/lib/fx-tracker/daily-markets';
import {resolveInstrument} from '@/lib/market/catalog';
import {dailyScopeMarkets,inDailyScope} from '@/lib/fx-tracker/daily-scope';
import {journalInstrument} from '@/lib/journal/instruments';
import {poiTag} from '@/lib/market/price-location';
import {useDailyAi,DailyAiCard,dailyAiCutoff} from './DailyAi';
import type {DailyAiState} from '@/lib/research/daily-ai';
import DailySma,{DailySmaCross} from './DailySma';
import DailyCalendarReminder from './DailyCalendarReminder';
import useDailyCalendar from './useDailyCalendar';
import {dailyReminders,nextDailyCalendarChange,type DailyReminder} from '@/lib/fx-tracker/daily-calendar';
import {hasCurrentSchedule} from '@/lib/calendar/schedule';
import type {DailySmaBoard,DailySmaState} from '@/lib/fx-tracker/daily-sma';
import PairResearch from './PairResearch';
import {isDailyPairPaused,NZD_ANALYSIS_PAUSED} from '@/lib/research/daily-universe';
import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";

import {technicalReasons} from '@/lib/fx-tracker/presentation';
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {AssessedTrackerSnapshot} from "@/lib/market/context-contract";
import type {DailyUpdateState,DailyStageName} from '@/lib/fx-tracker/daily-publication';
import {dailyStageReason} from '@/lib/fx-tracker/manual-refresh';
import type {PublicationState} from '@/lib/public-site/snapshot';
import type { TrackerJob } from "@/lib/fx-tracker/types";
import styles from "./FxTracker.module.css";
import {dailyRiskLabel,visibleDailyRisk} from '@/lib/market/daily-risk';
import {FRESHNESS_POLICY} from '@/lib/market/freshness';
const riskTime=(date:string,locale:string)=>new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(date));
import {availableMarketFilters, matchesMarketFilter, ASSET_FILTERS, matchesAssetFilter, type AssetFilter, type MarketFilter} from "@/lib/fx-tracker/presentation";
const active=(job:TrackerJob|null)=>!!job && ['queued','running'].includes(job.status);
// Owner presentation only; consumes existing reads without changing their timing.
export function ownerDailyNotice({value,review,now,starting,job,update,publication,error,ru}:{value:ReturnType<typeof useDailyAi>;review:DailyAiState|null;now:string;starting:boolean;job:TrackerJob|null;update:DailyUpdateState;publication:PublicationState|null;error:string;ru:boolean}){
 const say=(r:string,e:string)=>ru?r:e,latest=value.view?.latest,attempt=update.attempt,cutoff=review?dailyAiCutoff(review,ru):null;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
 const newData=!!review&&!!attempt&&attempt.jobId!==review.jobId&&Date.parse(attempt.finishedAt??attempt.startedAt)>Date.parse(review.snapshot!.asOf.localFacts);
 const running=starting||active(job)||latest?.status==='running',failed=latest?.status==='failed'||latest?.status==='data-blocked';
 const retained=!!review&&(running||failed||value.error||!!error||review.day!==day||newData),messages:string[]=[];let alert=false;
 const unknown=value.view?.unknownAttempts?.find(u=>u.canContinue)??value.view?.unknownAttempts?.find(u=>u.runId===latest?.id||latest?.error==='assistant-unknown-usage-needs-review');
 if(unknown?.canContinue||latest?.unknownCalls&&latest.status!=='running'&&!unknown?.acknowledgementId){messages.push(say('Запрос прерван, стоимость неизвестна. Автоповтора нет.','Request interrupted; cost unknown. No automatic retry.')+(review?' '+say('Показан обзор от ','Showing review from ')+cutoff+'.':''));alert=true;}
 else if(unknown?.acknowledgementId&&latest?.status!=='running'){messages.push(say('Запрос прерван, стоимость неизвестна. Продолжение подтверждено; новый обзор запускается обычным Refresh.','Request interrupted; cost unknown. Continuation confirmed; use the normal Refresh for a new review.'));}
 else if(value.error){messages.push(review?say('Не удалось проверить обновление AI; показан обзор от ','AI update could not be checked; showing review from ')+cutoff+'.':say('Сохранённый AI временно недоступен.','Saved AI temporarily unavailable.'));alert=true;}
 else if(running)messages.push(review?say('Обновление выполняется; показан AI от ','Updating; showing AI from ')+cutoff+'.':latest?.status==='running'?say('Данные сохранены; AI-вывод готовится.','Data saved; AI conclusions are being prepared.'):say('Обновление выполняется.','Updating.'));
 else if(failed){messages.push(review?say('Новый AI-вывод не получен; показан обзор от ','New AI conclusions unavailable; showing review from ')+cutoff+'. '+say('Автоповтора нет.','No automatic retry.'):latest?.status==='data-blocked'?say('Для нового AI недостаточно данных.','Not enough data for new AI conclusions.'):say('AI-вывод не получен. Автоповтора нет.','AI conclusions unavailable. No automatic retry.'));alert=true;}
 else if(latest?.status==='unavailable'){messages.push(say('Текущие AI-выводы недоступны; данные сохранены.','Current AI conclusions unavailable; data saved.'));alert=true;}
 else if(review?.status==='partial')messages.push(say('AI-выводы доступны для ','AI conclusions available for ')+review.result!.instruments.length+'/17.');
 else if(!value.view)messages.push(say('Загрузка сохранённого AI…','Loading saved AI…'));
 else if(!review)messages.push(say('AI-вывод ещё не сохранён.','No saved AI conclusion yet.'));
 else if(retained)messages.push(say('Показан сохранённый AI от ','Showing saved AI from ')+cutoff+say('; нового вывода нет.','; no newer conclusion.'));
 if(value.confirmationError){messages.push(say('Продолжение не подтверждено. Повторите явное подтверждение; AI-запрос не запускался.','Continuation was not confirmed. Try the explicit confirmation again; no AI request was started.'));alert=true;}
 if(error){messages.push(say('Не удалось проверить обновление данных; сохранённые данные доступны.','Data update could not be checked; saved data retained.'));alert=true;}
 else if(attempt&&!['running','succeeded'].includes(attempt.status)){
  const labels:Record<string,[string,string]>={prices:['цены','prices'],sma:['свечи','candles'],news:['новости','news'],policy:['ставки','policy'],calendar:['календарь','calendar'],macro:['макро','macro']};
  const affected=Object.entries(attempt.stages).filter(([name,r])=>labels[name]&&r&&['partial','failed','blocked'].includes(r.status)).map(([name])=>say(...labels[name]));
  const blocked=[...new Set(Object.values(attempt.stages).flatMap(r=>r?.blockedPairs??[]))];
  messages.push((attempt.status==='failed'?say('Обновление данных не завершено','Data update did not complete'):say('Данные обновлены частично','Data partly updated'))+(affected.length?': '+affected.join(', '):'')+'.'+(blocked.length?' '+say('Недоступны: ','Unavailable: ')+blocked.map(id=>resolveInstrument(id)?.label??id).join(', ')+'.':''));alert=true;
 }
 const warnings=Object.entries(attempt?.stages??{}).filter(([,s])=>s?.warnings?.length).map(([name])=>({news:say('новости','news'),policy:say('ставки','policy'),calendar:say('календарь','calendar'),prices:say('цены','prices')}[name]??say('данные','data')));
 if(warnings.length)messages.push(say('Предупреждения источников: ','Source warnings: ')+[...new Set(warnings)].join(', ')+'.');
 if(publication?.status==='failed'){messages.push(say('Публичная версия не обновлена; прежняя сохранена.','Public version not updated; previous version retained.'));alert=true;}
 return {message:messages.join(' '),alert,retained};
}
export function DailyInstrumentCard({row,snapshot,expanded,onExpanded,now,publicSnapshot=false,ownerPanel=false,smaState,maMode=false,reminders=[],dailyAi,retainedAi=false}:{dailyAi?:DailyAiState|null;retainedAi?:boolean;reminders?:DailyReminder[];smaState?:DailySmaState;maMode?:boolean;ownerPanelKey?:string;pilotPrimary?:boolean;ownerPanel?:boolean;publicSnapshot?:boolean;row:DailyMarket;snapshot:AssessedTrackerSnapshot|null;expanded:boolean;onExpanded:(open:boolean)=>void;now:string}) {
 const {t,locale}=useLanguage();
 const {card,point,instrumentId,symbol}=row;
 const compact=maMode&&!publicSnapshot,priority=compact&&!!dailyAi?.result?.highlights.includes(instrumentId)&&!!dailyAi.snapshot?.instruments[instrumentId]&&!!dailyAi.result.instruments.find(e=>e.instrumentId===instrumentId);
 const instrument=resolveInstrument(instrumentId);
 const isFx=instrument?.assetClass==='fx'&&!!instrument.baseCurrency&&!!instrument.quoteCurrency;
 const risk=visibleDailyRisk(snapshot?.dailyRisk?.[instrumentId],now);
 const firstRelease=risk?.events[0];
 const lines=card?.verdict.split('\n')??[];
 const bias=(lines[0]??'').replace('Bias - ','');
 const savedAnalysis=snapshot?<>
  {ownerPanel&&risk?.state==='skip'&&<p><I18nText>{dailyRiskLabel(risk)}</I18nText>{firstRelease&&<> · <I18nText>{firstRelease.currency+' · '+firstRelease.title}</I18nText> · {riskTime(firstRelease.scheduledAt,locale)}</>}</p>}
  {ownerPanel&&point&&<p><I18nText>{poiTag(point)}</I18nText></p>}
  {isFx?<PairResearch instrumentId={instrumentId} research={snapshot.pairResearch?.[instrumentId]} now={now}/>:card?<section className={styles.verdict} aria-label={t('Bias')}><p><strong><I18nText>{bias||'Unavailable'}</I18nText></strong></p><p><I18nText>{technicalReasons(card.verdict).filter(line=>!line.startsWith('D1 close-bias')).slice(0,2).join('. ')}</I18nText></p><p><I18nText>{Date.parse(now)-Date.parse(snapshot.markets.find(m=>m.instrumentId===instrumentId)?.generatedAt??'')>FRESHNESS_POLICY.maxAgeMs?'Saved analysis · stale':'Saved analysis'}</I18nText>{' · '}<time dateTime={snapshot.observedAt}>{riskTime(snapshot.observedAt,locale)}</time></p></section>:<PairResearch/>}
 </>:null;
 const actions=<p><Link prefetch={maMode?false:undefined} href={`/instruments/${instrumentId}${snapshot?.contextVersion?.id?'?context='+snapshot.contextVersion.id:''}`}><I18nText>{"Context"}</I18nText></Link>{!publicSnapshot&&journalInstrument(instrumentId)&&<><I18nText>{" · "}</I18nText><Link prefetch={maMode?false:undefined} href={`/journal?instrument=${encodeURIComponent(instrumentId)}`}><I18nText>Record in journal</I18nText></Link></>}</p>;
 return <article className={styles.card} data-scenario-open={expanded&&!!ownerPanel||undefined} data-instrument={symbol} data-instrument-id={instrumentId} data-state={row.state} data-screening={row.screening}>
  <details open={expanded} onToggle={e=>onExpanded(e.currentTarget.open)}><summary className={styles.cardTop}>
   <span className={styles.cardHeadline}><h2><I18nText>{symbol}</I18nText></h2>{!maMode&&isDailyPairPaused(instrumentId)&&<span className={styles.badge} title={t(NZD_ANALYSIS_PAUSED)}><I18nText>Analysis paused</I18nText></span>}{!ownerPanel&&risk?.state==='skip'&&<span className={styles.badge} data-risk={risk.state}><I18nText>{dailyRiskLabel(risk)}</I18nText></span>}{priority&&<span className={styles.priorityDot} role="img" aria-label={retainedAi?(locale==='ru'?'Приоритет сохранённого AI от ':'Saved AI priority from ')+dailyAiCutoff(dailyAi!,locale==='ru'):(locale==='ru'?'Приоритет AI':'AI priority')}/>}</span>
   {!ownerPanel&&point&&<span className={styles.poiTag} data-poi-tag={point.timeframe}><I18nText>{poiTag(point)}</I18nText></span>}
   {!ownerPanel&&firstRelease&&<span className={styles.riskSummary}><span className={styles.releaseTitle} title={t(firstRelease.title)}><I18nText>{firstRelease.currency+' · '+firstRelease.title}</I18nText></span><time dateTime={firstRelease.scheduledAt}>~{riskTime(firstRelease.scheduledAt,locale)}</time></span>}
   {maMode&&!compact&&<DailySmaCross state={smaState} now={now}/>}
  </summary>
  <DailyCalendarReminder reminders={reminders}/><div className={styles.cardBody}>
  {compact?<DailyAiCard state={dailyAi} instrumentId={instrumentId} retained={retainedAi}/>:maMode?<DailySma state={smaState} legacy={savedAnalysis}/>:savedAnalysis}
  {actions}
  </div></details>
  <DailyCalendarReminder reminders={reminders}/>
 </article>;
}
export default function FxTracker({initialSnapshot,initialNow,refreshEnabled,initialRevalidating=false,initialUpdate={lastSuccessfulAt:null,attempt:null},publicSnapshot=false,ownerScenarioPairs,scenarioPreviewMode=false,initialSma={},maMode=false}:{initialSma?:DailySmaBoard;maMode?:boolean;scenarioPreviewMode?:boolean;ownerScenarioPairs?:string[];initialSnapshot:AssessedTrackerSnapshot|null;initialNow:string;refreshEnabled:boolean;initialRevalidating?:boolean;initialUpdate?:DailyUpdateState;publicSnapshot?:boolean}) {
 const {t,locale}=useLanguage();
 const compact=maMode&&!publicSnapshot;
 const [snapshot,setSnapshot]=useState(initialSnapshot);
 const [sma,setSma]=useState(initialSma);
 void scenarioPreviewMode;
 const [localState,setLocalState]=useState<'ready'|'rebuilding'|'retained'>(initialRevalidating?'rebuilding':'ready');
 const [now,setNow]=useState(initialNow);
 const calendar=useDailyCalendar(!publicSnapshot),reloadCalendar=calendar.reload;
 useEffect(()=>{if(publicSnapshot)return;const at=nextDailyCalendarChange(calendar.data?.events??[],now),timer=setTimeout(()=>setNow(new Date().toISOString()),Math.max(1,at-Date.now()+1));return()=>clearTimeout(timer);},[publicSnapshot,calendar.data,now]);
 useEffect(()=>{if(publicSnapshot)return;const tick=()=>setNow(new Date().toISOString());tick();const timer=setInterval(tick,30000);window.addEventListener('focus',tick);window.addEventListener('pageshow',tick);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);window.removeEventListener('focus',tick);window.removeEventListener('pageshow',tick);document.removeEventListener('visibilitychange',tick);};},[publicSnapshot]);
 const [job,setJob]=useState<TrackerJob|null>(null);
 const dailyAi=useDailyAi(maMode&&!publicSnapshot,(job?.id??'')+':'+(job?.status??'')+':'+(job?.phase??''));
 const [error,setError]=useState('');
 const [starting,setStarting]=useState(false);
 const [filter,setFilter]=useState<MarketFilter>('all');
 const [asset,setAsset]=useState<AssetFilter>('all');
 const [expanded,setExpanded]=useState<Set<string>>(new Set());
 const [search,setSearch]=useState('');
 const inFlight=useRef(false);
 const controller=useRef<AbortController|null>(null);
 const pollNow=useRef<()=>void>(()=>{});
 const [update,setUpdate]=useState(initialUpdate);
 const [publication,setPublication]=useState<PublicationState|null>(null);
 const analysis=useMemo(()=>snapshot?.assessment??null,[snapshot]);
 useEffect(()=>{
  if(publicSnapshot)return;
  let disposed=false,first=true,wasBusy=false,polling=false,rerun=false;
  let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   if(polling){rerun=true;return;}polling=true;
   const abort=new AbortController();controller.current=abort;let busy=false;
   try{
    const status=await fetch('/api/fx-tracker/refresh',{cache:'no-store',signal:abort.signal});
    if(!status.ok)throw Error('Refresh status is unavailable.');
    const state:{job:TrackerJob|null;update?:DailyUpdateState;publication?:PublicationState|null}=await status.json();busy=active(state.job);
    if(!disposed&&state.update)setUpdate(state.update);
    if(!disposed&&state.publication)setPublication(state.publication);
    if(!disposed)setJob(state.job);
    if(wasBusy&&!busy)reloadCalendar();
    // Instrument attempts complete before optional context stages. Read the
    // saved SMA board while running, independently of the archived snapshot.
    if(maMode){const result=await fetch('/api/daily-sma',{cache:'no-store',signal:abort.signal});if(!result.ok)throw Error('Saved SMA20 unavailable');const board:DailySmaBoard=await result.json();if(!disposed){setSma(board);setNow(new Date().toISOString());setLocalState('ready');setError('');}}
    // The public/legacy display keeps its separate existing reader.

    if(!maMode&&(first&&initialRevalidating||!busy&&(!first||!initialSnapshot)||wasBusy&&!busy)){
     const data=await fetch('/api/fx-tracker?view=daily',{cache:'no-store',signal:abort.signal});
     if(!data.ok)throw Error('Market cache is unavailable. Last saved values remain on screen.');
     const next:AssessedTrackerSnapshot=await data.json();
     if(!disposed){setSnapshot(next);setNow(new Date().toISOString());setLocalState('ready');setError('');}
    }
   }catch(err){if(!disposed){setLocalState(value=>value==='ready'?value:'retained');setError(err instanceof Error?err.message:'Could not read market data.');}}
   finally{polling=false;first=false;wasBusy=busy;if(!disposed){timer=setTimeout(poll,rerun?0:busy?3000:60000);rerun=false;}}
  }
  pollNow.current=()=>{clearTimeout(timer);void poll();};
  void poll();
  return ()=>{disposed=true;clearTimeout(timer);controller.current?.abort();pollNow.current=()=>{};};
 },[initialSnapshot,initialRevalidating,publicSnapshot,maMode,reloadCalendar]);
 const refresh=useCallback(async(scope?:string)=>{
  if(inFlight.current || active(job))return;
  inFlight.current=true;setStarting(true);setError('');
  try{
   const response=await fetch('/api/fx-tracker/refresh'+(scope?'?scope='+scope:''),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({language:locale})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.message || 'Refresh could not be started.');
   setJob(result.job);pollNow.current();
  }catch(err){setError(err instanceof Error?err.message:'Refresh failed.');}
  finally{inFlight.current=false;setStarting(false);}
 },[job,locale]);
 const rows=useMemo(()=>dailyScopeMarkets(maMode?[]:dailyMarkets(analysis?.cards??[],snapshot?.priceLocation,now).filter(row=>!publicSnapshot||analysis?.cards.some(c=>c.instrumentId===row.instrumentId))),[analysis,snapshot,now,publicSnapshot,maMode]);
 const assetFilters=ASSET_FILTERS.filter(item=>item.value==='all'||rows.some(row=>matchesAssetFilter(row.instrumentId,item.value)));
 const effectiveAsset=assetFilters.some(item=>item.value===asset)?asset:'all';
 const assetRows=rows.filter(row=>matchesAssetFilter(row.instrumentId,effectiveAsset));
 const availableFilters=availableMarketFilters(assetRows);
 const effectiveFilter=maMode?'all':availableFilters.some(item=>item.value===filter)?filter:'all';
 const allCollapsed=!rows.some(c=>expanded.has(c.symbol));
 const cards=assetRows.filter(c=>matchesMarketFilter(c.state,effectiveFilter,c.screening) && c.symbol.toLowerCase().includes(search.trim().toLowerCase()));
 const reminders=useMemo(()=>Object.fromEntries(rows.map(row=>[row.instrumentId,dailyReminders(calendar.data?.events??[],row.instrumentId,now)])),[rows,calendar.data,now]);
 const calendarNotice=calendar.error?(calendar.data?'Calendar update unavailable. Showing the last loaded data.':'Calendar is temporarily unavailable.'):calendar.data?.hasMore?'Some archived events exceed the read limit.':calendar.data&&!hasCurrentSchedule(calendar.data.coverage.scheduleWeeks,now)?'Current week is not loaded.':null;
 const selected=dailyAi.view?.selected;
 const displayedReview=compact&&selected&&['completed','partial','unavailable'].includes(selected.status)&&selected.unknownCalls===0&&selected.result&&selected.snapshot?selected:null;
 const aiNotice=ownerDailyNotice({value:dailyAi,review:displayedReview,now,starting,job,update,publication,error,ru:locale==='ru'});
 return <div className={compact?styles.tracker+' '+styles.compactOwner:styles.tracker}>
  {!maMode&&!snapshot&&<p role="status"><I18nText>{'No saved Daily results yet.'}</I18nText></p>}
  <section className={styles.overview}>
  {!compact&&<div className={styles.statusRow}>
   {!maMode&&snapshot&&<p className={styles.snapshotMeta} role="status" data-daily-snapshot={localState}>
    <I18nText>Snapshot</I18nText>{' · '}<time dateTime={snapshot.observedAt}>{riskTime(snapshot.observedAt,locale)}</time>{' · Europe/Warsaw'}
    {!publicSnapshot&&update.display?.observedAt===snapshot.observedAt&&update.display.status&&<strong data-snapshot-completion={update.display.status}>{locale==='ru'?(update.display.status==='complete'?'Полный':'Неполный'):(update.display.status==='complete'?'Complete':'Incomplete')}</strong>}
   </p>}
   {!maMode&&!publicSnapshot&&update.attempt&&Date.parse(update.attempt.startedAt)>Date.parse(snapshot?.observedAt??'1970-01-01')&&<p className={styles.attemptMeta} data-latest-attempt>
    <I18nText>Latest attempt</I18nText>{' · '}<time dateTime={update.attempt.finishedAt??update.attempt.startedAt}>{riskTime(update.attempt.finishedAt??update.attempt.startedAt,locale)}</time>{' · '}<I18nText>{update.attempt.status==='running'?'In progress':update.attempt.status==='succeeded'?'Completed':'Incomplete attempt'}</I18nText>
   </p>}
   {!publicSnapshot&&<details className={styles.refreshDetails}><summary><I18nText>Details</I18nText></summary>
    <div className={styles.detailBody}>
     <p><I18nText>Last complete refresh</I18nText>{': '}{update.lastSuccessfulAt?<time dateTime={update.lastSuccessfulAt}>{riskTime(update.lastSuccessfulAt,locale)}</time>:<I18nText>Not completed yet</I18nText>}{' · Europe/Warsaw'}</p>
     {snapshot&&!update.display?.status&&<p><I18nText>Snapshot completion was not recorded.</I18nText></p>}
     {localState!=='ready'&&<p><I18nText>Showing saved results; only the owner can refresh.</I18nText></p>}
     {error&&<p className={styles.error}><I18nText>{error}</I18nText></p>}
     {update.attempt&&<>
      <p><I18nText>Latest attempt</I18nText>{': '}<time dateTime={update.attempt.finishedAt??update.attempt.startedAt}>{riskTime(update.attempt.finishedAt??update.attempt.startedAt,locale)}</time>{' · '}<I18nText>{update.attempt.status==='succeeded'?'Completed':update.attempt.status==='running'?'In progress':'Incomplete attempt'}</I18nText></p>
      <ul>{Object.entries(update.attempt.stages).map(([name,r])=><li key={name}><strong>{name==='publication'&&refreshEnabled&&ownerScenarioPairs?.length?(locale==='ru'?'Прежний Daily · сохранение':'Legacy Daily · saved result'):t(name==='sma'?'SMA20':name==='publication'?'Daily result':name)}{': '}{t(r!.status)}</strong>{name==='publication'&&refreshEnabled&&ownerScenarioPairs?.length&&<p>{locale==='ru'?'Статус прежнего Daily; принятые сценарии проверяются отдельно и не требуют нового monetary review.':'Legacy Daily status; verified scenarios are assessed separately and do not require a new monetary review.'}</p>}{r!.reason&&<p>{t(dailyStageReason(update.attempt!,name as DailyStageName))}</p>}{r!.warnings?.map(w=><p key={w}><I18nText>Source warning</I18nText>{': '}{w}</p>)}{!!r!.blockedPairs?.length&&<p>{r!.blockedPairs.map(id=>resolveInstrument(id)?.label??id).join(', ')}</p>}</li>)}</ul>
     </>}
     {refreshEnabled&&publication&&<p data-publication-status><I18nText>Public snapshot</I18nText>{': '}<I18nText>{publication.status}</I18nText>{publication.finishedAt&&<> · <time dateTime={publication.finishedAt}>{riskTime(publication.finishedAt,locale)}</time></>}{publication.reason&&<> · <I18nText>{publication.reason==='account-not-connected'?'Prepared locally; connect Cloudflare to publish.':publication.reason==='upload-failed'?'Upload failed; the previous public version remains.':'Snapshot preparation failed; the previous public version remains.'}</I18nText></>}{publication.lastPublishedAt&&<> · <I18nText>Last publication</I18nText>{': '}{riskTime(publication.lastPublishedAt,locale)}</>}</p>}
    </div>
   </details>}
  </div>}
  {!compact&&!publicSnapshot&&(starting||active(job))&&<p className={styles.refreshProgress} role="status"><I18nText>{starting?'Starting…':'Refreshing…'}</I18nText>{active(job)&&<> · <I18nText>{job?.phase.replace('daily-full:','')??'Queued'}</I18nText>{' · '}{job?.completed}/{job?.total}</>}</p>}
  {!compact&&error&&<p className={styles.error} role="alert"><I18nText>Refresh needs attention. See Details.</I18nText></p>}
  {calendarNotice&&!publicSnapshot&&<p className={styles.notice} role="status" data-daily-calendar-notice><I18nText>{calendarNotice}</I18nText></p>}
  <div className={styles.filters}>
   <div className={styles.assetToolbar}>
    <div className={styles.stateFilters} role="group" aria-label={t('Asset class')}>{assetFilters.map(item=><button key={item.value} type="button" aria-pressed={effectiveAsset===item.value} onClick={()=>setAsset(item.value)}><I18nText>{item.label}</I18nText></button>)}</div>
    {!publicSnapshot&&refreshEnabled&&<button className={styles.refreshButton} onClick={()=>void refresh()} disabled={starting||active(job)}><I18nText>{starting?'Starting…':active(job)?'Refreshing…':'Refresh'}</I18nText></button>}
    {compact&&aiNotice.message&&<p className={styles.compactNotice} role={aiNotice.alert?'alert':'status'} aria-live={aiNotice.alert?'assertive':'polite'}>{aiNotice.message}{' '}{dailyAi.view?.unknownAttempts?.find(u=>u.canContinue)&&!starting&&!active(job)&&dailyAi.view.latest?.status!=='running'&&<button type="button" className={styles.refreshButton} disabled={dailyAi.confirming} onClick={()=>{const u=dailyAi.view?.unknownAttempts.find(u=>u.canContinue);if(u)void dailyAi.confirmUnknown(u.invocationId);}}>{locale==='ru'?(dailyAi.confirming?'Подтверждение…':'Разрешить новый ручной обзор при неизвестной стоимости'):(dailyAi.confirming?'Confirming…':'Allow a new manual review with this cost still unknown')}</button>}</p>}
   </div>
   {!maMode&&analysis&&analysis.strength.ranking.length>0&&<section className={styles.strength} aria-label={t("Currency strength")}><h2><I18nText>{"Currency strength · 5D"}</I18nText></h2>{analysis.strength.ranking.map((row)=><span className={`${styles.currencyChip} ${row.avg>0.15?styles.positive:row.avg< -0.15?styles.negative:styles.neutralChip}`} key={row.ccy}><I18nText>{row.ccy}</I18nText> <strong><I18nText>{row.avg>=0?'+':''}</I18nText><I18nText>{row.avg.toFixed(1)}</I18nText><I18nText>{"%"}</I18nText></strong></span>)}</section>}
   {!maMode&&<div className={styles.stateFilters} role="group" aria-label={t("Market state")}>{availableFilters.map(item=><button key={item.value} type="button" aria-label={t(item.label)} aria-pressed={effectiveFilter===item.value} onClick={()=>setFilter(item.value)}><I18nText>{item.label}</I18nText><span className={styles.filterCount}><I18nText>{item.count}</I18nText></span></button>)}</div>}
   <div className={styles.searchRow}>
    <label className={styles.filterLabel}><I18nText>{"Instrument"}</I18nText><input aria-label={t("Find instrument")} placeholder={t("Search markets")} value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <span className={styles.marketCount}>{locale==='ru'?t(`${cards.length} markets`):`${cards.length} ${cards.length===1?'market':'markets'}`}</span>
    <button type="button" disabled={!rows.length} onClick={()=>setExpanded(allCollapsed?new Set(rows.map(c=>c.symbol)):new Set())}><I18nText>{allCollapsed?"Expand all":"Collapse all"}</I18nText></button>
   </div>
  </div>
  <div className={styles.overviewBody}>
  <div className={styles.grid}>{(maMode||snapshot)&&cards.map(card=><DailyInstrumentCard reminders={reminders[card.instrumentId]} maMode={maMode} smaState={sma[card.instrumentId]} ownerPanel={maMode||!publicSnapshot&&ownerScenarioPairs?.includes(card.instrumentId)} dailyAi={displayedReview} retainedAi={aiNotice.retained} key={card.instrumentId} publicSnapshot={publicSnapshot} row={card} snapshot={snapshot} expanded={expanded.has(card.symbol)} now={now} onExpanded={open=>setExpanded(previous=>{if(previous.has(card.symbol)===open)return previous;const next=new Set(previous);if(open)next.add(card.symbol);else next.delete(card.symbol);return next;})}/>)}</div>
  {!cards.length&&<p className={styles.empty}><I18nText>{rows.length?'No markets match this filter.':'No market data yet. Use Refresh Data to load the Tracker.'}</I18nText></p>}
  {!maMode&&snapshot?.markets.some(m=>inDailyScope(m.instrumentId)&&m.status==='missing')&&<p className={styles.notice}><I18nText>{"Missing instruments: "}</I18nText><I18nText>{snapshot.markets.filter(m=>inDailyScope(m.instrumentId)&&m.status==='missing').map(m=>m.instrument).join(', ')}</I18nText></p>}
  </div></section>


 </div>;
}
