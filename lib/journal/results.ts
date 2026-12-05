import {execution,type Idea} from './model';
// % of the account (resultPct, added on read by withPercent); null until every close has one.
export function ideaRecordedResult(idea:Idea):number|null{
 if(!idea.entries.length||idea.entries.some(e=>execution(e,idea.followUps).remaining!==0))return null;
 const ids=new Set(idea.entries.map(e=>e.id)),seen=new Set<string>(),values:number[]=[];
 for(const f of idea.followUps){if(!f.entryId||!ids.has(f.entryId)||f.change.kind!=='close'||seen.has(f.id))continue;seen.add(f.id);if(typeof f.change.resultPct!=='number'||!Number.isFinite(f.change.resultPct))return null;values.push(f.change.resultPct);}
 return values.length?sumRecordedR(values):null;
}
// Sum the decimal forms entered by the owner, avoiding a false tiny P/L at zero.
export function sumRecordedR(values:number[]){
 const parts=values.map(v=>{const [mantissa,exp='0']=v.toString().toLowerCase().split('e'),digits=mantissa.replace('.',''),scale=(mantissa.split('.')[1]?.length??0)-Number(exp);return {digits:BigInt(digits),scale};});
 const scale=Math.max(0,...parts.map(p=>p.scale)),sum=parts.reduce((n,p)=>n+p.digits*BigInt(10)**BigInt(scale-p.scale),BigInt(0));return Number(sum.toString()+'e-'+scale);
}
export function recordedRLabel(value:number){const number=Number(value.toPrecision(12));return (number>0?'+':number<0?'−':'')+Math.abs(number).toString()+'R';}
