import 'server-only';
import path from 'node:path';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {query} from '../database';
import {localDay} from '../calendar/view';
import {activeResearchContract} from '../research/pair-research-contract.server';
import {HTF_VALIDITY_VERSION} from '../research/pair-research-validity';
import type {AssessedTrackerSnapshot} from '../market/context-contract';
import {DailyReadCache} from './daily-read-cache';

// A single retained-data worker reuses loaded modules and the DB pool across cache
// expirations. This is execution reuse, not another snapshot/source cache.
type ThreadState={generation:string;worker:Worker;idle?:ReturnType<typeof setTimeout>};
const threads=globalThis as unknown as {researchDailyThread?:ThreadState;researchDailyQueue?:Promise<unknown>};
export function calculateDailyInWorker(generation='standalone'):Promise<AssessedTrackerSnapshot>{
 const work=(threads.researchDailyQueue??Promise.resolve()).catch(()=>{}).then(()=>new Promise<AssessedTrackerSnapshot>((resolve,reject)=>{
  let state=threads.researchDailyThread;
  if(state&&state.generation!==generation){clearTimeout(state.idle);void state.worker.terminate();threads.researchDailyThread=undefined;state=undefined;}
  if(!state){state={generation,worker:new Worker(path.join(process.cwd(),'scripts/daily-snapshot-worker.mjs'))};threads.researchDailyThread=state;state.worker.on('error',()=>{if(threads.researchDailyThread===state)threads.researchDailyThread=undefined;});state.worker.on('exit',()=>{if(threads.researchDailyThread===state)threads.researchDailyThread=undefined;});}
  const current=state,worker=current.worker;clearTimeout(current.idle);worker.ref();let done=false;
  const finish=(error?:Error,value?:AssessedTrackerSnapshot)=>{if(done)return;done=true;clearTimeout(timer);worker.off('message',message);worker.off('error',failed);worker.off('exit',exited);
   if(error){if(threads.researchDailyThread===current)threads.researchDailyThread=undefined;void worker.terminate();reject(error);}
   else{worker.unref();current.idle=setTimeout(()=>{if(threads.researchDailyThread===current){threads.researchDailyThread=undefined;void worker.terminate();}},120000);current.idle.unref();resolve(value!);}
  };
  const message=(m:{ok:boolean;snapshot?:AssessedTrackerSnapshot})=>m.ok?finish(undefined,m.snapshot):finish(Error('Daily calculation unavailable'));
  const failed=()=>finish(Error('Daily worker unavailable'));
  const exited=(code:number)=>finish(Error('Daily worker exited '+code));
  const timer=setTimeout(()=>finish(Error('Daily calculation timed out')),30000);timer.unref();
  worker.once('message',message);worker.once('error',failed);worker.once('exit',exited);worker.postMessage('calculate');
 }));threads.researchDailyQueue=work;return work;
}
export function dailyCacheUntil(s:AssessedTrackerSnapshot){
 let until=Date.parse(s.observedAt)+60000;
 for(const risk of Object.values(s.dailyRisk??{})){
  until=Math.min(until,Date.parse(risk.assessedAt)+90000);
  for(const event of risk.events){const at=Date.parse(event.scheduledAt);if(at>Date.parse(s.observedAt))until=Math.min(until,at);}
 }
 for(const research of Object.values(s.pairResearch??{}))if(research.current){
  const expires=(research as typeof research&{validUntil?:string}).validUntil;
  if(!expires||!Number.isFinite(Date.parse(expires)))return 0;
  until=Math.min(until,Date.parse(expires));
 }
 return Number.isFinite(until)?until:0;
}
export async function dailySourceKey(){
 const [result,contract]=await Promise.all([query<{version:unknown;expiry:string|null}>(`select jsonb_build_array(
  (select jsonb_build_array(count(*),max(available_at)) from market_input_revisions where available_at<=clock_timestamp()),
  (select count(*) from market_interval_bar_revisions),
  (select count(*) from market_bar_revisions),
  (select jsonb_build_array(count(*),max(ingested_at)) from observations where ingested_at<=clock_timestamp()),
  (select jsonb_build_array(count(*),max(attempted_at),max(checked_at)) from macro_series_refresh_state),
  (select jsonb_build_array(count(*),count(*) filter(where valid_until>clock_timestamp()),max(checked_at)) from macro_official_release_checks where checked_at<=clock_timestamp()),
  (select jsonb_build_array(count(*),max(available_at)) from calendar_source_snapshots where available_at<=clock_timestamp()),
  (select jsonb_build_array(count(*),max(available_at)) from calendar_result_source_snapshots where available_at<=clock_timestamp()),
  (select jsonb_build_array(count(*),max(available_at)) from calendar_event_revisions where available_at<=clock_timestamp()),
  (select jsonb_build_array(max(updated_at),max(last_successful_check_at),max(results_successful_check_at)) from calendar_refresh_state),
  (select count(*) from calendar_release_period_evidence),
  (select jsonb_build_array(count(*),max(published_at)) from news_context_versions where as_of<=clock_timestamp() and published_at<=clock_timestamp()),
  (select jsonb_build_array(count(*),max(updated_at)) from daily_pair_research_runs),
  (select jsonb_build_array(count(*),max(created_at)) from daily_pair_research_withdrawals where created_at<=clock_timestamp())
 ) version,(select min(valid_until)::text from macro_official_release_checks where valid_until>clock_timestamp()) expiry`),activeResearchContract()]);
 const row=result.rows[0];
 return {runtimeKey:contract.hash,key:createHash('sha256').update(JSON.stringify(['daily-read-v2',process.cwd(),process.env.DATABASE_URL,localDay(new Date().toISOString()),contract.hash,HTF_VALIDITY_VERSION,row.version])).digest('hex'),expiry:row.expiry?Date.parse(row.expiry):Infinity};
}
type State={runtimeKey:string;version:string;cache:DailyReadCache<AssessedTrackerSnapshot>;lastAccess:number;timer?:ReturnType<typeof setInterval>;warming:boolean};
const shared=globalThis as unknown as {researchDailyRead?:State};
function state(){
 if(!shared.researchDailyRead||shared.researchDailyRead.version!=='daily-read-v2'){if(shared.researchDailyRead?.timer)clearInterval(shared.researchDailyRead.timer);const s:State={runtimeKey:'',version:'daily-read-v2',lastAccess:0,warming:false,cache:null!};s.cache=new DailyReadCache(()=>calculateDailyInWorker(s.runtimeKey),dailyCacheUntil);shared.researchDailyRead=s;}
 return shared.researchDailyRead;
}
export async function readDailySnapshot(background=false){
 const s=state();if(!background)s.lastAccess=Date.now();
 // Check DB health and source generation even for a cache hit. A source change,
 // withdrawal, contract change or proof expiry never waits for the time TTL.
 const source=await dailySourceKey();s.runtimeKey=source.runtimeKey;
 const result=await s.cache.read(source.key,background,source.expiry);
 if(!background&&!s.timer&&process.env.NODE_ENV!=='test'&&process.env.AUTO_DATA_REFRESH_ENABLED!=='0'){
  s.timer=setInterval(()=>{if(s.warming||Date.now()-s.lastAccess>120000)return;s.warming=true;void readDailySnapshot(true).catch(()=>{}).finally(()=>{s.warming=false;});},45000);s.timer.unref();
 }
 return {snapshot:result.value,cache:result.state};
}
