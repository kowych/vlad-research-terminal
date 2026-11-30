import 'server-only';
import {query} from '../database';
import {SMA_SOURCES} from '../fx-tracker/daily-sma-inputs';
import {FX_DAILY_SESSION} from '../market/utc-session';
import {CRYPTO_SMA_SESSION} from '../fx-tracker/daily-sma';
import type {PoiBar} from '../market/price-location';
import type {ZoneHistory} from './daily-ai-zones';
// One bounded archive read, SQL timestamp comparisons retain microseconds. Keep
// ALL revisions of each selected start; never DISTINCT ON an arbitrary revision.
export async function readDailyZoneHistory(cutoff:string,run:typeof query=query):Promise<ZoneHistory[]>{
 const sources=SMA_SOURCES.flatMap(s=>Object.entries(s.series).filter(([tf])=>tf==='H4'||s.kind==='crypto').map(([tf,series])=>({instrumentId:s.id,kind:s.kind,tf,series,sourceSession:s.kind==='crypto'?CRYPTO_SMA_SESSION:'twelve-data-utc-provider-v1'}))),bySeries=new Map(sources.map(s=>[s.series,s]));
 // A POI cache batch legitimately has no input-level series. The bar FK is
 // authoritative only with the existing cache/source identity contract intact.
 const {rows}=await run<PoiBar&{series:string;sourceSession:string}>(`with requested as materialized (
 select s.*,p.provider_symbol,p.definition->>'providerLabel' provider_label from unnest($1::text[],$4::text[],$5::text[],$6::text[]) s(slug,instrument,tf,session)
 join market_price_series p on p.slug=s.slug and p.timeframe=s.tf and p.session_id=s.session
 join market_instruments i on i.id=p.instrument_id and i.slug=s.instrument
 ), candidates as materialized (
 select v.*,s.instrument,s.tf,s.session,s.provider_symbol,s.provider_label from requested s
 cross join lateral(select distinct x.bar_start from market_interval_bar_revisions x
 cross join lateral(select r.id from market_input_revisions r where r.id=x.input_revision_id and r.identity_valid
 and (r.series_slug is null or r.series_slug=s.slug) and r.available_at<=$2::timestamptz and r.generated_at<=$2::timestamptz offset 0) k
 where x.series_slug=s.slug order by x.bar_start desc limit(case when s.slug=any($3::text[]) then 600 else 60 end)) recent
 cross join lateral(select b.* from market_interval_bar_revisions b where b.series_slug=s.slug and b.bar_start=recent.bar_start offset 0) v
 ), bindings as materialized (
 select distinct input_revision_id,series_slug,instrument,tf,session,provider_symbol,provider_label from candidates
 ), accepted as materialized (
 select s.input_revision_id,s.series_slug,r.available_at,r.generated_at from bindings s join market_input_revisions r on r.id=s.input_revision_id
 where r.identity_valid and (r.series_slug is null or r.series_slug=s.series_slug) and r.available_at<=$2::timestamptz and r.generated_at<=$2::timestamptz
 and (r.series_slug is not null or (r.payload @> jsonb_build_object('seriesId',s.series_slug,'instrumentId',s.instrument,
 'symbol',s.provider_symbol,'timeframe',s.tf,'sessionId',s.session,'timezone','UTC') and r.provider=s.provider_label
 and r.cache_key in ('poi:'||s.instrument||':'||s.tf,'poi:'||s.instrument||':'||s.tf||':history')))
 ) select v.id::text,v.input_revision_id::text "inputId",v.series_slug series,v.session "sourceSession",v.bar_start::text start,v.bar_end::text "end",v.open,v.high,v.low,v.close,r.available_at::text "availableAt",r.generated_at::text "collectedAt"
 from candidates v join accepted r on r.input_revision_id=v.input_revision_id and r.series_slug=v.series_slug order by v.series_slug,v.bar_start,r.generated_at,r.available_at,v.input_revision_id`,[sources.map(s=>s.series),cutoff,sources.filter(s=>s.tf==='H4').map(s=>s.series),sources.map(s=>s.instrumentId),sources.map(s=>s.tf),sources.map(s=>s.sourceSession)]);
 const result=SMA_SOURCES.map(s=>({instrumentId:s.id,kind:s.kind,H4:[] as PoiBar[],D1:[] as PoiBar[]}));
 for(const b of rows){const s=bySeries.get(b.series);if(!s)continue;const expected=s.kind==='crypto'?CRYPTO_SMA_SESSION:'twelve-data-utc-provider-v1';if(b.sourceSession!==expected)continue;const record=result.find(r=>r.instrumentId===s.instrumentId)!;record[s.tf as 'H4'|'D1'].push({...b,...Object.fromEntries(['start','end'].map(k=>[k,new Date(b[k as keyof PoiBar] as string).toISOString()])),sessionId:s.kind==='crypto'?CRYPTO_SMA_SESSION:FX_DAILY_SESSION});}
 return result;
}
