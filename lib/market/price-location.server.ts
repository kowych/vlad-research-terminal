import {calculateTracker} from '../fx-tracker/calculations';
import {localDay} from '../calendar/view';
import {fxDailyBars,FX_DAILY_SESSION} from './utc-session';
import {assessSetupStructure,type SetupStructure} from './daily-bias';
import 'server-only';
import {isRedNews} from './red-news';
import {query} from '@/lib/database';
import {POI_SCOPE,POI_RULES,POI_NEAR_ATR,assessPoi,type PoiBar,type PriceLocation,type PoiSeries} from './price-location';
import type {SharedCalendar} from '../calendar/service.server';
import type {CacheRecord} from '../fx-tracker/types';
import {resolveInstrument} from './catalog';
export async function readPriceLocation(asOf:string,records:CacheRecord[],calendar:SharedCalendar,run:typeof query=query):Promise<PriceLocation>{
 const ids=POI_SCOPE.flatMap(i=>['H4','D1'].map(tf=>i.id+'.twelvedata.poi.'+tf.toLowerCase()+'.v1'));
 const result=await run<{id:string;input_id:string;series_slug:string;bar_start:string;bar_end:string;open:number;high:number;low:number;close:number;available_at:string;collected_at:string}>(`select distinct on(v.series_slug,v.bar_start) v.id::text,v.input_revision_id::text input_id,v.series_slug,v.bar_start::text,v.bar_end::text,v.open,v.high,v.low,v.close,r.available_at::text,r.generated_at::text collected_at
 from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id
 where v.series_slug=any($1::text[]) and r.available_at<=$2 and r.generated_at<=$2 and v.bar_start<=$2
 and v.bar_start>=case when v.series_slug like '%.h4.v1' then $2::timestamptz-interval '3 years 7 days' else $2::timestamptz-interval '5 years 7 days' end
 order by v.series_slug,v.bar_start,r.generated_at desc,r.available_at desc,r.id desc`,[ids,asOf]);
 const currentKeys=POI_SCOPE.flatMap(i=>['H4','D1'].map(tf=>'poi:'+i.id+':'+tf));
 const rejected=await run<{cache_key:string;n:number}>(`with latest as (
 select distinct on(cache_key) cache_key,payload from market_input_revisions
 where cache_key=any($2::text[]) and available_at<=$1 and generated_at<=$1
 order by cache_key,generated_at desc,available_at desc,id desc)
 select cache_key,jsonb_array_length(coalesce(payload->'rejected','[]'::jsonb))::int n from latest
 where jsonb_array_length(coalesce(payload->'rejected','[]'::jsonb))>0`,[asOf,currentKeys]);
 const groups=new Map<string,PoiBar[]>();for(const b of result.rows){const rows=groups.get(b.series_slug)??[];rows.push({id:b.id,inputId:b.input_id,start:new Date(b.bar_start).toISOString(),end:new Date(b.bar_end).toISOString(),open:b.open,high:b.high,low:b.low,close:b.close,availableAt:new Date(b.available_at).toISOString(),collectedAt:new Date(b.collected_at).toISOString()});groups.set(b.series_slug,rows);}
 const structures:Record<string,SetupStructure>={};
 const rows=POI_SCOPE.map(item=>{
  const series={} as PoiSeries;for(const tf of ['H4','D1'] as const){series[tf]=groups.get(item.id+'.twelvedata.poi.'+tf.toLowerCase()+'.v1')??[];const record=records.find(r=>r.key==='poi:'+item.id+':'+tf);series[tf==='H4'?'h4CheckedAt':'d1CheckedAt']=record?.generatedAt??null;}
  const isFx=resolveInstrument(item.id)?.assetClass==='fx';
  if(isFx){series.D1=fxDailyBars(series.H4,asOf);series.d1CheckedAt=series.h4CheckedAt;}
  structures[item.id]=assessSetupStructure(series,asOf);
  if(isFx)structures[item.id].sessionId=FX_DAILY_SESSION;
  const row=assessPoi(item.id,item.symbol,series,asOf);
  if(isFx&&structures[item.id].status==='current'){
   const bars=fxDailyBars(series.H4,asOf,true).slice(-35).reverse();
   const values=bars.map(b=>({datetime:b.sessionDate!,open:String(b.open),high:String(b.high),low:String(b.low),close:String(b.close)}));
   const sessions=Object.fromEntries(bars.map(b=>[b.sessionDate!,{start:b.start,end:b.end,closed:Date.parse(b.end)<=Date.parse(b.collectedAt??b.availableAt)}]));
   const events=calendar.events.filter(e=>localDay(e.providerTimestamp)===localDay(asOf)&&Date.parse(e.availableAt)<=Date.parse(asOf)&&Date.parse(e.observedAt)<=Date.parse(asOf)).map(e=>({...e,impact:e.impact.toLowerCase()}));
   const classified=calculateTracker({pairs:{[item.symbol]:values},todayEvents:events,weekEvents:[]},asOf,{extraPairs:[item.symbol],sessions:{[item.symbol]:sessions}}).cards.find((c:{pair:string})=>c.pair===item.symbol);
   row.marketState=classified?.state;
  }
  if(rejected.rows.some(r=>r.cache_key.startsWith('poi:'+item.id+':')&&(!isFx||r.cache_key.endsWith(':H4'))))row.issues.push('source-quarantine');
  if(row.state==='current'&&row.issues.length)row.state='partial';
  const currencies=resolveInstrument(item.id)?.exposures.filter(e=>e.kind==='currency').map(e=>e.target)??[];
  const revisions=new Map<string,typeof calendar.events[number]>();for(const e of calendar.events){if(Date.parse(e.availableAt)>Date.parse(asOf)||Date.parse(e.observedAt)>Date.parse(asOf))continue;const old=revisions.get(e.occurrenceId);if(!old||e.observedAt>old.observedAt)revisions.set(e.occurrenceId,e);}
  const releases=[...revisions.values()].filter(e=>currencies.includes(e.currency)&&isRedNews(e)&&Date.parse(e.providerTimestamp)>=Date.parse(asOf)&&Date.parse(e.providerTimestamp)<=Date.parse(asOf)+72*3600000).sort((a,b)=>a.providerTimestamp.localeCompare(b.providerTimestamp));
  const release=releases[0];row.news=release?{title:release.title,currency:release.currency,at:release.providerTimestamp,id:release.occurrenceId}:null;
  row.newsStatus=calendar.coverage.acquiredAt&&Date.parse(asOf)-Date.parse(calendar.coverage.acquiredAt)<=21600000&&!calendar.hasMore?'retained':'check';
  return row;
 });return {rules:POI_RULES,nearAtr:POI_NEAR_ATR,asOf,rows,structures};
}
