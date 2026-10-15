import 'server-only';
import {isRedNews} from './red-news';
import {query} from '@/lib/database';
import {POI_SCOPE,POI_RULES,POI_NEAR_ATR,assessPoi,type PoiBar,type PriceLocation,type PoiSeries} from './price-location';
import type {SharedCalendar} from '../calendar/service.server';
import type {CacheRecord} from '../fx-tracker/types';
import {resolveInstrument} from './catalog';
export async function readPriceLocation(asOf:string,records:CacheRecord[],calendar:SharedCalendar,run:typeof query=query):Promise<PriceLocation>{
 const ids=POI_SCOPE.flatMap(i=>['H4','D1'].map(tf=>i.id+'.twelvedata.poi.'+tf.toLowerCase()+'.v1'));
 const result=await run<{id:string;input_id:string;series_slug:string;bar_start:string;bar_end:string;open:number;high:number;low:number;close:number;available_at:string}>(`select distinct on(v.series_slug,v.bar_start) v.id::text,v.input_revision_id::text input_id,v.series_slug,v.bar_start::text,v.bar_end::text,v.open,v.high,v.low,v.close,r.available_at::text
 from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id
 where v.series_slug=any($1::text[]) and r.available_at<=$2 and r.generated_at<=$2 and v.bar_start<=$2
 and v.bar_start>=case when v.series_slug like '%.h4.v1' then $2::timestamptz-interval '3 years 7 days' else $2::timestamptz-interval '5 years 7 days' end
 order by v.series_slug,v.bar_start,r.generated_at desc,r.available_at desc,r.id desc`,[ids,asOf]);
 const rejected=await run<{cache_key:string;n:number}>(`select cache_key,count(*)::int n from market_input_revisions where cache_key like 'poi:%' and available_at<=$1 and generated_at<=$1 and jsonb_array_length(coalesce(payload->'rejected','[]'::jsonb))>0 group by cache_key`,[asOf]);
 const groups=new Map<string,PoiBar[]>();for(const b of result.rows){const rows=groups.get(b.series_slug)??[];rows.push({id:b.id,inputId:b.input_id,start:new Date(b.bar_start).toISOString(),end:new Date(b.bar_end).toISOString(),open:b.open,high:b.high,low:b.low,close:b.close,availableAt:new Date(b.available_at).toISOString()});groups.set(b.series_slug,rows);}
 const rows=POI_SCOPE.map(item=>{
  const series={} as PoiSeries;for(const tf of ['H4','D1'] as const){series[tf]=groups.get(item.id+'.twelvedata.poi.'+tf.toLowerCase()+'.v1')??[];const record=records.find(r=>r.key==='poi:'+item.id+':'+tf);series[tf==='H4'?'h4CheckedAt':'d1CheckedAt']=record?.generatedAt??null;}
  const row=assessPoi(item.id,item.symbol,series,asOf);if(rejected.rows.some(r=>r.cache_key.startsWith('poi:'+item.id+':')))row.issues.push('source-quarantine');
  if(row.state==='current'&&row.issues.length)row.state='partial';
  const currencies=resolveInstrument(item.id)?.exposures.filter(e=>e.kind==='currency').map(e=>e.target)??[];
  const revisions=new Map<string,typeof calendar.events[number]>();for(const e of calendar.events){if(Date.parse(e.availableAt)>Date.parse(asOf)||Date.parse(e.observedAt)>Date.parse(asOf))continue;const old=revisions.get(e.occurrenceId);if(!old||e.observedAt>old.observedAt)revisions.set(e.occurrenceId,e);}
  const releases=[...revisions.values()].filter(e=>currencies.includes(e.currency)&&isRedNews(e)&&Date.parse(e.providerTimestamp)>=Date.parse(asOf)&&Date.parse(e.providerTimestamp)<=Date.parse(asOf)+72*3600000).sort((a,b)=>a.providerTimestamp.localeCompare(b.providerTimestamp));
  const release=releases[0];row.news=release?{title:release.title,currency:release.currency,at:release.providerTimestamp,id:release.occurrenceId}:null;
  row.newsStatus=calendar.coverage.acquiredAt&&Date.parse(asOf)-Date.parse(calendar.coverage.acquiredAt)<=21600000&&!calendar.hasMore?'retained':'check';
  return row;
 });return {rules:POI_RULES,nearAtr:POI_NEAR_ATR,asOf,rows};
}
