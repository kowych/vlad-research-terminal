import 'server-only';
import {query} from '../database';
import {SCENARIO_PAIRS} from './daily-scenario-context';
import {scenarioHash,SCENARIO_REVIEW_VERSION,type ScenarioSample} from './daily-scenario-review';
import type {ScenarioStore,ScenarioPilotState} from './daily-scenario-pilot';
import {writeFile,rename,stat} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const key=(pair:string,sample:ScenarioSample)=>'daily-scenario:pilot:'+sample+':'+pair;
export function scenarioStore(run:typeof query=query,previewDirectory?:string):ScenarioStore{return {
 async claimRequest(pair,id,hash){
  if(!Object.hasOwn(SCENARIO_PAIRS,pair)||!/^[-a-z0-9]{1,64}$/.test(pair)||!/^[-a-f0-9]{36}$/.test(id))throw Error('Invalid manual scenario request');
  const receipt='daily-scenario:request:'+pair+':'+id;
  const inserted=await run("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research scenario pilot','owner-only',$2) on conflict(key) do nothing returning key",[receipt,{hash,status:'running'}]);
  if(!inserted.rows.length){const saved=(await run<{payload:{hash:string;status:string}}>('select payload from fx_tracker_cache where key=$1',[receipt])).rows[0]?.payload;if(saved?.hash!==hash)throw Error('Request ID is bound to different inputs/options');return saved.status==='busy'?'busy':'duplicate';}
  const lock=await run(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research scenario pilot','owner-only',jsonb_build_object('requestId',$2::text,'expiresAt',clock_timestamp()+interval '5 minutes')) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload where (fx_tracker_cache.payload->>'expiresAt')::timestamptz<=clock_timestamp() returning key`,['daily-scenario:lock:'+pair,id]);
  if(!lock.rows.length){await run("update fx_tracker_cache set payload=payload||'{\"status\":\"busy\"}'::jsonb where key=$1",[receipt]);return 'busy';}return 'claimed';
 },
 async loadRequest(pair,id){return (await run<{payload:{state?:ScenarioPilotState}}>('select payload from fx_tracker_cache where key=$1',['daily-scenario:request:'+pair+':'+id])).rows[0]?.payload.state??null;},
 async ownsRequest(pair,id){return (await run("select 1 from fx_tracker_cache where key=$1 and payload->>'requestId'=$2 and (payload->>'expiresAt')::timestamptz>clock_timestamp()",['daily-scenario:lock:'+pair,id])).rows.length>0;},
 async finishRequest(state){const a=state.attempt;if(!a.requestId)return;await run('update fx_tracker_cache set payload=$2,generated_at=clock_timestamp() where key=$1',['daily-scenario:request:'+a.pair+':'+a.requestId,{hash:a.requestHash,status:a.status,state:{attempt:state.attempt,...(state.accepted?{accepted:state.accepted}:{})}}]);await run("update fx_tracker_cache set payload=payload||jsonb_build_object('expiresAt','1970-01-01T00:00:00Z') where key=$1 and payload->>'requestId'=$2",['daily-scenario:lock:'+a.pair,a.requestId]);},

 async load(pair,sample){return (await run<{payload:ScenarioPilotState}>('select payload from fx_tracker_cache where key=$1',[key(pair,sample)])).rows[0]?.payload??null;},
 async save(state){const saved=await run(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'Research scenario pilot','owner-only',$2) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload where coalesce(fx_tracker_cache.payload->'attempt'->>'day','')<=excluded.payload->'attempt'->>'day' and coalesce(fx_tracker_cache.payload->'attempt'->>'startedAt','')<=excluded.payload->'attempt'->>'startedAt' returning key`,[key(state.attempt.pair,state.attempt.sample),state]);if(!saved.rows.length)return;
  // Canonical history stays in the existing DB. Mirror through the existing
  // private artifact mechanism so test preview needs no operational DB access.
  if(previewDirectory){const directory=path.resolve(previewDirectory);if(!/^\/(?:private\/)?tmp\/research-scenario-private(?:[-/]|$)/.test(directory)||((await stat(directory)).mode&0o077)||!Object.hasOwn(SCENARIO_PAIRS,state.attempt.pair)||!/^[-a-z0-9]{1,64}$/.test(state.attempt.pair)||!['current','historical'].includes(state.attempt.sample))throw Error('Private pilot artifact target refused');
   const file=path.join(directory,'pilot-'+state.attempt.sample+'-'+state.attempt.pair+'.json'),tmp=file+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(state),{mode:0o600});await rename(tmp,file);
  }
 },
 async createRun(binding,cutoff,universe){const hash=scenarioHash(binding);return (await run<{id:string}>(`insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4) on conflict(evidence_hash) do nothing returning id::text`,[cutoff,hash,SCENARIO_REVIEW_VERSION,{universe,binding}])).rows[0]?.id??(await run<{id:string}>('select id::text from fundamental_assessment_runs where evidence_hash=$1',[hash])).rows[0].id;},
 async response(runId,role,prompt,value){await run('insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation) values($1,$2,$3,$4,$5,$6)',[runId,value.invocation.contextId,role,scenarioHash(prompt),value.payload,{...value.invocation,rawText:value.rawText??null,usage:value.usage??null,...(value.status?{status:value.status,incompleteReason:value.incompleteReason??null,rawTexts:value.rawTexts??[]}: {})}]);},
};}
