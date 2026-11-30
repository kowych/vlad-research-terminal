import type {PilotSemanticSnapshot} from './ai-context-pilot-projection';
export const PILOT_VERSION='ai-context-pilot-v1';
export const PILOT_PAIRS={'eur-usd':['EUR','USD'],'gbp-usd':['GBP','USD'],'usd-jpy':['USD','JPY'],'eur-jpy':['EUR','JPY']} as const;
export type PilotPair=keyof typeof PILOT_PAIRS;
export type Fact={id:string;type:string;currencies:string[];publisher:string;url:string|null;sourcePublishedAt:string|null;datePrecision:string;availableAt:string|null;observedAt:string|null;checkedAt:string|null;validUntil:string|null;referencePeriod:unknown;readExtent:'metadata'|'excerpt'|'full-text-read';acquisition:string;rights:string;status:string;data:Record<string,unknown>};
export type PairCoverage={pair:PilotPair;dataEligibility:'eligible'|'limited'|'excluded';reasons:string[];h4:string|null;d1:string|null;nearestHigh:string|null};
export type PilotPacket={version:string;localCutoff:string;evidenceCutoff:string;scope:PilotPair[];facts:Fact[];coverage:PairCoverage[];limitations:string[];omissions:Record<string,unknown>;web:unknown[]};
export type EvidenceBlock={interpretation:string;factIds:string[];gaps:string[]};
export type PilotCard={pair:PilotPair;direction:'base-up'|'base-down';horizonDays:number;thesis:string;macro:EvidenceBlock;price:EvidenceBlock;news:EvidenceBlock;contradictions:string[];risks:string[];alternative:string;reconsider:string[];reviewBy:string;factIds:string[]};
export type PilotResult={summary:string;candidates:PilotCard[];coverage:{pair:PilotPair;disposition:'candidate'|'watch-without-direction'|'not-selected';reason:string}[];sharedRisks:string[];answer:string|null;revision:{changed:boolean;reason:string;revisionOf:string|null}};
export type PilotContext={version:'context-selection-v1'|'semantic-snapshot-v1';factIds:string[];requestedFactIds:string[];archivedOnly:{id:string;reason:string}[];archivedFields:{id:string;field:string;reason:string}[];wireBytes:number;limit:number;invocationId?:string};
export type PilotReply={answer:string;factIds:string[];revision:{changed:boolean;reason:string;revisionOf:string}};
export type PilotState={id:string;rootId:string;parentId:string|null;kind:'overview'|'question';language:'ru'|'en';question:string|null;status:'running'|'completed'|'data-blocked'|'failed';startedAt:string;finishedAt:string|null;error:string|null;packet:PilotPacket|null;result:PilotResult|null;context?:PilotContext;semanticSnapshot?:PilotSemanticSnapshot;reply?:PilotReply;costMicrousd:number;unknownCalls:number;trace:unknown[]};
export const validPilotId=(id:unknown):id is string=>typeof id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export function safePilotUrl(value:unknown):string|null{try{if(typeof value!=='string'||value.length>2000)return null;const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.')||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname)||u.hostname.includes(':'))return null;return u.href;}catch{return null;}}
// All model URLs are resolved by the host from fact IDs. No model HTML/Markdown.
export function validatePilotResult(value:unknown,packet:PilotPacket,rootId:string,question=false):PilotResult{
 const r=value as PilotResult;
 const text=(v:unknown,max=2500)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
 const texts=(v:unknown,max=10)=>Array.isArray(v)&&v.length<=max&&v.every(x=>text(x));
 const ids=new Set(packet.facts.map(f=>f.id));
 const refs=(v:unknown)=>Array.isArray(v)&&v.length<=24&&v.every(id=>typeof id==='string'&&ids.has(id));
 const block=(v:EvidenceBlock)=>v&&text(v.interpretation)&&refs(v.factIds)&&texts(v.gaps);
 if(!r||!text(r.summary)||!Array.isArray(r.candidates)||r.candidates.length>3||!Array.isArray(r.coverage)||r.coverage.length!==4||new Set(r.coverage.map(c=>c.pair)).size!==4||!texts(r.sharedRisks)||!(r.answer===null||text(r.answer,6000))||question&&!text(r.answer,6000)||!question&&r.answer!==null||!r.revision||typeof r.revision.changed!=='boolean'||!text(r.revision.reason)||r.revision.revisionOf!==(question?rootId:null))throw Error('invalid-model-result');
 for(const c of r.coverage)if(!packet.scope.includes(c.pair)||!['candidate','watch-without-direction','not-selected'].includes(c.disposition)||!text(c.reason))throw Error('invalid-coverage');
 if(new Set(r.candidates.map(c=>c.pair)).size!==r.candidates.length)throw Error('duplicate-pair');
 for(const c of r.candidates){const host=packet.coverage.find(p=>p.pair===c.pair);if(!host||host.dataEligibility==='excluded'||!['base-up','base-down'].includes(c.direction)||!Number.isInteger(c.horizonDays)||c.horizonDays<3||c.horizonDays>21||!text(c.thesis)||!block(c.macro)||!block(c.price)||!block(c.news)||!texts(c.contradictions)||!texts(c.risks)||!texts(c.reconsider)||!c.reconsider.length||!text(c.alternative)||!refs(c.factIds)||!c.price.factIds.includes(host.h4!)||!Number.isFinite(Date.parse(c.reviewBy))||Date.parse(c.reviewBy)<=Date.parse(packet.evidenceCutoff)||Date.parse(c.reviewBy)>Date.parse(packet.evidenceCutoff)+21*86400000)throw Error('invalid-candidate');}
 for(const c of r.coverage)if((c.disposition==='candidate')!==r.candidates.some(p=>p.pair===c.pair))throw Error('inconsistent-selection');
 return r;
}

export function validatePilotReply(value:unknown,packet:PilotPacket,rootId:string):PilotReply{
 const r=value as PilotReply,ids=new Set(packet.facts.map(f=>f.id));
 if(!r||Object.keys(r).some(k=>!['answer','factIds','revision'].includes(k))||typeof r.answer!=='string'||!r.answer.trim()||r.answer.length>6000||!Array.isArray(r.factIds)||!r.factIds.length||r.factIds.length>24||r.factIds.some(id=>typeof id!=='string'||!ids.has(id))||!r.revision||typeof r.revision.changed!=='boolean'||typeof r.revision.reason!=='string'||!r.revision.reason.trim()||r.revision.reason.length>1200||r.revision.revisionOf!==rootId)throw Error('invalid-question-reply');
 return r;
}
