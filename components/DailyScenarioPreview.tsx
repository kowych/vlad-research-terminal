'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {useLanguage} from './LanguageProvider';
import type {ScenarioPacket} from '@/lib/research/daily-scenario-packet';
import DailyScenarioPilot,{ScenarioAnalysisDetails,ScenarioTechnicalDetails,type PilotPreview} from './DailyScenarioPilot';
import styles from './DailyScenarioPreview.module.css';
export default function DailyScenarioPreview({pair,historicalPreview=false,legacyAnalysis,lastRefreshAt}:{pair:string;historicalPreview?:boolean;legacyAnalysis?:ReactNode;lastRefreshAt?:string|null}){
 const {locale}=useLanguage(),ru=locale==='ru',[sample,setSample]=useState<'current'|'historical'>(historicalPreview?'historical':'current'),[packet,setPacket]=useState<(ScenarioPacket&PilotPreview)|null>(null),[error,setError]=useState(false);
 useEffect(()=>{const controller=new AbortController();fetch('/api/daily-scenario/'+pair+'?sample='+sample,{signal:controller.signal,cache:'no-store'}).then(async r=>{if(r.status===404){if(!controller.signal.aborted)setError(true);return;}if(!r.ok)throw Error();const value=await r.json();if(!controller.signal.aborted)setPacket(value);}).catch(()=>{if(!controller.signal.aborted)setError(true);});return()=>controller.abort();},[pair,sample]);
 return <section className={styles.preview} data-scenario-preview={pair}>
  {!packet?<div><p role="status">{error?(ru?'Анализ недоступен':'Analysis unavailable'):(ru?'Загрузка…':'Loading…')}</p><p className={styles.refresh}>{ru?'Последний Refresh':'Last Refresh'}: {lastRefreshAt?<time dateTime={lastRefreshAt}>{new Date(lastRefreshAt).toLocaleString(ru?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})} · Europe/Warsaw</time>:'—'}</p></div>:<DailyScenarioPilot packet={packet} lastRefreshAt={lastRefreshAt}/>}
  <details data-observation-details><summary>{ru?'Подробности':'Details'}</summary>
   {historicalPreview&&<><p>{(['current','historical'] as const).map(mode=><button key={mode} aria-pressed={sample===mode} onClick={()=>{if(mode===sample)return;setPacket(null);setError(false);setSample(mode);}}>{mode==='current'?(ru?'Текущий снимок':'Current snapshot'):(ru?'Исторический срез':'Historical cutoff')}</button>)}</p>
   <p>{ru?'Исторический срез использует только известные к нему сведения. Дата свечи не равна дате её доступности системе.':'Historical samples include only information known by cutoff. Candle time is separate from system availability.'}</p>
   </>}{packet&&<><h4>{ru?'Исходный анализ · полная точность':'Original analysis · full precision'}</h4><ScenarioAnalysisDetails packet={packet}/></>}{legacyAnalysis&&<section data-legacy-analysis><h4>{ru?'История · прежний Daily':'History · previous Daily'}</h4>{legacyAnalysis}</section>}{packet&&<ScenarioTechnicalDetails packet={packet}/>}
  </details>
 </section>;
}
