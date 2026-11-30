import {isDailyPairPaused} from './daily-universe';
import {researchBounds,type PairPacket} from './pair-research';
import type {AIConfig} from './fundamental-ai';
import {subsetPairPacket} from './pair-research-fingerprint';
import {pairClaimOptions} from './pair-claims';
export function researchEligibility(packet:PairPacket,ids:string[]){
 const ready=ids.filter(id=>{const p=packet.pairs.find(p=>p.id===id);return !!p&&!isDailyPairPaused(id)&&pairClaimOptions(packet,p).some(c=>c.group==='price');});
 return {ready,blocked:ids.filter(id=>!ready.includes(id))};
}
export function affordableResearchBatch(packet:PairPacket,ids:string[],remaining:number,config:AIConfig,prompts:{analyst:string;verifier:string},reviewOnly=false){
 ids=ids.filter(id=>!isDailyPairPaused(id));
 for(let n=ids.length;n>0;n--){const part=subsetPairPacket(packet,ids.slice(0,n)),b=researchBounds(config,part,prompts),cost=reviewOnly?b.verifier:b.total;
  if(cost<=remaining&&cost<=Math.floor(config.runUsd*1e6))return {packet:part,bounds:reviewOnly?{...b,analyst:0,total:b.verifier}:b};
 }
 return null;
}
export function retryableResearchAttempt(prior:{status:string;reason:string},explicitReview=false){return prior.status==='budget'||prior.status==='failed'&&(explicitReview||['analysis-unavailable','worker-expired'].includes(prior.reason)||prior.reason.startsWith('monetary-inputs-not-ready:'));}
