import 'server-only';
import {topMetrics,type MetricDefinition} from '@/data/metrics';
import {query} from '@/lib/database';
import {readMacroRows,healthForRow,type SeriesRow} from '@/lib/market/macro-rows.server';
import {readMarketPrices} from '@/lib/market/prices.server';
import {macroFxSeries} from '@/lib/market/macro-fx';
import type {MetricCoverage,CoverageDashboardResponse,CoverageState} from './coverage';
function assess(def:MetricDefinition,row?:SeriesRow):MetricCoverage{
 if(!row)return {key:def.key,label:def.label,status:'MISSING',reason:'No saved observations.'};
 const health=healthForRow(row);
 const supported=def.acceptedSourceTypes.includes(row.source_type as 'official'|'international'|'market')&&def.acceptedFrequencies.includes(row.frequency as 'daily'|'weekly'|'monthly'|'quarterly');
 const status:CoverageState=!supported?'PARTIAL':health.status==='CURRENT'?'LIVE':health.status==='DELAYED'?'DELAYED':'PARTIAL';
 return {key:def.key,label:def.label,status,reason:!supported?'Structural baseline.':health.reason,sourceName:row.source_name,sourceType:row.source_type as MetricCoverage['sourceType'],frequency:row.frequency,periodStart:row.period_start,asOfDate:row.as_of_date};
}
export async function getCoverageDashboard():Promise<CoverageDashboardResponse>{
 const [rows,{rows:countries}]=await Promise.all([readMacroRows(null,false),query<{iso2:string;name:string}>('select iso2,name from countries where active order by name')]);
 const book=await readMarketPrices().catch(()=>null);
 const coverage=countries.map(country=>{
  const local=rows.filter(r=>r.iso2===country.iso2);
  const metrics=topMetrics.map(def=>{
   const row=def.seriesSlugs.map(slug=>local.find(r=>r.slug===slug)).find(Boolean);
   const result=assess(def,row);
   if(def.key==='fx-usd'&&book){
    const history=row?{slug:row.slug,name:row.name,unit:row.unit,sourceName:row.source_name,freshness:'DELAYED' as const,latest:{date:row.period_start,value:Number(row.value)},asOfDate:row.as_of_date,ingestedAt:row.ingested_at,points:[]}:undefined;
    const fx=macroFxSeries(country.iso2,book,history);
    if(fx?.fxQuote)return {...result,status:fx.freshness==='CURRENT'?'LIVE' as const:'DELAYED' as const,reason:fx.freshness==='CURRENT'?'Shared Daily quote.':'Shared Daily quote delayed.',sourceName:fx.sourceName,sourceType:'market' as const,frequency:'daily' as const,periodStart:fx.latest.date,asOfDate:fx.asOfDate};
   }
   return result;
  });
  const status:CoverageState=metrics.every(m=>m.status==='LIVE')?'LIVE':metrics.some(m=>m.status==='DELAYED')?'DELAYED':metrics.every(m=>m.status==='MISSING')?'MISSING':'PARTIAL';
  return {...country,status,liveMetricCount:metrics.filter(m=>m.status==='LIVE').length,metrics};
 }).sort((a,b)=>b.liveMetricCount-a.liveMetricCount||a.name.localeCompare(b.name));
 return {generatedAt:new Date().toISOString(),countries:coverage};
}
