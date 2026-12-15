import {withDailyAiLease,dailyWorkerOwner} from './daily-ai-execution.server';
import dailyConfig from '../../data/daily-ai-model.json';
import {readDailyZoneHistory} from './daily-ai-zones.server';
import 'server-only';
import {readFile} from 'node:fs/promises';
import {query} from '../database';
import {collectPilotPacket,pilotFact} from './ai-context-pilot-sources.server';
import {DAILY_AI_VERSION,dailyCurrencies,dailyExposures,dailyAiSnapshot,acceptDailyAiResult,dailyAiHighlightNormalization,type DailyAiRaw,type DailyAiState} from './daily-ai';
import {beginDailyAi,claimDailyAi,finishDailyAi,loadDailyAi,previousDailyAi,saveDailyAiStage} from './daily-ai-store.server';
import {pilotCall,type PilotAudit,type preparePilotBody} from './ai-context-pilot-model.server';
import {assistantRequestWire} from './assistant-request-policy';
import {pilotHash} from './ai-context-pilot-store.server';
import type {PilotState} from './ai-context-pilot';
import {assistantBudget} from './fundamental-budget.server';
import type {AIConfig,Budget} from './fundamental-ai';
import type {DailySmaState} from '../fx-tracker/daily-sma';
import {dailyAiRequest,DAILY_AI_PROMPT} from './daily-ai-model';
export async function collectDailyAiRaw(jobId:string,collect=collectPilotPacket):Promise<DailyAiRaw>{
 const packet=await collect({currencies:dailyCurrencies,calendarExposures:dailyExposures}),rows=(await query<{payload:{state:DailySmaState}}>("select payload from fx_tracker_cache where key like $1",['daily:sma20:history:'+jobId+':%'])).rows,saved=(await query<{attempt:DailyAiRaw['refresh'];available:boolean}>("select payload->'attempt' attempt,generated_at<=$1::timestamptz available from fx_tracker_cache where key='daily:manual:state'",[packet.localCutoff])).rows[0],refresh=saved?.attempt;
 // The existing writer stamps generated_at with DB clock_timestamp(). App
 // finishedAt is completion metadata, not the authority for data availability.
 // Compare DB write time to DB cutoff in SQL, retaining timestamp precision.
 if(!refresh||refresh.jobId!==jobId||!refresh.finishedAt||!Number.isFinite(Date.parse(refresh.finishedAt))||!['succeeded','partial'].includes(refresh.status)||!saved?.available)throw Error('refresh-snapshot-binding-unavailable');
 let zoneHistory:DailyAiRaw['zoneHistory'];try{zoneHistory=await readDailyZoneHistory(packet.localCutoff);}catch{zoneHistory=[];}
 return {zoneHistory,packet,sma:Object.fromEntries(rows.map(r=>[r.payload.state.instrumentId,r.payload.state])),refresh};
}
type Dependencies={collect:(jobId:string)=>Promise<DailyAiRaw>;budget:(state:DailyAiState)=>Promise<Budget>;key:string;now?:()=>string;transport?:typeof fetch};
async function production():Promise<Dependencies>{if(!dailyConfig.enabled||dailyConfig.model!=='gpt-6.1-sol'||dailyConfig.reasoningEffort!=='medium'||dailyConfig.serviceTier!=='default')throw Error('daily-model-disabled');const shared=JSON.parse(await readFile('data/fundamental-ai-config.json','utf8')) as AIConfig;let key=process.env.OPENAI_API_KEY??'';if(!key)try{key=(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]??'';}catch{/* no key */}return {collect:collectDailyAiRaw,key,budget:async s=>assistantBudget(s.id,s.rootId,shared)};}
export async function executeDailyAi(state:DailyAiState,injected?:Dependencies){return await withDailyAiLease(state.id,signal=>executeDailyAiOnce(state,injected,signal))??loadDailyAi(state.id);}
async function executeDailyAiOnce(state:DailyAiState,injected:Dependencies|undefined,signal:AbortSignal){
 if(!await beginDailyAi(state.id))return loadDailyAi(state.id);
 try{
  await saveDailyAiStage(state,'execution-owner',dailyWorkerOwner());
  const raw=await (injected?.collect??collectDailyAiRaw)(state.jobId),current=dailyAiSnapshot(raw,pilotFact);state.packet=current.packet;state.snapshot=current.snapshot;state.day=current.snapshot.day;state.previous=await previousDailyAi(state.day,current.snapshot.asOf.localFacts);
  await saveDailyAiStage(state,'facts',{raw,snapshot:state.snapshot,previous:state.previous});
  if(Object.values(state.snapshot.instruments).every(i=>i.dataEligibility==='excluded')){state.result={summary:'No current usable H4; all instruments require data. No model was called.',highlights:[],instruments:Object.entries(state.snapshot.instruments).map(([instrumentId,i])=>({instrumentId,direction:'unclear',disposition:'insufficient',thesis:i.limitations.join('; ').slice(0,500)||'Current H4 unavailable',reasons:i.limitations.slice(0,3).length?i.limitations.slice(0,3):['Current H4 unavailable'],contradictions:[],risks:['Price context unavailable'],reconsider:['Reconsider after a manual Refresh saves a usable closed H4'],factIds:i.price.H4?[i.price.H4.factId]:[],poi:[],change:{status:state.previous?'revised':'first',reason:'No current usable price evidence',previousFactIds:[]}}))};state.status='data-blocked';state.error='All instruments lack a usable current H4; no model call';}
  else{
   const deps=injected??await production(),request=dailyAiRequest(state);assistantRequestWire(DAILY_AI_VERSION,request.body);
   const shim:PilotState={id:state.id,rootId:state.id,parentId:null,kind:'overview',language:state.language,question:null,status:'running',startedAt:state.startedAt,finishedAt:null,error:null,packet:state.packet,result:null,costMicrousd:0,unknownCalls:0,trace:[]};
   const response=await pilotCall({state:shim,packet:state.packet,original:null,toolResults:[],round:2,feature:DAILY_AI_VERSION,timeoutMs:dailyConfig.timeoutMs,dailyHttp:true,request:request as ReturnType<typeof preparePilotBody>,key:deps.key,budget:await deps.budget(state),transport:deps.transport,signal,progress:async p=>saveDailyAiStage(state,'invocation-progress',p),beforeSend:async(id,body,context)=>saveDailyAiStage(state,'invocation-started',{id,body,context}),audit:async(a:PilotAudit)=>{await query("insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation) values($1,$2,'analyst',$3,$4,$5)",[state.id,a.contextId,pilotHash(DAILY_AI_PROMPT),{version:DAILY_AI_VERSION,value:a.raw},{...a,raw:undefined}]);state.trace.push({...a,raw:undefined});state.costMicrousd+=a.actual??0;if(a.actual===null)state.unknownCalls++;}});
   if(!['daily-ai-bilingual-v1','daily-ai-bilingual-v2'].includes((response.payload as {bilingualVersion?:string})?.bilingualVersion??''))throw Error('missing-bilingual-response-version');
   const accepted=acceptDailyAiResult(response.payload,state.snapshot,state.previous);state.result=accepted.result;state.poiIssues=accepted.poiIssues.length?accepted.poiIssues:undefined;state.scenarioIssues=accepted.scenarioIssues.length?accepted.scenarioIssues:undefined;state.languageIssues=accepted.languageIssues.length?accepted.languageIssues:undefined;state.cardIssues=accepted.cardIssues.length?accepted.cardIssues:undefined;state.comparisonIssues=accepted.comparisonIssues.length?accepted.comparisonIssues:undefined;const expectedTotal=Object.keys(state.snapshot.instruments).length;state.availability={accepted:state.result.instruments.length,total:expectedTotal};state.hypothesisChanges=Object.fromEntries(state.result.instruments.map(e=>{const old=state.previous?.instruments.find(p=>p.instrumentId===e.instrumentId);return [e.instrumentId,{directionChanged:old?old.direction!==e.direction:null,dispositionChanged:old?old.disposition!==e.disposition:null,highlightChanged:state.previous?.highlights?state.previous.highlights.includes(e.instrumentId)!==state.result!.highlights.includes(e.instrumentId):null}];}));state.highlightNormalization=dailyAiHighlightNormalization(response.payload,state.result,state.snapshot,accepted.scenarioIssues);state.status=state.result.instruments.length===expectedTotal?'completed':state.result.instruments.length?'partial':'unavailable';
  }
 }catch(error){state.status='failed';const message=error instanceof Error?error.message:'';state.error=/^[\w -]{1,120}$/.test(message)?message:'daily-ai-failed-no-retry';}
 state.finishedAt=injected?.now?.()??new Date().toISOString();await finishDailyAi(state);return state;
}
// Called only by the owner-started worker AFTER the data attempt has been saved.
export async function runDailyAiAfterRefresh(jobId:string,language:'ru'|'en'='ru',deps?:Dependencies){const claim=await claimDailyAi(jobId,language);return claim.claimed?executeDailyAi(claim.state!,deps):claim.state;}
