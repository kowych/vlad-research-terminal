import {createHash} from 'node:crypto';
import type {Fact,PairInput,PairPacket} from './pair-research';
import {pairDataCoverage} from './pair-data-standard';
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
// Decision identity is distinct from archival provenance and the last successful source check.
const metadata=new Set(['validUntil','knownAt','checkedAt','acquiredAt','availableAt','sourceIds','evidenceIds','barIds','snapshotIds','inputIds','inputId','id','assessedAt','policyEvidence','policyPeriod']);
function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>!metadata.has(k)).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));
 return value;
}
// The twenty-session thesis uses the acquired quote's relation to closed D1 MA20.
// Exact ticks and the forming H4 interval remain archived, but cannot alone require
// another model review. Closed H4/D1 evidence and operational eligibility still do.
function decisionFact(packet:PairPacket,pair:PairInput,fact:Fact){
 if(fact.kind!=='price')return canonical(fact.data);
 const price=fact.data as Record<string,unknown>;
 const technical=packet.facts.find(f=>f.id==='structure:'+pair.id&&pair.evidenceIds.includes(f.id))?.data as {ma20?:number}|undefined;
 const value=price.price,ma=technical?.ma20;
 const relation=typeof value==='number'&&Number.isFinite(value)&&typeof ma==='number'&&Number.isFinite(ma)&&ma>0?(value>ma?'above':value<ma?'below':'at'):'unknown';
 return canonical({...price,price:undefined,nativeH4BarStart:undefined,nativeH4BarEnd:undefined,currentPriceRelativeToClosedD1Ma20:relation});
}
export function pairDecisionFingerprint(packet:PairPacket,pair:PairInput){
 const facts=packet.facts.filter(f=>pair.evidenceIds.includes(f.id)).map(f=>({key:f.kind==='publisher-excerpt'?JSON.stringify([f.kind,(f.data as {currency?:string;url?:string;publishedAt?:string}).currency,(f.data as {url?:string}).url,(f.data as {publishedAt?:string}).publishedAt]):f.id,kind:f.kind,data:decisionFact(packet,pair,f)})).sort((a,b)=>a.key.localeCompare(b.key));
 return hash({monetaryMethod:packet.monetaryMethod,contract:packet.contractHash,version:packet.version,claims:packet.claimContract,standard:packet.dataStandard,horizon:packet.horizon,method:packet.methodologyHash,pair:{id:pair.id,symbol:pair.symbol,marketCurrent:pair.marketCurrent,monetary:pair.monetary,allowedPriceBias:pair.allowedPriceBias,entry:pair.entry,missing:pair.missing,coverage:pairDataCoverage(pair,packet.facts,packet.cutoff)},facts});
}
export function batchDecisionFingerprint(packet:PairPacket){return hash(packet.pairs.map(p=>[p.id,pairDecisionFingerprint(packet,p)]).sort(([a],[b])=>a.localeCompare(b)));}
export function subsetPairPacket(packet:PairPacket,ids:string[]):PairPacket{
 const pairs=packet.pairs.filter(p=>ids.includes(p.id)),used=new Set(pairs.flatMap(p=>p.evidenceIds));
 return {...packet,pairs,facts:packet.facts.filter(f=>used.has(f.id)),previous:packet.previous.filter(p=>ids.includes(p.id))};
}
