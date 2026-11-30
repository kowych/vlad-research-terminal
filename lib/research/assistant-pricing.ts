// Standard Responses prices. Sol short/long verified 2026-11-15.
// https://developers.openai.com/api/docs/pricing
// https://developers.openai.com/api/docs/models/gpt-6.1-sol
// https://developers.openai.com/api/docs/guides/prompt-caching
// input_tokens includes cached reads AND writes: the three buckets are disjoint.
const prices={'gpt-6-luna':{input:.1,output:.5,cached:.01,write30m:.125,write12h:.25},'gpt-6.1-sol':{input:2,output:10,cached:.1,write30m:2.5,write12h:5}};
export const SOL_SHORT_INPUT_MAX=272000;
// Conservative input allowance: full context minus the model's128K output capacity.
export const SOL_INPUT_MAX=922000,SOL_CONTEXT_MAX=1050000,SOL_OUTPUT_MAX=128000;
export const ASSISTANT_PROTOCOL_ALLOWANCE=8192;
export function assistantPrice(model:string,inputTokens=0){const p=prices[model as keyof typeof prices];return p?(model==='gpt-6.1-sol'&&inputTokens>SOL_SHORT_INPUT_MAX?{input:p.input*2,output:p.output*1.5,cached:p.cached*2,write30m:p.write30m*2,write12h:p.write12h*2}:p):null;}
export function assistantResponseModel(requested:string,actual:unknown){return typeof actual==='string'&&(actual===requested||new RegExp('^'+requested.replaceAll('.','\\.')+'-\\d{4}-\\d{2}-\\d{2}$').test(actual));}
export function assistantCost(model:string,usage:unknown,ttl='30m'){
 const u=usage as {input_tokens?:number;output_tokens?:number;input_tokens_details?:{cached_tokens?:number;cache_write_tokens?:number;cache_write_tokens_details?:{ttl_30m_tokens?:number;ttl_12h_tokens?:number}}}|null;
 if(!u||!['30m','12h'].includes(ttl))return null;
 if(model==='gpt-6.1-sol'&&(!u.input_tokens_details||typeof u.input_tokens_details!=='object'||u.input_tokens_details.cached_tokens===undefined||u.input_tokens_details.cache_write_tokens===undefined))return null;
 const input=u.input_tokens,output=u.output_tokens,cached=u.input_tokens_details?.cached_tokens??0,written=u.input_tokens_details?.cache_write_tokens??0;
 if(![input,output,cached,written].every(n=>Number.isSafeInteger(n)&&n!>=0)||cached+written>input!)return null;
 if(model==='gpt-6.1-sol'&&(input!>SOL_INPUT_MAX||output!>SOL_OUTPUT_MAX||input!+output!>SOL_CONTEXT_MAX))return null;
 const p=assistantPrice(model,input!);if(!p)return null;
 let written30m=ttl==='30m'?written:0,written12h=ttl==='12h'?written:0,writeBasis='aggregate-ttl';
 if(model==='gpt-6.1-sol'&&Object.hasOwn(u.input_tokens_details!,'cache_write_tokens_details')){
  const d=u.input_tokens_details!.cache_write_tokens_details;
  if(!d||Array.isArray(d)||![d.ttl_30m_tokens,d.ttl_12h_tokens].every(n=>Number.isSafeInteger(n)&&n!>=0)||d.ttl_30m_tokens!+d.ttl_12h_tokens! !==written)return null;
  written30m=d.ttl_30m_tokens!;written12h=d.ttl_12h_tokens!;writeBasis='provider-ttl-buckets';
 }
 const ordinary=input!-cached-written,price={...p,write:ttl==='12h'?p.write12h:p.write30m};
 return {microusd:Math.ceil((ordinary*Math.round(price.input*1000)+cached*Math.round(price.cached*1000)+written30m*Math.round(price.write30m*1000)+written12h*Math.round(price.write12h*1000)+output!*Math.round(price.output*1000))/1000),ordinary,cached,written,input:input!,output:output!,ttl,price,...(model==='gpt-6.1-sol'?{written30m,written12h,writeBasis,pricingPolicy:'standard-sol-2026-11-15',contextBand:input!>SOL_SHORT_INPUT_MAX?'long':'short',contextThreshold:SOL_SHORT_INPUT_MAX}:{})};
}
export function assistantReservationDetails(model:string,wireBytes:number,outputTokens:number,ttl='30m'){
 if(!['30m','12h'].includes(ttl)||!Number.isSafeInteger(wireBytes)||wireBytes<0||!Number.isSafeInteger(outputTokens)||outputTokens<=0)throw Error('unreviewed-model-pricing');
 // Text-only JSON has at most one token per UTF-8 byte as a conservative bound;
 // full wire includes instructions/schema/escaping. 8192 covers protocol framing,
 // not extra history, hidden tools, images, remote files or server conversation.
 const inputUpper=wireBytes+ASSISTANT_PROTOCOL_ALLOWANCE,p=assistantPrice(model,inputUpper);
 if(!p)throw Error('unreviewed-model-pricing');
 if(model==='gpt-6.1-sol'&&(inputUpper>SOL_INPUT_MAX||outputTokens>SOL_OUTPUT_MAX||inputUpper+outputTokens>SOL_CONTEXT_MAX))throw Error('model-context-bound-exceeded');
 // Sol settlement supports both provider write lifetimes. Cover either bucket
 // even with an implicit30m request; the estimate must not underreserve12h writes.
 const worstInputRate=Math.max(p.input,p.cached,model==='gpt-6.1-sol'?Math.max(p.write30m,p.write12h):ttl==='12h'?p.write12h:p.write30m),bound=Math.ceil((inputUpper*Math.round(worstInputRate*1000)+outputTokens*Math.round(p.output*1000))/1000);
 return {bound,inputUpper,outputUpper:outputTokens,protocolAllowance:ASSISTANT_PROTOCOL_ALLOWANCE,price:p,worstInputRate,ttl,...(model==='gpt-6.1-sol'?{writeLifetimeBound:'all-supported-sol-write-lifetimes',pricingPolicy:'standard-sol-2026-11-15',contextBand:inputUpper>SOL_SHORT_INPUT_MAX?'long':'short',contextThreshold:SOL_SHORT_INPUT_MAX,inputMax:SOL_INPUT_MAX,contextMax:SOL_CONTEXT_MAX,outputMax:SOL_OUTPUT_MAX}:{})};
}
export function assistantReservation(model:string,wireBytes:number,outputTokens:number,ttl='30m'){return assistantReservationDetails(model,wireBytes,outputTokens,ttl).bound;}
