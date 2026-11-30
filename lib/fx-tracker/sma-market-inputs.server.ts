import 'server-only';
import {createHash} from 'node:crypto';
import {databaseTransaction} from '../database';
import {calendarIdentity} from './sma-calendar';
import {calculateSessionSma,type HourlySource} from './sma-market-inputs';
import {saveDailySma} from './daily-sma.server';
// Explicit preparation entry point. Not imported by the live Refresh worker and
// does not enable any source, fetch prices, claim allowance, or reinterpret history.
export async function savePreparedSessionSma(source:HourlySource,requestId:string,cutoff=source.acquiredAt){
 calculateSessionSma(source,cutoff); // Validate before preserving any input.
 const exact=[source.instrumentId,source.symbol,source.instrumentType,source.timeZone,source.contractId,source.acquiredAt,source.inputId,calendarIdentity(source.calendar),source.bars.map(b=>[b.id,b.inputId,b.start,b.end,b.open,b.high,b.low,b.close,b.availableAt,b.collectedAt])];
 const digest=createHash('sha256').update(JSON.stringify(exact)).digest('hex'),key='daily:sma-session:input:'+requestId+':'+source.instrumentId;
 const revision=await databaseTransaction(async c=>{
  await c.query('select pg_advisory_xact_lock(hashtext($1))',[key]);
  const previous=(await c.query<{payload:{digest:string}}>('select payload from fx_tracker_cache where key=$1',[key])).rows[0];
  if(previous){if(previous.payload.digest!==digest)throw Error('Session input request identity already used');}
  else await c.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research session preparation','saved-candles',$2)",[key,{digest,source}]);
  const row=(await c.query<{id:string;availableAt:string}>(`select id::text,available_at::text "availableAt" from market_input_revisions where cache_key=$1 order by available_at desc,id desc limit 1`,[key])).rows[0];
  if(!row||Date.parse(row.availableAt)>Date.parse(cutoff))throw Error('Session source not known at cutoff');return row;
 });
 const knownAt=new Date(Math.max(Date.parse(source.acquiredAt),Date.parse(revision.availableAt))).toISOString();
 const bound={...source,inputId:revision.id,bars:source.bars.map(b=>({...b,inputId:revision.id,availableAt:knownAt}))};
 const state=calculateSessionSma(bound,cutoff);
 await saveDailySma({[source.instrumentId]:state},requestId);return state;
}
