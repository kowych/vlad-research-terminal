import 'server-only';
import {createHash} from 'node:crypto';
import {query,databaseTransaction} from '../database';
import {resolveInstrument} from '../market/catalog';
import {DAILY_INSTRUMENT_IDS,dailyScopeBoard} from './daily-scope';
import {type PoiBar} from '../market/price-location';
import {calculateDailySma,retainDailySma,DAILY_SMA_VERSION,type DailySmaBoard,type DailySmaState} from './daily-sma';
import {SMA_SOURCES,SMA_DEFERRED_INPUTS,smaSource,smaSourceBlocker,type SmaInputResult} from './daily-sma-inputs';
export const DAILY_SMA_PREFIX='daily:sma20:current:';
export async function readDailySma(run:typeof query=query):Promise<DailySmaBoard>{const {rows}=await run<{key:string;payload:DailySmaState}>("select key,payload from fx_tracker_cache where key like 'daily:sma20:current:%'");return Object.fromEntries(rows.filter(r=>r.payload&&r.key===DAILY_SMA_PREFIX+r.payload.instrumentId&&r.payload.version===DAILY_SMA_VERSION&&!!resolveInstrument(r.payload.instrumentId)).map(r=>[r.payload.instrumentId,r.payload]));}
export async function readDailySmaForDaily(run:typeof query=query){return dailyScopeBoard(await readDailySma(run));}
// Reads only the existing native interval archive, independently of all optional
// news/macro/monetary and archived scenario interpretation.
export async function collectDailySma(cutoff:string,run:typeof query=query,bootstrap=false):Promise<DailySmaBoard>{
 const series=SMA_SOURCES.flatMap(i=>Object.values(i.series).filter((s):s is string=>!!s));
 // A bounded set of distinct starts, retaining every known revision for each
 // start so the shared conflict/finalization checks cannot be bypassed by LIMIT.
 const {rows}=await run<PoiBar&{series:string}>(`select v.id::text,v.input_revision_id::text "inputId",v.series_slug series,v.bar_start::text start,v.bar_end::text "end",v.open,v.high,v.low,v.close,r.available_at::text "availableAt",r.generated_at::text "collectedAt" from unnest($1::text[]) s(slug)
 cross join lateral (select distinct x.bar_start from market_interval_bar_revisions x join market_input_revisions k on k.id=x.input_revision_id where x.series_slug=s.slug and k.identity_valid and k.available_at<=$2 and k.generated_at<=$2 order by x.bar_start desc limit (case when s.slug=any($3::text[]) then 150 else 24 end)) recent
 join market_interval_bar_revisions v on v.series_slug=s.slug and v.bar_start=recent.bar_start join market_input_revisions r on r.id=v.input_revision_id where r.identity_valid and r.available_at<=$2 and r.generated_at<=$2 order by v.series_slug,v.bar_start,r.generated_at,r.available_at,r.id`,[series,cutoff,SMA_SOURCES.filter(s=>s.kind==='fx').map(s=>s.series.H4)]);
 const groups=new Map<string,PoiBar[]>();for(const raw of rows){const b={...raw,...Object.fromEntries(['start','end','availableAt','collectedAt'].map(k=>[k,new Date(raw[k as keyof PoiBar] as string).toISOString()]))};const group=groups.get(raw.series)??[];const sourceSession=raw.series==='xau-usd.twelvedata.sydney.d1.v1'?'td-xau-sydney-day-v1':undefined;group.push(sourceSession?{...b,sessionId:sourceSession}:b);groups.set(raw.series,group);}
 const ids=DAILY_INSTRUMENT_IDS;
 return Object.fromEntries(ids.map(id=>{const source=smaSource(id),h4=groups.get(source?.series.H4??'')??[],d1=groups.get(source?.series.D1??'')??[];const known=h4.map(b=>Math.max(Date.parse(b.availableAt),Date.parse(b.collectedAt??b.availableAt)));const at=bootstrap&&known.length?new Date(Math.max(...known)).toISOString():cutoff;const state=calculateDailySma(id,h4,d1,resolveInstrument(id)?.assetClass==='fx',at,cutoff,source?.kind==='crypto');if(!source)for(const tf of ['H4','D1'] as const)state.attempt[tf].reason=smaSourceBlocker(id);for(const tf of ['H4','D1'] as const)if(state.attempt[tf].status!=='available'&&SMA_DEFERRED_INPUTS[id+':'+tf])state.attempt[tf].reason=SMA_DEFERRED_INPUTS[id+':'+tf];return [id,state];}));
}
export async function saveDailySma(board:DailySmaBoard,requestId:string){
 await databaseTransaction(async client=>{for(const next of Object.values(board)){
  const key=DAILY_SMA_PREFIX+next.instrumentId;await client.query('select pg_advisory_xact_lock(hashtext($1))',[key]);
  const previous=(await client.query<{payload:DailySmaState}>('select payload from fx_tracker_cache where key=$1',[key])).rows[0]?.payload;
  const state=retainDailySma(previous,next),digest=createHash('sha256').update(JSON.stringify(next)).digest('hex');
  const receipt=await client.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research SMA20','saved-candles',$2) on conflict(key) do nothing returning key",['daily:sma20:history:'+requestId+':'+next.instrumentId,{requestId,digest,state}]);
  if(!receipt.rows.length)continue;
  await client.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research SMA20','saved-candles',$2) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload",[key,state]);
 }});
}
export async function updateDailySma(requestId:string,inputs:SmaInputResult[]=[],requested:string[]=[]){
 const finishedAt=new Date().toISOString(),board=await databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return collectDailySma(finishedAt,client.query.bind(client) as typeof query);});
 for(const state of Object.values(board)){
  const source=smaSource(state.instrumentId),relevant=inputs.filter(r=>r.instrumentId===state.instrumentId);
  const missing=requested.filter(key=>key.startsWith(state.instrumentId+':')&&!relevant.some(r=>key===r.instrumentId+':'+r.timeframe)).map(key=>({instrumentId:state.instrumentId,timeframe:key.split(':')[1] as 'H4'|'D1',status:'failed' as const,reason:'Acquisition worker did not report completion'}));
  const failed=[...relevant,...missing].filter(r=>r.status==='failed');
  for(const tf of ['H4','D1'] as const){const failure=failed.find(r=>r.timeframe===tf||source?.kind==='fx'&&r.timeframe==='H4');if(failure){state.attempt[tf]={...state.attempt[tf],status:'unavailable',reason:'Source attempt failed: '+failure.reason,bias:null,cross:null};delete state.accepted[tf];}}
  state.attempt.jobId=requestId;state.attempt.finishedAt=source?relevant.map(r=>r.finishedAt).filter((s):s is string=>!!s).sort().at(-1)??finishedAt:null;
  state.attempt.sourceErrors=failed.map(r=>r.timeframe+': '+r.reason+('receiptKey' in r&&r.receiptKey?'; receipt '+r.receiptKey:''));
  const available=['H4','D1'].filter(tf=>state.attempt[tf as 'H4'|'D1'].status==='available').length;
  state.attempt.dataStatus=!source?'unconfigured':available===2?'updated':available===1?'partial':'retained';
 }
 await saveDailySma(board,requestId);return board;
}
