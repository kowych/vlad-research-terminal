// Copied over the worker ONLY in an owned, network-denied test preview.
import './macro-worker-env.mjs';
import {moduleUrl} from './server-module-loader.mjs';
import assert from 'node:assert/strict';
const url=new URL(process.env.DATABASE_URL);assert.equal(url.port,'55432');assert.equal(url.pathname,'/research_test');assert.equal(process.env.RESEARCH_TEST_ISOLATED,'1');
const {query}=await import(moduleUrl(new URL('../lib/database.ts',import.meta.url)));
const {saveDailyAttempt,saveDailyDisplay}=await import(moduleUrl(new URL('../lib/fx-tracker/daily-publication.server.ts',import.meta.url)));
const {closeRefreshScenario}=await import(moduleUrl(new URL('../lib/research/daily-scenario-refresh.server.ts',import.meta.url)));
const {executeDailyRefresh,DAILY_STAGES}=await import(moduleUrl(new URL('../lib/fx-tracker/manual-refresh.ts',import.meta.url)));
const id=process.argv[2];
try{
 const {rows}=await query("update fx_tracker_refresh_jobs set status='running',phase='daily-full:prices',updated_at=clock_timestamp(),total=$2 where id=$1 and status='queued' returning id",[id,DAILY_STAGES.length]);assert.equal(rows.length,1);
 const mode=(await query("select payload->>'mode' mode from fx_tracker_cache where key='daily:test:mode'")).rows[0]?.mode;
 if(mode==='kill'){
  await query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('fixture:worker-pid',clock_timestamp(),'fixture','fixture',$1) on conflict(key) do update set payload=excluded.payload",[{pid:process.pid}]);
  await new Promise(resolve=>setTimeout(resolve,30000));
 }
 const attempt={jobId:id,startedAt:new Date().toISOString(),finishedAt:null,status:'running',stages:{}};
 const save=async value=>{await saveDailyAttempt(value);const n=Object.keys(value.stages).length;await query("update fx_tracker_refresh_jobs set phase=$2,completed=$3,updated_at=clock_timestamp() where id=$1",[id,'daily-full:'+(DAILY_STAGES[n]??'finishing'),n]);};
 await executeDailyRefresh(attempt,async name=>{await new Promise(r=>setTimeout(r,350));return mode==='partial'&&name==='calendar'?{status:'failed',reason:'Next week unavailable'}:mode==='partial'&&name==='pairs'?{status:'blocked',reason:'Calendar incomplete',blockedPairs:['eur-usd']}:{status:name==='pairs'?'rejected':'complete',...(mode==='warning'&&name==='news'?{warnings:['Fixture item quarantined']}:{} )};},save);
 const saved=(await query("select payload from fx_tracker_cache where key='daily:manual:display'")).rows[0].payload;
 await saveDailyDisplay(saved,attempt);
 await query("update fx_tracker_refresh_jobs set status=$2,phase=$3,finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1",[id,attempt.status,'daily-full:'+attempt.status]);
}finally{await closeRefreshScenario(id);await globalThis.macroPool?.end();}
