import {randomUUID} from 'node:crypto';
export type AIConfig={reasoningEffort?:'none'|'low';enabled:boolean;model:string;dailyUsd:number;runUsd:number;maxOutputTokens:number;priceValidUntil:string;inputUsdPerMillion:number;outputUsdPerMillion:number};
export function requestBound(config:AIConfig,body:unknown){
 const bytes=Buffer.byteLength(JSON.stringify(body),'utf8');
 if(bytes>180000)throw Error('AI input exceeds the bounded payload.');
 // UTF-8 byte count plus protocol allowance bounds plain-text input conservatively.
 return Math.ceil((bytes+8192)*config.inputUsdPerMillion+config.maxOutputTokens*config.outputUsdPerMillion);
}
export function budgetEnabled(config:AIConfig,at=new Date()){
 return config.enabled&&config.dailyUsd>0&&config.runUsd>0&&Number.isFinite(config.dailyUsd)&&Number.isFinite(config.runUsd)&&at.toISOString().slice(0,10)<=config.priceValidUntil;
}
export type Budget={reserve:(id:string,bound:number,metadata:unknown)=>Promise<void>;settle:(id:string,bound:number,actual:number|null,metadata:unknown)=>Promise<void>};
export function structuredRequest(config:AIConfig,prompt:string,input:unknown,schema:unknown){return {model:config.model,store:false,background:false,reasoning:{effort:config.reasoningEffort??'none'},max_output_tokens:config.maxOutputTokens,
 instructions:prompt,input:[{role:'user',content:[{type:'input_text',text:JSON.stringify(input)}]}],
 text:{format:{type:'json_schema',name:'currency_research',strict:true,schema}}};}
export async function structuredCall(args:{config:AIConfig;key:string;prompt:string;input:unknown;schema:unknown;budget:Budget;purpose?:{economy:string;role:'analyst'|'verifier'};transport?:typeof fetch}){
 const {config}=args;
 if(!budgetEnabled(config))throw Error('AI disabled: zero budget or expired pricing.');
 if(config.reasoningEffort!==undefined&&!['none','low'].includes(config.reasoningEffort))throw Error('Unreviewed reasoning mode.');
 if(config.model!=='gpt-5.4-mini-2026-03-17'||!(config.maxOutputTokens===6000||args.purpose?.economy==='pairs'&&Number.isInteger(config.maxOutputTokens)&&config.maxOutputTokens>=1000&&config.maxOutputTokens<=6000)||config.inputUsdPerMillion!==0.75||config.outputUsdPerMillion!==4.5)throw Error('AI model or price contract needs review.');
 if(!args.key.startsWith('sk-'))throw Error('AI key unavailable.');
 const id=randomUUID();
 const body=structuredRequest(config,args.prompt,args.input,args.schema);
 const bound=requestBound(config,body);await args.budget.reserve(id,bound,{model:config.model,...args.purpose});
 let settled=false;
 try{
  const response=await (args.transport??fetch)('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+args.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error('provider-http-'+response.status);
  const value=await response.json();
  const usage=value.usage;
  const actual=Number.isInteger(usage?.input_tokens)&&Number.isInteger(usage?.output_tokens)&&usage.input_tokens>=0&&usage.output_tokens>=0?Math.ceil(usage.input_tokens*config.inputUsdPerMillion+usage.output_tokens*config.outputUsdPerMillion):null;
  // Unknown usage retains the full reservation. Refusals/incomplete output are never retried automatically.
  await args.budget.settle(id,bound,actual,{responseId:typeof value.id==='string'?value.id:null,status:value.status??'unknown'});settled=true;
  if(actual!==null&&actual>bound)throw Error('AI usage exceeded reservation; operator review required.');
  if(value.status!=='completed'||value.model!==config.model||typeof value.id!=='string'||!Array.isArray(value.output))throw Error('AI output incomplete.');
  const output=value.output.flatMap((o:{content?:{type:string;text?:string}[]})=>o.content??[]);
  if(output.some((c:{type:string})=>c.type==='refusal'))throw Error('AI refused the request.');
  const parts=output.filter((c:{type:string})=>c.type==='output_text');
  if(parts.length!==1||typeof parts[0].text!=='string')throw Error('AI structured output unavailable.');
  return {payload:JSON.parse(parts[0].text),invocation:{model:value.model??config.model,contextId:id,invocationId:value.id},costMicrousd:actual};
 }catch{
  if(!settled)await args.budget.settle(id,bound,null,{status:'unknown-or-failed'});
  throw Error('AI call failed; reservation retained where usage is unknown.');
 }
}
