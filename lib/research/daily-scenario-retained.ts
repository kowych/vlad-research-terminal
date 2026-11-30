import type {ScenarioPacket} from './daily-scenario-packet';
import {SCENARIO_PACKET_VERSION} from './daily-scenario-packet';
import type {ScenarioPilotState} from './daily-scenario-pilot';
import {scenarioModelInput} from './daily-scenario-model-input';
import {scenarioHash,scenarioInputIssues,scenarioCandidateIssues,scenarioVerifierIssues} from './daily-scenario-review';
import {visibleScenario} from './daily-scenario-presentation';

export type RetainedScenarioBinding={packets?:ScenarioPacket[];requestId?:string;jobId?:string;reviewHash?:string;cutoff?:string};
// Validate saved acceptance against original evidence, without authorizing a
// new computation or advancing zone lifecycle beyond the original cutoff.
export function retainedScenario(state:ScenarioPilotState|null,binding:RetainedScenarioBinding|null,expectedPair?:string){
 const accepted=visibleScenario(state),issues:string[]=[];
 if(!accepted)return {packet:null,input:null,valid:false,issues:['No accepted scenario result']};
 if(expectedPair&&accepted.pair!==expectedPair)issues.push('Accepted pair binding mismatch');
 if(!accepted.runId||!accepted.requestId||!binding)issues.push('Accepted run binding missing');
 if(binding?.requestId&&binding.requestId!==accepted.requestId||binding?.jobId&&binding.jobId!==accepted.requestId)issues.push('Accepted request binding mismatch');
 if(binding?.reviewHash&&binding.reviewHash!==accepted.reviewHash||binding?.cutoff&&binding.cutoff!==accepted.cutoff)issues.push('Accepted run metadata mismatch');
 const matches=binding?.packets?.filter(p=>p.version===SCENARIO_PACKET_VERSION&&p.pair===accepted.pair&&p.cutoff===accepted.cutoff)??[];
 const packet=matches.length===1?matches[0]:null;
 if(!packet)return {packet:null,input:null,valid:false,issues:[...issues,'Exact accepted source packet missing or ambiguous']};
 try{
  const input=scenarioModelInput(packet,accepted.contextValidAt??packet.cutoff).input;
  if(scenarioHash({sample:accepted.sample,...input})!==accepted.packetHash)issues.push('Accepted input hash mismatch');
  issues.push(...scenarioInputIssues(input),...scenarioCandidateIssues(packet,accepted.candidate,input),...scenarioVerifierIssues(accepted.verdict,packet,input,accepted.candidate));
  const zoneValues=input.zones.map(z=>{const d=z.data as {timeframe:string;kind:string;low:number;high:number;scope:string;lifecycle:{checkedThrough:string}};return {id:z.id,timeframe:d.timeframe,kind:d.kind,low:d.low,high:d.high,scope:d.scope,through:d.lifecycle.checkedThrough};});
  const canonical=(values:typeof zoneValues)=>values.map(z=>[z.id,z.timeframe,z.kind,z.low,z.high,z.scope,z.through]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  if(scenarioHash(canonical(zoneValues))!==scenarioHash(canonical(accepted.zoneValues)))issues.push('Accepted zone values mismatch');
  return {packet,input,valid:issues.length===0,issues:[...new Set(issues)]};
 }catch{return {packet,input:null,valid:false,issues:[...issues,'Accepted source packet is damaged']};}
}
