import {createHash} from 'node:crypto';
import type {Fact,PairAnalysis,PairInput,PairPacket} from './pair-research';
import {checkPairAnalysis} from './pair-research';
import {pairClaimOptions,renderTypedClaim} from './pair-claims';
import {pairDataCoverage} from './pair-data-standard';

// Validity of an already reviewed HTF thesis is separate from fresh model inputs
// and from H4 execution clearance. No new direction or model claim is generated.
export const HTF_VALIDITY_VERSION='htf-retention-v1';
export const HTF_QUOTE_MAX_AGE_MS=4*3600000+10*60000;
const ignored=new Set(['validUntil','knownAt','checkedAt','acquiredAt','availableAt','sourceIds','evidenceIds','barIds','snapshotIds','inputIds','inputId','id','assessedAt','policyEvidence']);
const object=(v:unknown)=>(v??{}) as Record<string,unknown>;
function canonical(v:unknown):unknown{
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!ignored.has(k)).sort(([a],[b])=>a.localeCompare(b)).map(([k,value])=>[k,canonical(value)]));
 return v;
}
const fact=(packet:PairPacket,pair:PairInput,id:string)=>packet.facts.find(f=>f.id===id&&pair.evidenceIds.includes(id));
function thesisCoverage(packet:PairPacket,pair:PairInput){
 const c=pairDataCoverage(pair,packet.facts,packet.cutoff);
 // The exact one-hour price gate is retained for NEW analyst calls. Renewal below
 // independently checks the acquired quote against its four-hour source cadence.
 return {...c,status:undefined,stale:c.stale.filter(s=>s!=='native-price-or-closed-bars')};
}
function thesisFact(packet:PairPacket,pair:PairInput,f:Fact){
 const data=object(f.data);
 if(f.kind==='technical'){const {candle,legs,...d1}=data;void candle;void legs;return canonical(d1);}
 if(f.kind==='price'){
  const ma=object(fact(packet,pair,'structure:'+pair.id)?.data).ma20 as number;
  const {price,marketCurrent,nativeH4BarStart,nativeH4BarEnd,currentPriceRelativeToClosedD1Ma20,...rest}=data;
  void marketCurrent;void nativeH4BarStart;void nativeH4BarEnd;void currentPriceRelativeToClosedD1Ma20;
  return canonical({...rest,maSide:(price as number)>ma?'above':(price as number)<ma?'below':'at'});
 }
 if(f.kind==='coverage'){const {entry,missing,...rest}=data;void entry;return canonical({...rest,missing:Array.isArray(missing)?missing.filter(m=>m!=='current-price-or-closed-bars'):missing});}
 return canonical(data);
}
function thesisKey(packet:PairPacket,pair:PairInput){
 const facts=packet.facts.filter(f=>pair.evidenceIds.includes(f.id)&&f.kind!=='calendar').map(f=>({key:f.kind==='publisher-excerpt'?JSON.stringify([f.kind,object(f.data).currency,object(f.data).url,object(f.data).publishedAt]):f.id,kind:f.kind,data:thesisFact(packet,pair,f)})).sort((a,b)=>a.key.localeCompare(b.key));
 return createHash('sha256').update(JSON.stringify({contract:packet.contractHash,method:packet.methodologyHash,version:packet.version,claims:packet.claimContract,standard:packet.dataStandard,horizon:packet.horizon,id:pair.id,symbol:pair.symbol,monetary:pair.monetary,coverage:thesisCoverage(packet,pair),missing:pair.missing.filter(m=>m!=='current-price-or-closed-bars'),facts})).digest('hex');
}
export function revalidateHtfThesis(before:PairPacket,old:PairInput,now:PairPacket,pair:PairInput,analysis:PairAnalysis):PairAnalysis|null{
 if(!before.contractHash||before.contractHash!==now.contractHash||before.methodologyHash!==now.methodologyHash||before.horizon!=='20-sessions'||now.horizon!==before.horizon||!analysis.claimCodes||!analysis.invalidationCode||analysis.priceBias==='unknown'||analysis.id!==pair.id||old.id!==pair.id)return null;
 const cutoff=Date.parse(now.cutoff);if(!Number.isFinite(cutoff)||cutoff<Date.parse(before.cutoff))return null;
 const quote=object(fact(now,pair,'price:'+pair.id)?.data),technical=object(fact(now,pair,'structure:'+pair.id)?.data),at=Date.parse(String(quote.acquiredAt)),barEnd=Date.parse(String(quote.nativeH4BarEnd));
 if(!Number.isFinite(at)||at>cutoff||cutoff-at>HTF_QUOTE_MAX_AGE_MS||!Number.isFinite(barEnd)||barEnd-at>4*3600000||barEnd<=at||cutoff>barEnd+10*60000||!['current','partial'].includes(String(quote.state))||technical.status!=='current'||!Number.isFinite(quote.price)||Number(quote.price)<=0||!Array.isArray(quote.issues)||quote.issues.includes('source-quarantine'))return null;
 const coverage=pairDataCoverage(pair,now.facts,now.cutoff);
 if(coverage.missing.some(m=>['cutoff','closed-D1-state','closed-H4-candle','native-price'].includes(m)))return null;
 const row={id:analysis.id,priceBias:analysis.priceBias,monetary:analysis.monetary,summary:{claimIds:analysis.claimCodes.summary},counter:{claimIds:analysis.claimCodes.counter},invalidationCode:analysis.invalidationCode};
 if(checkPairAnalysis({...before,pairs:[old]},{pairs:[row]}).length||thesisKey(before,old)!==thesisKey(now,pair))return null;
 // H4 comments belong to their original candle. Remove them from the current HTF
 // presentation; keep the exact archived analyst/verifier/run untouched.
 const summary=analysis.claimCodes.summary.filter(c=>!c.startsWith('h4-')),counter=analysis.claimCodes.counter.filter(c=>!c.startsWith('h4-'));
 const options=pairClaimOptions(before,old);
 if(!summary.length||!summary.some(code=>options.some(c=>c.code===code&&c.group==='price')))return null;
 return {...analysis,summary:renderTypedClaim({claimIds:summary},options),counter:counter.length?renderTypedClaim({claimIds:counter},options):{en:'',ru:'',evidenceIds:[]},claimCodes:{summary,counter}};
}
