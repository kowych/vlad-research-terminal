import {isDailyPairPaused,NZD_ANALYSIS_PAUSED} from './daily-universe';
import {CLAIM_CONTRACT,CLAIM_CODES,pairClaimOptions,checkedTypedClaim,renderTypedClaim} from './pair-claims';
import {pairDataCoverage} from './pair-data-standard';
import {createHash,randomUUID} from 'node:crypto';
import {structuredCall,structuredRequest,requestBound,type AIConfig,type Budget} from './fundamental-ai';

export const PAIR_RESEARCH_VERSION='pair-research-v4';
export const RESEARCH_HORIZON='20-sessions';
export type Direction='long'|'short'|'neutral'|'unknown';
export type Fact={id:string;kind:string;knownAt:string;sourceIds:string[];data:unknown};
export type PairInput={dataCoverage?:import('./pair-data-standard').PairDataCoverage;id:string;symbol:string;marketCurrent:boolean;allowedPriceBias?:Direction[];monetary:Direction;entry:'wait'|'avoid'|'ready'|'unknown';evidenceIds:string[];missing:string[]};
export type PairPacket={monetaryMethod?:string;decisionFingerprint?:string;contractHash?:string;claimContract?:string;dataStandard?:string;version:typeof PAIR_RESEARCH_VERSION;horizon:typeof RESEARCH_HORIZON;cutoff:string;contextId:string;methodologyHash?:string;facts:Fact[];pairs:PairInput[];previous:{id:string;priceBias:Direction;summary:unknown}[]};
export type Claim={en:string;ru:string;evidenceIds:string[]};
export type PairAnalysis={limitations?:Claim[];scope?:'price-only'|'price-and-monetary';claimCodes?:{summary:string[];counter:string[]};id:string;priceBias:Direction;monetary:Direction;summary:Claim;counter:Claim;invalidation:Claim;invalidationCode?:string};
export type PairReview={id:string;issues:string[];warnings:string[];reason:string;evidenceIds:string[]};
export type PairResearch={monetaryMethod?:string;validatedAt?:string;validatedContextId?:string;runId:string;contextId:string;cutoff:string;publishedAt:string;current:boolean;horizon:typeof RESEARCH_HORIZON;analysis:PairAnalysis;entry:PairInput['entry'];missing:string[]};
export type ResearchStatus={id:string;status:string;reason:string;updatedAt:string};
// Only a fresh, finite, non-quarantined native quote can support a current price thesis.
export function researchPriceCurrent(poi:{state:string;price:number|null;priceAt:string|null;issues:string[]}|undefined,structureStatus:string|undefined,cutoff:string){
 if(!poi||!['current','partial'].includes(poi.state)||!Number.isFinite(poi.price)||poi.price===null||poi.price<=0||!poi.priceAt||poi.issues.includes('source-quarantine')||structureStatus!=='current')return false;
 const age=Date.parse(cutoff)-Date.parse(poi.priceAt);
 return Number.isFinite(age)&&age>=0&&age<=3600000;
}
export const researchHash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const object=(properties:Record<string,unknown>)=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const string={type:'string'},directions={type:'string',enum:['long','short','neutral','unknown']};
const REVIEW_ISSUES=['unsupported','contradicted','missing-evidence','orientation','horizon','double-counting','translation','invalidation','scope','instructions-in-source'];
const ids={type:'array',items:string,minItems:1,maxItems:5};
const claim=object({claimIds:{type:'array',minItems:1,maxItems:2,items:{type:'string',enum:CLAIM_CODES}}});
export const pairAnalystSchema=object({pairs:{type:'array',minItems:1,maxItems:24,items:object({id:string,priceBias:directions,monetary:directions,summary:claim,counter:claim,invalidationCode:{type:'string',enum:['d1-turns-bearish','d1-turns-bullish','d1-state-changes','data-updated']}})}});
export const pairVerifierSchema=object({pairs:{type:'array',minItems:1,maxItems:24,items:object({id:string,warnings:{type:'array',maxItems:5,items:{type:'string',enum:['partial-fundamentals','news-incomplete','positioning-missing','horizon-unvalidated','mixed-price-evidence']}},reason:{type:'string',maxLength:160},evidenceIds:ids,issues:{type:'array',maxItems:8,items:{type:'string',enum:REVIEW_ISSUES}}})}});
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));
export function invalidationCode(direction:Direction){return direction==='long'?'d1-turns-bearish':direction==='short'?'d1-turns-bullish':direction==='neutral'?'d1-state-changes':'data-updated';}
function newsLimitation(packet:PairPacket,id:string){
 const data=packet.facts.find(f=>f.id==='limits:'+id)?.data as {news?:ReturnType<typeof import('../news/context').newsSourceCoverage>}|undefined;
 return data?.news&&data.news.status!=='available'?data.news:null;
}
export function materializeAnalysis(row:Record<string,unknown>,packet:PairPacket):PairAnalysis{
 const pair=packet.pairs.find(p=>p.id===row.id);if(!pair)throw Error('Unknown pair.');
 const options=pairClaimOptions(packet,pair),summary=renderTypedClaim(row.summary,options),counter=renderTypedClaim(row.counter,options);
 const scope=pairDataCoverage(pair,packet.facts,packet.cutoff).status==='ready'?'price-and-monetary':'price-only';
 const direction=row.priceBias as Direction;
 const news=newsLimitation(packet,pair.id),sources=news?.sources.map(s=>s.name+(s.httpStatus&&s.httpStatus>=400?' (HTTP '+s.httpStatus+')':'')).join('; ');
 const limitations:Claim[]=news?[{en:'News coverage is limited'+(sources?': '+sources:'')+'. Missing reports do not establish absence of important events.',ru:'Новостное покрытие ограничено'+(sources?': '+sources:'')+'. Отсутствие материалов не подтверждает отсутствие важных событий.',evidenceIds:['limits:'+pair.id]}]:[];
 const text:Record<Direction,[string,string]>={long:['D1 forms a bearish structure.','На D1 формируется медвежья структура.'],short:['D1 forms a bullish structure.','На D1 формируется бычья структура.'],neutral:['The closed D1 structure changes.','Меняется структура закрытой D1.'],unknown:['Refresh missing or stale evidence.','Обновить отсутствующие или устаревшие данные.']};
 return {...row,...(limitations.length?{limitations}:{}),summary,counter,scope,claimCodes:{summary:(row.summary as {claimIds:string[]}).claimIds,counter:(row.counter as {claimIds:string[]}).claimIds},invalidation:{en:text[direction][0],ru:text[direction][1],evidenceIds:[(direction==='unknown'?'limits:':'structure:')+row.id]}} as PairAnalysis;
}

export function checkPairAnalysis(packet:PairPacket,value:unknown):string[]{
 const errors:string[]=[];
 if(packet.pairs.some(p=>isDailyPairPaused(p.id)))return ['nzd-analysis-paused'];
 if(packet.version!==PAIR_RESEARCH_VERSION||packet.claimContract!==CLAIM_CONTRACT)return ['packet-contract'];
 if(!record(value)||!keys(value,['pairs'])||!Array.isArray(value.pairs)||value.pairs.length!==packet.pairs.length)return ['pair-set'];
 const found=new Set<string>();
 for(const row of value.pairs){
  if(!record(row)||!keys(row,['id','priceBias','monetary','summary','counter','invalidationCode'])||typeof row.id!=='string'){errors.push('schema');continue;}
  const pair=packet.pairs.find(p=>p.id===row.id);
  if(!pair||found.has(row.id)){errors.push('pair-set');continue;}found.add(row.id);
  if(!['long','short','neutral','unknown'].includes(String(row.priceBias))||row.monetary!==pair.monetary)errors.push(row.id+':direction');
  const coverage=pairDataCoverage(pair,packet.facts,packet.cutoff);
  const priceReady=pair.marketCurrent&&!coverage.missing.some(m=>['closed-D1-state','closed-H4-candle','native-price','cutoff'].includes(m))&&!coverage.stale.includes('native-price-or-closed-bars');
  if(!priceReady&&row.priceBias!=='unknown')errors.push(row.id+':stale-direction');
  if(pair.allowedPriceBias&&!pair.allowedPriceBias.includes(row.priceBias as Direction))errors.push(row.id+':unsupported-price-direction');
  if(row.invalidationCode!==invalidationCode(row.priceBias as Direction))errors.push(row.id+':invalidation-direction');
  const options=pairClaimOptions(packet,pair),summary=checkedTypedClaim(row.summary,options),counter=checkedTypedClaim(row.counter,options);
  if(!summary)errors.push(row.id+':summary');
  if(!counter)errors.push(row.id+':counter');
  if(summary&&['long','short'].includes(String(row.priceBias))&&!summary.some(c=>c.group==='price'&&c.direction===row.priceBias))errors.push(row.id+':unsupported-price-thesis');
  if(summary&&row.priceBias==='unknown'&&!summary.some(c=>c.code==='price-unavailable'||c.code==='fundamentals-limited'))errors.push(row.id+':unknown-thesis');
  if(summary&&row.priceBias==='neutral'&&!summary.some(c=>c.group==='price'))errors.push(row.id+':neutral-thesis');
  const opposite=row.priceBias==='long'?'short':row.priceBias==='short'?'long':null;
  const contrary=options.filter(c=>opposite&&c.direction===opposite&&c.group!=='h4');
  if(counter&&contrary.length&&!counter.some(c=>contrary.some(o=>o.code===c.code)))errors.push(row.id+':omitted-counter');
  if(counter&&coverage.status==='partial'&&!counter.some(c=>c.code==='fundamentals-limited'||c.code==='price-unavailable'))errors.push(row.id+':coverage-scope');

 }
 return [...new Set(errors)];
}
export function completeCounter(packet:PairPacket,row:Record<string,unknown>){
 const errors=checkPairAnalysis(packet,{pairs:[row]});
 if(errors.length!==1||errors[0]!==row.id+':omitted-counter')return row;
 const pair=packet.pairs[0],options=pairClaimOptions(packet,pair),opposite=row.priceBias==='long'?'short':'long';
 const contrary=options.filter(c=>c.direction===opposite&&c.group!=='h4');
 // Rates first, then D1 structure/close, then slope. All codes are source-bound facts.
 const priority=['rates-long','rates-short','d1-up','d1-down','d1-above-ma','d1-below-ma','price-above-ma','price-below-ma','ma-rising','ma-falling'];
 contrary.sort((a,b)=>priority.indexOf(a.code)-priority.indexOf(b.code));
 const old=(row.counter as {claimIds:string[]}).claimIds;
 const limitation=old.filter(c=>c==='fundamentals-limited'||c==='price-unavailable');
 const repaired={...row,counter:{claimIds:[contrary[0].code,...limitation].slice(0,2)}};
 return checkPairAnalysis(packet,{pairs:[repaired]}).length?row:repaired;
}
export function checkPairReview(packet:PairPacket,value:unknown):value is {pairs:PairReview[]}{
 if(!record(value)||!keys(value,['pairs'])||!Array.isArray(value.pairs)||value.pairs.length!==packet.pairs.length)return false;
 const seen=new Set<string>();
 return value.pairs.every(r=>record(r)&&(!Array.isArray(r.issues)||r.issues.length>0||!newsLimitation(packet,String(r.id))||(Array.isArray(r.warnings)&&r.warnings.includes('news-incomplete')&&Array.isArray(r.evidenceIds)&&r.evidenceIds.includes('limits:'+r.id)))&&keys(r,['id','issues','warnings','reason','evidenceIds'])&&typeof r.id==='string'&&!seen.has(r.id)&&!!seen.add(r.id)&&packet.pairs.some(p=>p.id===r.id)&&Array.isArray(r.warnings)&&r.warnings.length<=5&&r.warnings.every(w=>typeof w==='string'&&['partial-fundamentals','news-incomplete','positioning-missing','horizon-unvalidated','mixed-price-evidence'].includes(w))&&typeof r.reason==='string'&&r.reason.trim().length>0&&r.reason.length<=160&&Array.isArray(r.evidenceIds)&&r.evidenceIds.length>0&&r.evidenceIds.length<=5&&r.evidenceIds.every(id=>typeof id==='string'&&packet.pairs.find(p=>p.id===r.id)!.evidenceIds.includes(id))&&Array.isArray(r.issues)&&r.issues.length<=8&&r.issues.every(i=>typeof i==='string'&&REVIEW_ISSUES.includes(i)));
}
export function analystConfig(config:AIConfig,count:number):AIConfig{return {...config,maxOutputTokens:Math.min(6000,2000+500*count)};}
export function verifierConfig(config:AIConfig,count=24):AIConfig{return {...config,maxOutputTokens:Math.min(3000,1000+250*count)};}
export const candidateByteLimit=(count:number)=>Math.min(MAX_CANDIDATE_BYTES,1000+4000*count);
export const MAX_CANDIDATE_BYTES=24000;
function modelData(v:unknown):unknown{
 if(Array.isArray(v))return v.map(modelData);
 if(record(v))return Object.fromEntries(Object.entries(v).filter(([k])=>!['evidenceIds','snapshotIds','barIds','correlatedSignals','role'].includes(k)).map(([k,value])=>[k,modelData(value)]));
 return v;
}
export function modelPairPacket(packet:PairPacket){
 const used=new Set(packet.pairs.flatMap(p=>p.evidenceIds));
 return {...packet,pairs:packet.pairs.map(p=>({...p,claimOptions:pairClaimOptions(packet,p).map(c=>c.code)})),evidenceHash:researchHash(packet.facts),facts:packet.facts.filter(f=>used.has(f.id)).map(fact=>{
  const data=record(fact.data)?{...fact.data}:fact.data;
  // Quotes/transforms are host-owned. Full numeric inputs and lineage remain in the frozen archive.
  if(record(data)){
   delete data.sourceIds;
   if(fact.kind==='monetary'){delete data.policyEvidence;delete data.definition;delete data.sourceUrl;}
   if(fact.kind==='technical'&&data.candle){data.h4Candle=data.candle;delete data.candle;}
   if(fact.kind==='macro'){
    delete data.inputs;delete data.knownAt;delete data.checkedAt;delete data.sourceUrl;
    if(record(data.definition))data.definition=Object.fromEntries(Object.entries(data.definition).filter(([key])=>!['historyYears','historyContract','officialReleaseContract','externalIdBasis'].includes(key)));
   }
  }
  return {id:fact.id,kind:fact.kind,knownAt:fact.knownAt,data:modelData(data)};
 })};
}

export function researchBounds(config:AIConfig,packet:PairPacket,prompts:{analyst:string;verifier:string}){
 const analyst=requestBound(analystConfig(config,packet.pairs.length),structuredRequest(analystConfig(config,packet.pairs.length),prompts.analyst,modelPairPacket(packet),analystSchemaFor(packet)));
 // Buffer for the exact JSON candidate is checked again before the verifier call.
 const verifier=requestBound(verifierConfig(config,packet.pairs.length),structuredRequest(verifierConfig(config,packet.pairs.length),prompts.verifier,{packet:modelPairPacket(packet),candidate:'x'.repeat(candidateByteLimit(packet.pairs.length))},verifierSchemaFor(packet)));
 return {analyst,verifier,total:analyst+verifier};
}
export function analystSchemaFor(packet:PairPacket){
 const s=structuredClone(pairAnalystSchema) as unknown as {properties:{pairs:{minItems:number;maxItems:number;items:{properties:{id:unknown;priceBias:unknown;monetary:unknown;invalidationCode:unknown;summary:{properties:{claimIds:{items:{enum:readonly string[]}}}};counter:{properties:{claimIds:{items:{enum:readonly string[]}}}}}}}}};
 s.properties.pairs.minItems=packet.pairs.length;s.properties.pairs.maxItems=packet.pairs.length;s.properties.pairs.items.properties.id={type:'string',enum:packet.pairs.map(p=>p.id)};
 if(packet.pairs.length===1){const p=packet.pairs[0],allowed=p.marketCurrent?(p.allowedPriceBias??['long','short','neutral','unknown']):['unknown'];s.properties.pairs.items.properties.priceBias={type:'string',enum:allowed};s.properties.pairs.items.properties.monetary={type:'string',enum:[p.monetary]};s.properties.pairs.items.properties.invalidationCode={type:'string',enum:allowed.map(d=>invalidationCode(d as Direction))};const eligible=pairClaimOptions(packet,p).map(c=>c.code);s.properties.pairs.items.properties.summary.properties.claimIds.items.enum=eligible;s.properties.pairs.items.properties.counter.properties.claimIds.items.enum=eligible;}
 return s;
}
export function verifierSchemaFor(packet:PairPacket){const s=structuredClone(pairVerifierSchema) as unknown as {properties:{pairs:{minItems:number;maxItems:number;items:{properties:{id:unknown}}}}};s.properties.pairs.minItems=packet.pairs.length;s.properties.pairs.maxItems=packet.pairs.length;s.properties.pairs.items.properties.id={type:'string',enum:packet.pairs.map(p=>p.id)};return s;}
export async function runPairAgents(args:{retainedAnalyst?:{payload:unknown;invocation:unknown};packet:PairPacket;config:AIConfig;key:string;prompts:{analyst:string;verifier:string};budget:Budget;transport?:typeof fetch;retain?:(role:string,payload:unknown,invocation:unknown)=>Promise<void>}){
 const {packet,config,prompts}=args;
 if(packet.pairs.some(p=>isDailyPairPaused(p.id)))throw Error(NZD_ANALYSIS_PAUSED);
 if(packet.version!==PAIR_RESEARCH_VERSION||packet.claimContract!==CLAIM_CONTRACT)throw Error('Analyst evidence check failed: packet contract');
 const planned=researchBounds(config,packet,prompts),bounds=args.retainedAnalyst?{...planned,analyst:0,total:planned.verifier}:planned,chainId=randomUUID();
 // One atomic reservation covers BOTH calls before either can spend money.
 await args.budget.reserve(chainId,bounds.total,{feature:PAIR_RESEARCH_VERSION,role:'chain',model:config.model});
 const calls=new Map<string,{bound:number;actual:number|null;settled:boolean}>();let allocated=0;
 const budget:Budget={async reserve(id,bound){if(calls.size>=2||allocated+bound>bounds.total)throw Error('Research chain bound exceeded.');calls.set(id,{bound,actual:null,settled:false});allocated+=bound;},async settle(id,bound,actual){const c=calls.get(id);if(!c||c.bound!==bound||c.settled)throw Error('Invalid research settlement.');c.actual=actual;c.settled=true;}};
 try{
  const analyst=args.retainedAnalyst??await structuredCall({...args,config:analystConfig(config,packet.pairs.length),prompt:prompts.analyst,input:modelPairPacket(packet),schema:analystSchemaFor(packet),budget,purpose:{economy:'pairs',role:'analyst'}});
  await args.retain?.('analyst',analyst.payload,analyst.invocation);
  if(!record(analyst.payload)||!keys(analyst.payload,['pairs'])||!Array.isArray(analyst.payload.pairs))throw Error('Analyst evidence check failed: schema');
  const raw=analyst.payload.pairs;
  const valid=packet.pairs.flatMap(pair=>{const matches=raw.filter(r=>record(r)&&r.id===pair.id);if(matches.length!==1)return [];const single={...packet,pairs:[pair]},row=completeCounter(single,matches[0]);return !checkPairAnalysis(single,{pairs:[row]}).length?[row]:[];}) as Record<string,unknown>[];
  if(!valid.length)throw Error('Analyst evidence check failed: no valid pairs');
  const reviewPacket={...packet,pairs:packet.pairs.filter(p=>valid.some(r=>r.id===p.id))},reviewCandidate={pairs:valid};
  if(Buffer.byteLength(JSON.stringify(reviewCandidate))>candidateByteLimit(packet.pairs.length))throw Error('Candidate exceeded review bound.');
  const verifier=await structuredCall({...args,config:verifierConfig(config,reviewPacket.pairs.length),prompt:prompts.verifier,input:{packet:modelPairPacket(reviewPacket),candidate:reviewCandidate},schema:verifierSchemaFor(reviewPacket),budget,purpose:{economy:'pairs',role:'verifier'}});
  await args.retain?.('verifier',verifier.payload,verifier.invocation);
  if(!checkPairReview(reviewPacket,verifier.payload))throw Error('Verifier evidence check failed.');
  const candidate={pairs:valid.map(row=>materializeAnalysis(row,packet))};
  return {candidate,review:verifier.payload,accepted:candidate.pairs.filter(p=>verifier.payload.pairs.some((r:PairReview)=>r.id===p.id&&r.issues.length===0)),bounds};
 }finally{
  const known=[...calls.values()].every(c=>c.settled&&c.actual!==null);
  await args.budget.settle(chainId,bounds.total,known?[...calls.values()].reduce((n,c)=>n+c.actual!,0):null,{feature:PAIR_RESEARCH_VERSION,calls:[...calls].map(([id,c])=>({id,...c})),unknownUsage:!known});
 }
}
