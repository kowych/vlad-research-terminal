import 'server-only';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {query} from '../database';
import {SCENARIO_PACKET_VERSION,type ScenarioPacket} from './daily-scenario-packet';
import {SCENARIO_PAIRS} from './daily-scenario-context';
import {scenarioStore} from './daily-scenario-store.server';
import {scenarioHash,scenarioValidityIssues,SCENARIO_REVIEW_VERSION,type ScenarioSample} from './daily-scenario-review';
import {scenarioModelInput} from './daily-scenario-model-input';
import {scenarioReviewHash,readScenarioPrompts,type scenarioPilotPlan,type ScenarioPilotState,SCENARIO_CALL_HEADROOM} from './daily-scenario-pilot';
import {retainedScenario,type RetainedScenarioBinding} from './daily-scenario-retained';
import {readDailyUpdateState} from '../fx-tracker/daily-publication.server';
export function scenarioPreviewEnabled(){return process.env.NODE_ENV==='development'&&!!process.env.DAILY_SCENARIO_PREVIEW_DIR;}
// Saved artifacts only: never collect sources, detect zones or invoke AI here.
// The route must authorize the real owner before calling.
export async function readScenarioPreview(pair:string,sample:ScenarioSample='current'){
 if(!Object.hasOwn(SCENARIO_PAIRS,pair))return null;
 if(!scenarioPreviewEnabled()){
  if(sample!=='current')return null;
  const cached=(await query<{payload:ScenarioPacket}>('select payload from fx_tracker_cache where key=$1',['daily-scenario:packet:current:'+pair])).rows[0]?.payload;
  const pilot=await scenarioStore().load(pair,'current');
  const binding=pilot?.accepted?.runId?(await query<{packet:{binding?:RetainedScenarioBinding}}>('select packet from fundamental_assessment_runs where id=$1',[pilot.accepted.runId])).rows[0]?.packet.binding??null:null;
  const retained=retainedScenario(pilot,binding,pair),packet=cached??retained.packet;
  if(!packet)return null;
  if(packet.pair!==pair||packet.version!==SCENARIO_PACKET_VERSION)throw Error('Saved scenario identity mismatch');
  const update=await readDailyUpdateState(),latestRefresh=update.attempt?{jobId:update.attempt.jobId,finishedAt:update.attempt.finishedAt,scenario:update.attempt.stages.scenario??null}:null;
  const origin=pilot?.attempt.runId?(await query<{packet:{binding?:{originJobId?:string;jobId?:string}}}>('select packet from fundamental_assessment_runs where id=$1',[pilot.attempt.runId])).rows[0]?.packet.binding:null;
  const acceptedPacket=retained.packet??packet,acceptedInput=retained.input??scenarioModelInput(packet,pilot?.accepted?.contextValidAt??packet.cutoff).input;
  const savedReevaluation=pilot?.attempt.runId?(await query<{payload:{version:string;accepted:false;results:{id:string;rawHash:string;packetHash:string;readyForVerifier:boolean;issues:string[]}[]}}>('select payload from fx_tracker_cache where key=$1',['daily-scenario:reevaluation:'+pilot.attempt.runId+':'+pair])).rows[0]?.payload??null:null;
  const reevaluation=savedReevaluation?{...savedReevaluation,results:savedReevaluation.results.map(r=>({...r,readyForVerifier:r.readyForVerifier&&r.rawHash===scenarioHash(pilot?.attempt.rawCandidate)&&r.packetHash===pilot?.attempt.packetHash}))}:null;
  const displayed=pilot?.accepted??pilot?.attempt;
  const hash=scenarioReviewHash(await readScenarioPrompts()),staleReasons=[...scenarioValidityIssues(acceptedPacket,'current',new Date(),0,acceptedInput),...(displayed?.packetHash&&displayed.packetHash!==scenarioHash({sample,...scenarioModelInput(packet,displayed.contextValidAt??packet.cutoff).input})?['Inputs changed']:[]),...(displayed&&displayed.reviewHash!==hash?['Prompts/model contract changed']:[])];
  return {...packet,sample,displayInput:acceptedInput,retainedResult:{valid:retained.valid,issues:retained.issues},reevaluation,latestRefresh,analysisOriginJobId:origin?.originJobId??origin?.jobId??null,pilot:pilot?{...pilot,stale:staleReasons.length>0,staleReasons}:null};
 }
 const directory=path.resolve(process.env.DAILY_SCENARIO_PREVIEW_DIR!);
 if(!/^\/(?:private\/)?tmp\/research-scenario-private(?:[-/]|$)/.test(directory))throw Error('Invalid private preview directory');
 const packet=JSON.parse(await readFile(path.join(directory,pair+(sample==='historical'?'.historical':'')+'.json'),'utf8')) as ScenarioPacket;
 if(packet.version!==SCENARIO_PACKET_VERSION||packet.pair!==pair)throw Error('Scenario artifact version/identity mismatch');
 let pilot:ScenarioPilotState|null;
 try{pilot=JSON.parse(await readFile(path.join(directory,'pilot-'+sample+'-'+pair+'.json'),'utf8'));if(pilot?.attempt.pair!==pair||pilot?.attempt.sample!==sample)throw Error('Pilot binding mismatch');}
 catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;pilot=await scenarioStore().load(pair,sample);}
 let reevaluation:unknown=null;try{const saved=JSON.parse(await readFile(path.join(directory,'pilot-reevaluation.json'),'utf8'));if(sample==='historical'&&saved.version===SCENARIO_REVIEW_VERSION)reevaluation={...saved,results:saved.results?.filter((r:{pair:string})=>r.pair===pair).map((r:{readyForVerifier:boolean;packetHash?:string})=>({...r,readyForVerifier:r.readyForVerifier&&r.packetHash===scenarioHash({sample,...scenarioModelInput(packet).input})}))};}catch{}
 let preparation:ReturnType<typeof scenarioPilotPlan>|null=null;
 try{preparation=JSON.parse(await readFile(path.join(directory,'pilot-preparation.json'),'utf8')).samples?.[sample]?.[pair]??null;}catch{}
 const reviewHash=scenarioReviewHash(await readScenarioPrompts());
 const retained=retainedScenario(pilot,pilot?.accepted?{packets:[packet],requestId:pilot.accepted.requestId}:null,pair);
 const acceptedInput=retained.input??scenarioModelInput(packet,pilot?.accepted?.contextValidAt??packet.cutoff).input;
 const staleReasons=[...(pilot?.accepted&&pilot.accepted.reviewHash!==reviewHash?['Prompts/model contract changed']:[]),...(pilot?.accepted&&pilot.accepted.packetHash!==scenarioHash({sample,...acceptedInput})?['Inputs changed']:[]),...scenarioValidityIssues(packet,sample,new Date(),0,pilot?.accepted?acceptedInput:undefined)];
 const projection=scenarioModelInput(packet,pilot?.attempt.contextValidAt??packet.cutoff),serialized=JSON.stringify(projection.input);
 // Frozen archive files retain their original projection; show the exact active
 // request projection without rewriting those source artifacts or inventing token counts.
 return {...packet,displayInput:acceptedInput,retainedResult:{valid:retained.valid,issues:retained.issues},modelInput:projection.input,sourceIndex:projection.sourceIndex,size:{...packet.size,bytes:Buffer.byteLength(serialized),characters:serialized.length,estimatedTokens:null,tokenEstimate:'Not measured for this request version; see conservative request-byte reservation'},reevaluation,preflightBlockers:scenarioValidityIssues(packet,sample,new Date(),SCENARIO_CALL_HEADROOM),pilot:pilot?{...pilot,stale:staleReasons.length>0,staleReasons}:null,preparation,sample};
}
