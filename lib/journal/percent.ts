// Results as % of the account (owner decision, 5 Dec 2026): the manual R of each close times the entry's private USD
// risk, over the account size in force on the entry's Warsaw day. Computed on read and never stored; the private
// inputs (USD risk, account size) never leave the server, only the percentage does.
import {warsawInput,type Idea} from './model';
export type AccountSize={accountId:string;from:string;usd:number};
export function sizeAt(sizes:AccountSize[],accountId:string|undefined,at:string):number|null{
 const day=warsawInput(at).slice(0,10);let best:AccountSize|null=null;
 for(const s of sizes)if(s.accountId===accountId&&s.from<=day&&(!best||s.from>best.from))best=s;
 return best?.usd??null;
}
export function closePct(resultR:unknown,entry:Idea['entries'][number]|undefined,sizes:AccountSize[]):number|null{
 const size=entry?sizeAt(sizes,entry.accountId,entry.at):null,risk=entry?.risk?.value;
 if(typeof resultR!=='number'||!Number.isFinite(resultR)||!size||!risk)return null;
 return Math.round(resultR*risk/size*1e8)/1e6; // float noise removed; shown to 0.01 by percentLabel
}
// A copy with resultPct on every close (and its corrected history); the stored idea is never touched.
export function withPercent(idea:Idea,sizes:AccountSize[]):Idea{
 const copy=structuredClone(idea);
 for(const f of copy.followUps){const entry=copy.entries.find(e=>e.id===f.entryId);
  for(const c of [f.change,...(f.closeHistory??[]).map(h=>h.change)])if(c.kind==='close')c.resultPct=closePct(c.resultR,entry,sizes);}
 return copy;
}
// Half away from zero to 0.01; the 1e-9 nudge stops binary forms (2.775 → 2.7749…) rounding down.
export function percentLabel(value:number){const n=Math.sign(value)*Math.round(Math.abs(value)*100+1e-9)/100;return (n>0?'+':n<0?'−':'')+Math.abs(n).toString()+'%';}
