import type {MonetaryPacket} from './monetary-support.server';
export type MonetaryAnalysis={currency:string;summary:string;counterpoint:string;evidenceIds:string[]};
export type MonetaryReview={currency:string;accepted:boolean;reason:string;evidenceIds:string[]};
const str={type:'string'},ids=()=>({type:'array',items:{type:'string'}});
const object=(properties:Record<string,unknown>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const analystSchema=object({rows:{type:'array',items:object({currency:str,summary:str,counterpoint:str,evidenceIds:ids()})}});
export const verifierSchema=object({decision:{type:'string',enum:['accept','reject']},arithmeticCorrect:{type:'boolean'},scopeCorrect:{type:'boolean'},rows:{type:'array',items:object({currency:str,accepted:{type:'boolean'},reason:str,evidenceIds:ids()})},issues:ids()});
const sameIds=(a:unknown,b:string[])=>Array.isArray(a)&&a.every(x=>typeof x==='string')&&new Set(a).size===a.length&&JSON.stringify([...a].sort())===JSON.stringify([...new Set(b)].sort());
export function checkMonetaryAnalysis(packet:MonetaryPacket,payload:unknown):payload is {rows:MonetaryAnalysis[]}{
 const rows=(payload as {rows?:MonetaryAnalysis[]}|null)?.rows;
 return packet.rows.length>0&&packet.rows.length===(packet.universe?.length??7)&&Array.isArray(rows)&&rows.length===packet.rows.length&&new Set(rows.map(r=>r.currency)).size===packet.rows.length&&rows.every(r=>{
  const original=packet.rows.find(x=>x.currency===r.currency);
  return !!original&&[r.summary,r.counterpoint].every(s=>typeof s==='string'&&s.trim().length>0&&s.length<=240&&!/\p{N}/u.test(s))&&sameIds(r.evidenceIds,original.evidence.map(e=>e.id));
 });
}
export function checkMonetaryReview(packet:MonetaryPacket,payload:unknown,analystContext:string,verifierContext:string):payload is {decision:'accept';arithmeticCorrect:true;scopeCorrect:true;rows:MonetaryReview[];issues:[]}{
 const v=payload as {decision?:string;arithmeticCorrect?:boolean;scopeCorrect?:boolean;rows?:MonetaryReview[];issues?:unknown[]}|null;
 return packet.rows.length>0&&packet.rows.length===(packet.universe?.length??7)&&analystContext!==verifierContext&&!!analystContext&&!!verifierContext&&v?.decision==='accept'&&v.arithmeticCorrect===true&&v.scopeCorrect===true&&Array.isArray(v.issues)&&v.issues.length===0&&Array.isArray(v.rows)&&v.rows.length===packet.rows.length&&new Set(v.rows.map(r=>r.currency)).size===packet.rows.length&&v.rows.every(r=>{
  const original=packet.rows.find(x=>x.currency===r.currency);return !!original&&r.accepted===true&&typeof r.reason==='string'&&r.reason.trim().length>0&&r.reason.length<=600&&sameIds(r.evidenceIds,original.evidence.map(e=>e.id));
 });
}
