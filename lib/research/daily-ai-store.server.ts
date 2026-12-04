import {dailyInterruptionView} from './daily-ai-execution.server';
import {readDailyUnknownCosts} from './assistant-ledger.server';
import {readDailyTranslation} from './daily-ai-localization.server';
import 'server-only';
import {query,databaseTransaction} from '../database';
import {pilotHash} from './ai-context-pilot-store.server';
import {validPilotId} from './ai-context-pilot';
import {DAILY_AI_VERSION,dailyAiDay,dailyAiPrior,type DailyAiState} from './daily-ai';
export const dailyAiKey=(id:string)=>'daily-ai:request:'+id;
export async function claimDailyAi(jobId:string,language:'ru'|'en'){
 if(!validPilotId(jobId))throw Error('invalid-refresh-id');
 return databaseTransaction(async c=>{
  await c.query("select pg_advisory_xact_lock(hashtextextended('ai-context-pilot:claim',0))");
  const prior=(await c.query<{payload:{state:DailyAiState}}>('select payload from fx_tracker_cache where key=$1',[dailyAiKey(jobId)])).rows[0];if(prior)return {claimed:false,state:prior.payload.state};
  if((await c.query('select 1 from fundamental_assessment_runs where id=$1',[jobId])).rowCount)return {claimed:false,state:await loadDailyAi(jobId)};
  const job=(await c.query<{status:string;phase:string;at:string}>('select status,phase,clock_timestamp()::text at from fx_tracker_refresh_jobs where id=$1',[jobId])).rows[0];
  const attempt=(await c.query<{attempt:{jobId:string;status:string;finishedAt:string|null}}>("select payload->'attempt' attempt from fx_tracker_cache where key='daily:manual:state'")).rows[0]?.attempt;
  if(!job||job.status!=='running'||!job.phase.startsWith('daily-full:')||attempt?.jobId!==jobId||!attempt.finishedAt||!['succeeded','partial'].includes(attempt.status))throw Error('saved-refresh-required-before-ai');
  const at=new Date(job.at).toISOString(),state:DailyAiState={id:jobId,rootId:jobId,jobId,day:dailyAiDay(at),language,startedAt:at,finishedAt:null,status:'running',error:null,dataStatus:attempt.status,packet:null,snapshot:null,previous:null,result:null,costMicrousd:0,unknownCalls:0,trace:[]};
  const envelope={version:DAILY_AI_VERSION,kind:'run',rootId:jobId,refreshId:jobId,language,day:state.day};await c.query('insert into fundamental_assessment_runs(id,cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4,$5)',[state.id,at,pilotHash(envelope),DAILY_AI_VERSION,envelope]);
  await c.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Daily AI','owner-manual',$2)",[dailyAiKey(jobId),{state}]);return {claimed:true,state};
 });
}
export async function beginDailyAi(id:string){return !!(await query("update fx_tracker_cache set payload=payload||jsonb_build_object('executionStartedAt',clock_timestamp()) where key=$1 and payload->'state'->>'status'='running' and not payload ? 'executionStartedAt' returning key",[dailyAiKey(id)])).rowCount;}
export async function saveDailyAiStage(state:DailyAiState,kind:string,payload:unknown){const envelope={version:DAILY_AI_VERSION,kind,rootId:state.id,payload};await query('insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4)',[state.startedAt,pilotHash(envelope),DAILY_AI_VERSION,envelope]);}
export async function finishDailyAi(state:DailyAiState){await databaseTransaction(async c=>{const existing=await c.query("select 1 from fundamental_assessment_runs where rubric_version=$1 and packet->>'kind'='terminal' and packet->>'rootId'=$2 limit 1",[DAILY_AI_VERSION,state.id]);if(existing.rowCount)return;const envelope={version:DAILY_AI_VERSION,kind:'terminal',rootId:state.id,state};await c.query('insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4)',[state.startedAt,pilotHash(envelope),DAILY_AI_VERSION,envelope]);await c.query("update fx_tracker_cache set payload=jsonb_set(payload,'{state}',$2),generated_at=clock_timestamp() where key=$1",[dailyAiKey(state.id),JSON.stringify(state)]);});}
export async function loadDailyAi(id:string):Promise<DailyAiState|null>{if(!validPilotId(id))return null;return (await query<{state:DailyAiState}>("select packet->'state' state from fundamental_assessment_runs where rubric_version=$1 and packet->>'kind'='terminal' and packet->>'rootId'=$2 order by created_at desc,id desc limit 1",[DAILY_AI_VERSION,id])).rows[0]?.state??(await query<{payload:{state:DailyAiState}}>('select payload from fx_tracker_cache where key=$1',[dailyAiKey(id)])).rows[0]?.payload.state??null;}
export async function previousDailyAi(day:string,cutoff:string){const saved=(await query<{state:DailyAiState}>(`select packet->'state' state from fundamental_assessment_runs where rubric_version=$1 and packet->>'kind'='terminal' and packet#>>'{state,status}' in ('completed','partial') and packet#>>'{state,unknownCalls}'='0' and packet#>>'{state,day}'<$2 and coalesce(packet#>>'{state,revalidation,originalFinishedAt}',packet#>>'{state,finishedAt}')::timestamptz<($2::date::timestamp at time zone 'Europe/Warsaw') and (packet#>>'{state,snapshot,asOf,localFacts}')::timestamptz<=$3 order by packet#>>'{state,day}' desc,coalesce(packet#>>'{state,revalidation,originalFinishedAt}',packet#>>'{state,finishedAt}')::timestamptz desc,created_at desc,id desc limit 1`,[DAILY_AI_VERSION,day,cutoff])).rows[0]?.state;return saved?dailyAiPrior(saved):null;}
const briefKeys=['id','jobId','day','language','startedAt','finishedAt','status','error','dataStatus','costMicrousd','unknownCalls'] as const;
type DailyAiBriefState=Pick<DailyAiState,typeof briefKeys[number]>;
// Same rows and precedence as loadDailyAi for every run (latest terminal, else the request cache), in one pass and
// with only the brief keys: loading each full state made every read scan and parse ~100 MB and exhaust the pool.
async function loadDailyAiBriefs(){
 return (await query<{state:DailyAiBriefState|null}>(`with runs as (select id,created_at from fundamental_assessment_runs where rubric_version=$1 and packet->>'kind'='run' order by created_at desc,id desc limit 100),
  terminals as (select distinct on (packet->>'rootId') packet->>'rootId' root,(select jsonb_object_agg(k,v) from jsonb_each(packet->'state') e(k,v) where k=any($2)) state
   from fundamental_assessment_runs where rubric_version=$1 and packet->>'kind'='terminal' order by packet->>'rootId',created_at desc,id desc)
  select coalesce(t.state,(select jsonb_object_agg(k,v) from fx_tracker_cache c cross join jsonb_each(c.payload->'state') e(k,v) where c.key='daily-ai:request:'||r.id::text and k=any($2))) state
  from runs r left join terminals t on t.root=r.id::text order by r.created_at desc,r.id desc`,[DAILY_AI_VERSION,[...briefKeys]])).rows.map(r=>r.state).filter((s):s is DailyAiBriefState=>!!s);
}
export const dailyAiBrief=(s:DailyAiBriefState)=>({id:s.id,jobId:s.jobId,day:s.day,language:s.language,startedAt:s.startedAt,finishedAt:s.finishedAt,status:s.status,error:s.error,dataStatus:s.dataStatus,costMicrousd:s.costMicrousd,unknownCalls:s.unknownCalls});
export async function readDailyAi(id?:string){
 if(id!==undefined&&!validPilotId(id))throw Error('invalid-daily-ai-id');
 const states=await loadDailyAiBriefs();
 // Last successful complete version is independent of a newer failed/running attempt.
 for(let i=0;i<states.length;i++)states[i]=await dailyInterruptionView(states[i]);
 const selectedId=id??states.find(s=>['completed','partial','unavailable'].includes(s.status)&&s.unknownCalls===0)?.id,exact=selectedId?await loadDailyAi(selectedId):null,saved=exact?await dailyInterruptionView(exact):null;
 const display=saved?{...saved,poiIssues:saved.poiIssues?.map(({instrumentId,predicates})=>({instrumentId,predicates})),cardIssues:saved.cardIssues?.map(({instrumentId,predicates})=>({instrumentId,predicates})),scenarioIssues:saved.scenarioIssues?.map(({instrumentId,predicates})=>({instrumentId,predicates})),languageIssues:saved.languageIssues?.map(({instrumentId,predicates})=>({instrumentId,predicates})),translation:await readDailyTranslation(saved),comparisonIssues:saved.comparisonIssues?.map(({instrumentId,predicates})=>({instrumentId,predicates}))}:null;
 const unknownAttempts=await readDailyUnknownCosts();for(const u of unknownAttempts)if(states.some(s=>s.id===u.runId&&s.error==='daily-ai-interrupted')&&!u.acknowledgementId)u.canContinue=true;
 return {unknownAttempts,selected:display,latest:states[0]?dailyAiBrief(states[0]):null,history:states.map(dailyAiBrief)};
}
