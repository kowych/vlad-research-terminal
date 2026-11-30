// Explicit one-shot review. Shared facts, immutable research records and the existing USD0.25 ledger.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {moduleUrl} from './server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const mode=process.argv.slice(2);if(mode.length!==1||!['--plan','--run'].includes(mode[0]))throw Error('Usage: monetary:support -- --plan|--run');
try{
 const api=await import(moduleUrl(new URL('../lib/research/monetary-support.server.ts',import.meta.url))),packet=await api.readMonetaryPacket();
 const {monetaryHeadroomIssues,reviewHeadroomMs}=await import(moduleUrl(new URL('../lib/research/review-headroom.ts',import.meta.url)));
 const {DAILY_FX_INSTRUMENTS}=await import(moduleUrl(new URL('../lib/research/daily-universe.ts',import.meta.url)));
 const manual=process.env.RESEARCH_DAILY_MANUAL==='1',pairCount=DAILY_FX_INSTRUMENTS.length;
 const {databaseTransaction}=await import(moduleUrl(new URL('../lib/database.ts',import.meta.url)));
 const {structuredCall,structuredRequest,requestBound}=await import(moduleUrl(new URL('../lib/research/fundamental-ai.ts',import.meta.url)));
 const {rankingBudget,availableRankingBudget}=await import(moduleUrl(new URL('../lib/research/fundamental-budget.server.ts',import.meta.url)));
 const {analystSchema,verifierSchema,checkMonetaryAnalysis,checkMonetaryReview}=await import(moduleUrl(new URL('../lib/research/monetary-review.ts',import.meta.url)));
 const allowedIds=[...new Set(packet.rows.flatMap(r=>r.evidence.map(e=>e.id)))];
 for(const schema of [analystSchema,verifierSchema])schema.properties.rows.items.properties.evidenceIds.items={type:'string',enum:allowedIds};
 const config={...JSON.parse(await readFile('data/fundamental-ai-config.json','utf8')),reasoningEffort:'low'};
 const analystPrompt=await readFile('docs/prompts/monetary-analyst-v1.md','utf8'),verifierPrompt=await readFile('docs/prompts/monetary-verifier-v1.md','utf8');
 const analystBound=requestBound(config,structuredRequest(config,analystPrompt,packet,analystSchema));
 console.log(JSON.stringify({scope:packet.method.scope,issues:packet.issues,rows:packet.rows.map(r=>({currency:r.currency,score:r.score,period:r.period})),analystMaximumUsd:analystBound/1e6,dailyUsd:config.dailyUsd}));
 const published=mode[0]==='--run'?await databaseTransaction(c=>api.readMonetaryBoardFromClient(c)):null;
 const headroom=manual&&published?monetaryHeadroomIssues(published,Date.now()+reviewHeadroomMs(pairCount),true):[];
 if(published?.status==='reviewed'&&!headroom.length){console.log(JSON.stringify({unchanged:true,publication:published.publicationId,modelCalls:0}));}
 else if(mode[0]==='--run'){
  if(packet.issues.length||packet.rows.length!==packet.universe.length)throw Error('Policy source gates failed.');
  if(manual){const issues=monetaryHeadroomIssues(published,Date.now()+reviewHeadroomMs(pairCount,true));if(issues.length)throw Error(issues.join('; '));}
  // Preflight both bounded requests. Model calls reserve against all existing daily spend atomically.
  const worstReview=requestBound(config,structuredRequest(config,verifierPrompt,{packet,candidate:'x'.repeat(10000)},verifierSchema));
  if(analystBound+worstReview>Math.floor(config.runUsd*1e6))throw Error('Two-call maximum exceeds standing budget.');
  if(analystBound+worstReview>await availableRankingBudget(config))throw Error('Shared daily budget cannot cover both monetary calls.');
  const key=(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]??'';
  if(!key.startsWith('sk-'))throw Error('API credential unavailable.');
  const runId=await databaseTransaction(async c=>{
   const h=api.monetaryHash(packet),{rows:[r]}=await c.query('insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4) on conflict(evidence_hash) do nothing returning id::text',[packet.cutoff,h,packet.method.version,packet]);
   return r?.id??(await c.query('select id::text from fundamental_assessment_runs where evidence_hash=$1',[h])).rows[0].id;
  });
  const budget=rankingBudget(runId,config),analyst=await structuredCall({config,key,prompt:analystPrompt,input:packet,schema:analystSchema,budget,purpose:{economy:'all',role:'analyst'}});
  await databaseTransaction(c=>c.query('insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation) values($1,$2,$3,$4,$5,$6)',[runId,analyst.invocation.contextId,'analyst',api.monetaryHash(analystPrompt),analyst.payload,analyst.invocation]));
  if(!checkMonetaryAnalysis(packet,analyst.payload))throw Error('Analyst schema, evidence or brevity gate failed.');
  const bindings=await databaseTransaction(async c=>{
   const result=[];for(const row of analyst.payload.rows){const fact=packet.rows.find(f=>f.currency===row.currency),payload={version:'monetary-candidate-v1',economy:fact.economy,...row,score:fact.score,evidenceHash:api.monetaryHash(packet),methodHash:packet.methodHash,invocation:analyst.invocation,promptHash:api.monetaryHash(analystPrompt)};
    const {rows:[saved]}=await c.query('insert into fundamental_analysis_candidates(run_id,economy_slug,candidate_hash,payload) values($1,$2,$3,$4) returning id::text',[runId,fact.economy,api.monetaryHash(payload),payload]);result.push({currency:row.currency,candidateId:saved.id});}
   return result;
  });
  const verifier=await structuredCall({config,key,prompt:verifierPrompt,input:{packet,candidate:analyst.payload},schema:verifierSchema,budget,purpose:{economy:'all',role:'verifier'}});
  await databaseTransaction(c=>c.query('insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation) values($1,$2,$3,$4,$5,$6)',[runId,verifier.invocation.contextId,'verifier',api.monetaryHash(verifierPrompt),verifier.payload,verifier.invocation]));
  const accepted=checkMonetaryReview(packet,verifier.payload,analyst.invocation.contextId,verifier.invocation.contextId)&&analyst.invocation.invocationId!==verifier.invocation.invocationId;
  const reviews=await databaseTransaction(async c=>{
   const result=[];for(const b of bindings){const payload={version:'monetary-review-v1',...verifier.payload,invocation:verifier.invocation,promptHash:api.monetaryHash(verifierPrompt),candidateId:b.candidateId,evidenceHash:api.monetaryHash(packet),methodHash:packet.methodHash};
    const {rows:[saved]}=await c.query('insert into fundamental_claim_reviews(candidate_id,review_hash,payload,gate_result) values($1,$2,$3,$4) returning id::text',[b.candidateId,api.monetaryHash(payload),payload,{ok:accepted,scope:'monetary-policy-only'}]);result.push({...b,reviewId:saved.id});}return result;
  });
  if(!accepted){console.log(JSON.stringify({reviewAccepted:false,review:verifier.payload}));throw Error('Separate verifier withheld publication.');}
  const current=await api.readMonetaryPacket();if(current.issues.length||current.fingerprint!==packet.fingerprint||Date.parse(current.cutoff)-Date.parse(packet.cutoff)>3600000)throw Error('Evidence changed; publication withheld.');
  const publication=await databaseTransaction(async c=>{
   const payload={kind:'monetary-support',rubricVersion:packet.method.version,methodHash:packet.methodHash,fingerprint:packet.fingerprint,cutoff:packet.cutoff,rows:packet.rows,bindings:reviews,
    analysis:analyst.payload.rows,review:{invocation:verifier.invocation,decision:'accept'},status:'experimental',scope:'monetary-policy-only'};
   const {rows:[saved]}=await c.query('insert into fundamental_ranking_publications(run_id,content_hash,payload) values($1,$2,$3) returning id::text',[runId,api.monetaryHash(payload),payload]);return saved.id;
  });
  console.log(JSON.stringify({published:true,scope:'monetary-policy-only',publication,runId,costUsd:(analyst.costMicrousd+verifier.costMicrousd)/1e6,rows:packet.rows.map(r=>({currency:r.currency,score:r.score}))}));
 }
}catch(e){console.error('Monetary review stopped: '+(e instanceof Error?e.message:'unknown failure'));process.exitCode=1;}
finally{await globalThis.macroPool?.end();}
