import {createHash} from 'node:crypto';
import rubric from '@/data/currency-support-rubric-v2.json';

export {rubric};
export const ANALYST_PROMPT='currency-support-analyst-v1';
export const VERIFIER_PROMPT='currency-support-verifier-v1';
export function canonical(value:unknown):string {
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
}
export function hash(value:unknown){return createHash('sha256').update(canonical(value)).digest('hex');}
export const rubricHash=hash(rubric);
export type Evidence={id:string;economies:string[];kind:'observation'|'news';value?:string;unit?:string;period?:string;availableAt:string;payload:unknown};
export type ReadinessIssue={code:string;detail:string;seriesId?:string};
export type Packet={externalPositions?:import('./external-position').ExternalPosition[];history?:import('./ranking-history').RankingHistory;version:'currency-evidence-v1';cutoff:string;rubricHash:string;universe:string[];evidence:Evidence[];readiness:Record<string,ReadinessIssue[]>;fingerprint:string};
export type Invocation={model:string;contextId:string;invocationId:string;promptVersion:string};
export type Claim={id:string;factor:string;support:number|null;mechanism:string;assumptions:string[];invalidation:string;contraryEvidenceIds:string[];evidenceIds:string[];quotes:{id:string;value:string;unit:string;period:string}[]};
export type Candidate={version:'currency-candidate-v1';economy:string;cutoff:string;evidenceHash:string;rubricHash:string;invocation:Invocation;claims:Claim[]};
export type Review={version:'currency-review-v1';evidenceHash:string;candidateHash:string;rubricHash:string;invocation:Invocation;decision:'accept'|'request_changes'|'insufficient_evidence';rubricAccepted:boolean;claimReviews:{claimId:string;disposition:'supported'|'conditional'|'unsupported'|'contradicted'|'insufficient_evidence';evidenceIds:string[];reason:string;requiredLabel:string|null}[];omittedContradictions:string[];missingEvidence:string[]};
export type Rating={economy:string;score:number;factors:{id:string;score:number;weight:number;claimId:string}[];conditional:boolean;labels:string[]};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=2000;
const strings=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(text)&&new Set(v).size===v.length;
const invocation=(v:unknown,prompt:string):v is Invocation=>object(v)&&['model','contextId','invocationId'].every(k=>text(v[k]))&&v.promptVersion===prompt;
const listSame=(a:string[],b:string[])=>canonical([...a].sort())===canonical([...b].sort());
export function checkCandidate(packet:Packet,input:unknown):string[] {
  const errors:string[]=[];
  if(!object(input)||input.version!=='currency-candidate-v1'||!invocation(input.invocation,ANALYST_PROMPT)||!text(input.economy)||!packet.universe.includes(input.economy)||!Array.isArray(input.claims))return ['candidate-schema'];
  if(input.evidenceHash!==hash(packet)||input.cutoff!==packet.cutoff||input.rubricHash!==rubricHash||packet.rubricHash!==rubricHash)errors.push('candidate-binding');
  const ids=new Set<string>(),factors=new Set<string>();
  for(const c of input.claims){
    if(!object(c)||!text(c.id)||!text(c.factor)||!rubric.factors.some(f=>f.id===c.factor)||!(c.support===null||[-2,-1,0,1,2].includes(c.support as number))||!text(c.mechanism)||!text(c.invalidation)||!strings(c.assumptions)||!strings(c.evidenceIds)||!strings(c.contraryEvidenceIds)||!Array.isArray(c.quotes)) {errors.push('claim-schema');continue;}
    if(ids.has(c.id)||factors.has(c.factor))errors.push('duplicate-claim-or-factor');ids.add(c.id);factors.add(c.factor);
    // Numeric claims must be typed exact quotes; prose is deliberately non-numeric.
    if([c.mechanism,c.invalidation,...c.assumptions].some(t=>/\p{N}/u.test(t)))errors.push('untyped-number');
    if(c.support!==null&&!c.evidenceIds.length)errors.push('missing-factor-evidence');
    for(const id of [...c.evidenceIds,...c.contraryEvidenceIds]){
      const e=packet.evidence.find(e=>e.id===id);
      if(!e||!e.economies.includes(input.economy)||Date.parse(e.availableAt)>Date.parse(packet.cutoff))errors.push('unknown-or-future-evidence');
    }
    for(const q of c.quotes){
      if(!object(q)){errors.push('quote-schema');continue;}
      const e=packet.evidence.find(e=>e.id===q.id);
      if(!e||e.kind!=='observation'||!c.evidenceIds.includes(e.id)||q.value!==e.value||q.unit!==e.unit||q.period!==e.period)errors.push('quote-mismatch');
    }
  }
  if(!listSame([...factors],rubric.factors.map(f=>f.id)))errors.push('incomplete-factors');
  return [...new Set(errors)];
}
export function reviewGate(packet:Packet,candidateInput:unknown,reviewInput:unknown):{ok:boolean;issues:string[];rating:Rating|null} {
  const issues=checkCandidate(packet,candidateInput);
  if(issues.length)return {ok:false,issues,rating:null};
  const candidate=candidateInput as Candidate;
  if(!object(reviewInput)||reviewInput.version!=='currency-review-v1'||!invocation(reviewInput.invocation,VERIFIER_PROMPT)||!Array.isArray(reviewInput.claimReviews)||!strings(reviewInput.omittedContradictions)||!strings(reviewInput.missingEvidence))return {ok:false,issues:['review-schema'],rating:null};
  const review=reviewInput as Review;
  if(review.evidenceHash!==hash(packet)||review.candidateHash!==hash(candidate)||review.rubricHash!==rubricHash)issues.push('review-binding');
  if(review.invocation.contextId===candidate.invocation.contextId||review.invocation.invocationId===candidate.invocation.invocationId)issues.push('review-not-separate');
  if(review.decision!=='accept'||review.rubricAccepted!==true)issues.push('review-not-accepted');
  if(review.omittedContradictions.length||review.missingEvidence.length)issues.push('unresolved-review-gaps');
  if(!listSame(review.claimReviews.map(r=>r?.claimId),candidate.claims.map(c=>c.id)))issues.push('review-coverage');
  const labels:string[]=[];
  for(const c of candidate.claims){
    const r=review.claimReviews.find(r=>r?.claimId===c.id);
    if(c.support===null)issues.push('unassessed-factor');
    if(!r||!['supported','conditional'].includes(r.disposition)||!strings(r.evidenceIds)||!listSame(r.evidenceIds,[...new Set([...c.evidenceIds,...c.contraryEvidenceIds])])||!text(r.reason))issues.push('claim-not-supported');
    if(r?.disposition==='conditional'){
      if(!text(r.requiredLabel)||/\p{N}/u.test(r.requiredLabel)||!c.assumptions.length)issues.push('missing-conditional-label');else labels.push(r.requiredLabel);
    }
  }
  if(!Array.isArray(packet.readiness[candidate.economy])||packet.readiness[candidate.economy].length)issues.push('source-readiness');
  if(issues.length)return {ok:false,issues:[...new Set(issues)],rating:null};
  const factors=rubric.factors.map(f=>{const c=candidate.claims.find(c=>c.factor===f.id)!;return {id:f.id,score:(c.support!+2)*2.5,weight:f.weight,claimId:c.id};});
  const score=Math.round(factors.reduce((sum,f)=>sum+f.score*f.weight/100,0)*10)/10;
  return {ok:true,issues:[],rating:{economy:candidate.economy,score,factors,conditional:labels.length>0,labels}};
}
export function rankRatings(ratings:Rating[]){
  const sorted=[...ratings].sort((a,b)=>b.score-a.score||a.economy.localeCompare(b.economy));
  return sorted.map((r,i)=>({...r,rank:i&&r.score===sorted[i-1].score?sorted.findIndex(s=>s.score===r.score)+1:i+1}));
}
