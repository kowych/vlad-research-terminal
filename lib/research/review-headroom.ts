import {isDailyPairPaused} from './daily-universe';
import {AI_REQUEST_TIMEOUT_MS} from './fundamental-ai';
import type {MonetaryBoard} from './monetary-support.server';
import type {PairPacket} from './pair-research';
// Conservative upper bound: affordability may split every remaining pair into
// its own two-call batch. One extra request timeout allows local publication.
export const reviewHeadroomMs=(pairs:number,monetary=false)=>AI_REQUEST_TIMEOUT_MS*(2*(pairs+Number(monetary))+1);
export function monetaryHeadroomIssues(board:MonetaryBoard,until:number,review=false){
 const issues=[...board.issues];
 if(!board.policyChecks?.length)issues.push('Policy check deadlines unavailable');
 for(const c of board.policyChecks??[])if(!c.validUntil||!Number.isFinite(Date.parse(c.validUntil))||Date.parse(c.validUntil)<=until)issues.push(c.currency+': policy check expires before review/publication ('+(c.validUntil??'unknown')+')');
 if(review){
  if(board.review?.status!=='current')issues.push('Monetary review '+(board.review?.status??'missing'));
  else if(!board.review.validUntil||!Number.isFinite(Date.parse(board.review.validUntil))||Date.parse(board.review.validUntil)<=until)issues.push('Monetary review expires before pair publication ('+(board.review.validUntil??'unknown')+')');
 }
 return [...new Set(issues)];
}
export function pairHeadroomIssues(packet:PairPacket,ids:string[],until:number){
 return ids.filter(id=>!isDailyPairPaused(id)).flatMap(id=>{
  const quote=packet.facts.find(f=>f.id==='price:'+id)?.data as {acquiredAt?:string}|undefined;
  const expiry=Date.parse(quote?.acquiredAt??'')+3600000;
  const issues=!Number.isFinite(expiry)||expiry<=until?[id+': native price expires before review/publication']:[];
  const pair=packet.pairs.find(p=>p.id===id);
  for(const fact of packet.facts.filter(f=>f.kind==='macro'&&pair?.evidenceIds.includes(f.id))){
   const input=fact.data as {validUntil?:string|null};
   if(!input.validUntil||!Number.isFinite(Date.parse(input.validUntil))||Date.parse(input.validUntil)<=until)issues.push(id+': '+fact.id+' expires before review/publication');
  }
  return issues;
 });
}
