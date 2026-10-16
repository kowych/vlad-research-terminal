// Operator CLI only. A one-run allowance does not enable recurring generation.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {moduleUrl} from './server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const baseConfig=JSON.parse(await readFile('data/fundamental-ai-config.json','utf8'));
const {parseAgentCommand,oneRunConfig,runPreflight}=await import(moduleUrl(new URL('../lib/research/fundamental-run.ts',import.meta.url)));
const command=parseAgentCommand(process.argv.slice(2));
async function readKey(){
 let secret='';try{secret=await readFile('.env.openai.local','utf8');}catch{}
 return secret.match(/^OPENAI_API_KEY=([^\r\n]+)$/m)?.[1]??'';
}
if(command.mode==='plan'){
 console.log(JSON.stringify({configured:!!await readKey(),enabled:baseConfig.enabled,dailyUsd:baseConfig.dailyUsd,runUsd:baseConfig.runUsd,model:baseConfig.model,paidCalls:0}));
}else if(command.mode==='connection'){
 const key=await readKey();if(!key)throw Error('AI key unavailable.');
 try{const r=await fetch('https://api.openai.com/v1/models/'+encodeURIComponent(baseConfig.model),{headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(15000)});console.log(r.ok?'OpenAI authentication and configured model visibility confirmed. No generation request.':'OpenAI connection check returned HTTP '+r.status+'. No generation request.');if(!r.ok)process.exitCode=1;}catch{console.error('OpenAI connection check unavailable. No generation request.');process.exitCode=1;}
}else{
 const config=command.maxUsd===null?baseConfig:oneRunConfig(baseConfig,command.maxUsd);
 const {query}=await import(moduleUrl(new URL('../lib/database.ts',import.meta.url)));
 try{
  const {rows:[run]}=await query('select packet from fundamental_assessment_runs where id=$1',[command.runId]);
  if(!run){console.error('Unknown assessment run. No provider request.');process.exitCode=1;}
  else{
   const api=await import(moduleUrl(new URL('../lib/research/currency-ranking.server.ts',import.meta.url)));
   const current=await api.readRankingPacket(),preflight=runPreflight(run.packet,current,config);
   const {modelPacketView}=await import(moduleUrl(new URL('../lib/research/fundamental-model-input.ts',import.meta.url)));
   const {structuredRequest}=await import(moduleUrl(new URL('../lib/research/fundamental-ai.ts',import.meta.url)));
   const {rubric}=await import(moduleUrl(new URL('../lib/research/currency-ranking.ts',import.meta.url)));
   const schemas=JSON.parse(await readFile('data/fundamental-agent-schemas.json','utf8'));
   const analystPrompt=await readFile('docs/prompts/currency-support-analyst-v1.md','utf8'),verifierPrompt=await readFile('docs/prompts/currency-support-verifier-v1.md','utf8');
   const view=modelPacketView(run.packet),economy=run.packet.universe[0];
   const analystBytes=Buffer.byteLength(JSON.stringify(structuredRequest(config,analystPrompt,{...view,economy,rubric},schemas.analyst)));
   const verifierBaseBytes=Buffer.byteLength(JSON.stringify(structuredRequest(config,verifierPrompt,{...view,candidate:{},rubric,deterministicChecks:[]},schemas.verifier)));
   const inputAudit={lossless:true,originalPacketBytes:Buffer.byteLength(JSON.stringify(run.packet)),modelPacketBytes:Buffer.byteLength(JSON.stringify(view)),analystRequestBytes:analystBytes,verifierBaseBytes,verifierCandidateHeadroomBytes:180000-verifierBaseBytes};
   if(analystBytes>180000||verifierBaseBytes>=180000){preflight.blockers.push('input-limit');preflight.ready=false;}
   console.log(JSON.stringify({runId:command.runId,mode:command.mode,oneRunAllowance:command.maxUsd,recurringEnabled:baseConfig.enabled,...preflight,inputAudit}));
   if(!preflight.ready){console.error('Preflight withheld the run. No provider request or budget reservation.');process.exitCode=1;}
   else if(command.mode==='run'){
    // Readiness for the whole comparison is checked before even the first economy is sent.
    const key=await readKey();
    const {runSeparateAgents}=await import(moduleUrl(new URL('../lib/research/fundamental-agents.ts',import.meta.url)));
    const {rankingBudget}=await import(moduleUrl(new URL('../lib/research/fundamental-budget.server.ts',import.meta.url)));
    const allowance=command.maxUsd===null?undefined:{maxMicrousd:Math.round(command.maxUsd*1e6),economies:run.packet.universe};
    for(const economy of run.packet.universe){
     let candidateId;
     const result=await runSeparateAgents({packet:run.packet,economy,config,key,analystPrompt,verifierPrompt,budget:rankingBudget(command.runId,config,allowance),onCandidate:async c=>{candidateId=(await api.recordCandidate(command.runId,c)).id;}});
     await api.recordReview(candidateId,result.review);
     console.log(JSON.stringify({economy,reviewRetained:true,publicationReady:result.gate.ok,issues:result.gate.issues}));
    }
   }
  }
 }catch{console.error('Agent action withheld or failed. Saved facts/history retained.');process.exitCode=1;}
 finally{await globalThis.macroPool?.end();}
}
