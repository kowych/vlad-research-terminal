'use client';
import {useEffect,useState} from 'react';
import {useLanguage} from './LanguageProvider';
import {historyWindows,type HistoryMonths,type EconomyHistory as History} from '@/lib/research/economy-history';
export default function EconomyHistory({economy}:{economy:string}){
 const {t}=useLanguage();const [open,setOpen]=useState(false),[months,setMonths]=useState<HistoryMonths>(36),[data,setData]=useState<History|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!open)return;const controller=new AbortController();let active=true;
  (async()=>{try{const response=await fetch('/api/macro/economies/'+encodeURIComponent(economy)+'/history?months='+months,{signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error();const value=await response.json();if(active){setData(value);setFailed(false);}}catch{if(active)setFailed(true);}})();
  return()=>{active=false;controller.abort();};
 },[economy,months,open]);
 const current=data?.economy===economy&&data.months===months?data:null;
 return <details className="mb-6 rounded border border-[var(--border)] p-3" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary className="cursor-pointer text-sm">{t('Observation history')} · {t('1–3 years')}</summary>
  {open&&<div className="mt-4 grid gap-3 text-xs">
   <div className="flex gap-2" role="group" aria-label={t('History window')}>{historyWindows.map(value=><button key={value} aria-pressed={months===value} className="rounded border border-[var(--border)] px-3 py-2" onClick={()=>{setMonths(value);setFailed(false);}}>{value/12}Y</button>)}</div>
   <p>{t('Latest known vintages. Not an as-released backtest.')}</p>
   <p>{t('Includes reporting periods overlapping this window.')}</p>
   <p className="opacity-65">{t('History is not yet included in published assessments.')}</p>
   {failed?<p role="status">{t('History unavailable.')}</p>:!current?<p role="status">{t('Loading history…')}</p>:<>
    <p>{current.start} – {current.cutoff.slice(0,10)} · {t('Actual coverage varies by series.')}</p>
    {current.series.map(series=><details key={series.seriesId} className="rounded border border-[var(--border)] p-2">
     <summary className="cursor-pointer break-words">{series.name} · {series.source} · {t('Observations')}: {series.points.length} · {series.points[0]?.period??'—'} – {series.points.at(-1)?.periodEnd??series.points.at(-1)?.period??'—'}</summary>
     <p className="my-2 break-words">{series.unit} · {series.frequency} · {series.externalId}</p>
     {series.points.length===0?<p>{t('No observations in this window.')}</p>:<div className="max-h-64 overflow-auto"><table className="w-full text-left"><thead><tr><th>{t('Period')}</th><th>{t('Source value')}</th><th>{t('Known at')}</th></tr></thead><tbody>{series.points.map(point=><tr key={point.id}><td className="pr-3">{point.period}{point.periodEnd&&point.periodEnd!==point.period?' – '+point.periodEnd:''}</td><td className="pr-3">{point.value} · {point.unit}<span className="block opacity-50">{point.unitBasis==='current-series-definition'?t('Current series definition'):''}</span></td><td className="break-all">{point.knownAt}<span className="block opacity-50">{point.id}</span></td></tr>)}</tbody></table></div>}
    </details>)}
   </>}
  </div>}
 </details>;
}
