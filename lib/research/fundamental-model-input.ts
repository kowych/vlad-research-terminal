import {hash,type Packet} from './currency-ranking';
const aliases={observationId:'id',value:'value',unit:'unit',period:'period',availableAt:'availableAt'} as const;
const releaseAliases={identity:'payload.externalId',latestPeriod:'period',latestPeriodEnd:'payload.periodEnd',latestValue:'value'} as const;
type NestedShared={path:'definition'|'sourceMetadata'|'officialRelease.proof';indexes:number[];fields:Record<string,unknown>};
type Encoding={version:'observation-root-aliases-v1'|'observation-root-aliases-v2';sharedNestedPayloadFields?:NestedShared[];sourcePacketHash:string;observationPayloadAliases:typeof aliases;releaseProofAliases:typeof releaseAliases;observationIndexes:number[];releaseProofIndexes:number[];sharedSourcePayloadFields:Record<string,Record<string,unknown>>;description:string};
export type ModelPacketView={packet:Packet;packetEncoding?:Encoding};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const nestedPaths=['definition','sourceMetadata','officialRelease.proof'] as const;
function nestedPayload(payload:unknown,path:NestedShared['path']):Record<string,unknown>|null {
 if(!object(payload))return null;
 const value=path==='officialRelease.proof'?object(payload.officialRelease)&&payload.officialRelease.proof:payload[path];
 return object(value)?value:null;
}
function shareNested(packet:Packet):NestedShared[] {
 const shared:NestedShared[]=[];
 for(const path of nestedPaths){
  const groups=new Map<string,number[]>();
  packet.evidence.forEach((e,index)=>{
   if(e.kind!=='observation'||!object(e.payload)||typeof e.payload.sourceSlug!=='string'||!nestedPayload(e.payload,path))return;
   const group=groups.get(e.payload.sourceSlug)??[];group.push(index);groups.set(e.payload.sourceSlug,group);
  });
  function factor(indexes:number[]){
   if(indexes.length<2)return;
   const values=indexes.map(index=>nestedPayload(packet.evidence[index].payload,path)!);
   const fields:Record<string,unknown>=Object.create(null);
   for(const key of Object.keys(values[0]))if(values.every(value=>Object.hasOwn(value,key)&&hash(value[key])===hash(values[0][key])))fields[key]=structuredClone(values[0][key]);
   if(!Object.keys(fields).length)return;
   // Do not expand small shared fields merely to describe their encoding.
   const cost=Buffer.byteLength(JSON.stringify({path,indexes,fields}));
   const saved=values.length*(Buffer.byteLength(JSON.stringify(fields))-2);
   if(cost>=saved)return;
   shared.push({path,indexes,fields});for(const value of values)for(const key of Object.keys(fields))delete value[key];
  }
  for(const indexes of groups.values()){
   const editions=new Map<string,number[]>();
   // The key is used only to find equal fields. Original URLs remain in the shared values.
   for(const index of indexes){
    const p=packet.evidence[index].payload as Record<string,unknown>,proof=nestedPayload(p,'officialRelease.proof'),metadata=nestedPayload(p,'sourceMetadata');
    const key=typeof proof?.sourceUrl==='string'?proof.sourceUrl:typeof metadata?.fileUrl==='string'?metadata.fileUrl:'';
    if(key){const group=editions.get(key)??[];group.push(index);editions.set(key,group);}
   }
   factor(indexes);
   for(const group of editions.values())if(group.length<indexes.length)factor(group);
  }
 }
 return shared;
}
export function modelPacketView(source:Packet):ModelPacketView {
 const packet=structuredClone(source),observationIndexes:number[]=[],releaseProofIndexes:number[]=[];
 for(let index=0;index<packet.evidence.length;index++){
  const e=packet.evidence[index],p=e.payload;if(e.kind!=='observation'||!object(p))continue;
  if(Object.entries(aliases).every(([field,root])=>Object.hasOwn(p,field)&&p[field]===e[root as keyof typeof e])){
   for(const field of Object.keys(aliases))delete p[field];
   observationIndexes.push(index);
  }
  const release=p.officialRelease,proof=object(release)&&release.proof;
  if(object(proof)&&proof.identity===p.externalId&&proof.latestPeriod===e.period&&proof.latestPeriodEnd===p.periodEnd&&proof.latestValue===e.value){
   for(const field of ['identity','latestPeriod','latestPeriodEnd','latestValue'])delete proof[field];
   releaseProofIndexes.push(index);
  }
 }
 const sharedNestedPayloadFields=shareNested(packet);
 const groups=new Map<string,Record<string,unknown>[]>(),sharedSourcePayloadFields:Record<string,Record<string,unknown>>=Object.create(null);
 for(const e of packet.evidence)if(e.kind==='observation'&&object(e.payload)&&typeof e.payload.sourceSlug==='string'){
  const group=groups.get(e.payload.sourceSlug)??[];group.push(e.payload);groups.set(e.payload.sourceSlug,group);
 }
 for(const [source,group] of groups){
  if(group.length<2)continue;
  const shared:Record<string,unknown>={};
  for(const key of Object.keys(group[0]))if(key!=='sourceSlug'&&group.every(p=>Object.hasOwn(p,key)&&hash(p[key])===hash(group[0][key])))shared[key]=structuredClone(group[0][key]);
  if(!Object.keys(shared).length)continue;sharedSourcePayloadFields[source]=shared;
  for(const p of group)for(const key of Object.keys(shared))delete p[key];
 }
 if(!observationIndexes.length&&!releaseProofIndexes.length&&!Object.keys(sharedSourcePayloadFields).length&&!sharedNestedPayloadFields.length)return {packet};
 const view:ModelPacketView={packet,packetEncoding:{version:'observation-root-aliases-v2',sharedNestedPayloadFields,sourcePacketHash:hash(source),observationPayloadAliases:aliases,releaseProofAliases:releaseAliases,observationIndexes,releaseProofIndexes,sharedSourcePayloadFields,description:'For observations, merge sharedSourcePayloadFields[sourceSlug] into payload; apply sharedNestedPayloadFields in reverse order at each listed path/index; restore root/proof aliases. Every original field, number, ID and news payload is retained.'}};
 // Do not send a projection that cannot reconstruct every original fact and metadata field.
 restoreModelPacket(view);return view;
}
export function restoreModelPacket(view:ModelPacketView):Packet {
 const packet=structuredClone(view.packet),encoding=view.packetEncoding;if(!encoding)return packet;
 if(!['observation-root-aliases-v1','observation-root-aliases-v2'].includes(encoding.version)||hash(encoding.observationPayloadAliases)!==hash(aliases)||hash(encoding.releaseProofAliases)!==hash(releaseAliases))throw Error('Unknown evidence encoding.');
 for(const list of [encoding.observationIndexes,encoding.releaseProofIndexes])if(new Set(list).size!==list.length||list.some(i=>!Number.isInteger(i)||i<0||i>=packet.evidence.length||packet.evidence[i].kind!=='observation'))throw Error('Invalid evidence encoding indexes.');
 if(!object(encoding.sharedSourcePayloadFields))throw Error('Invalid shared source encoding.');
 for(const [source,defaults] of Object.entries(encoding.sharedSourcePayloadFields)){
  if(!object(defaults))throw Error('Invalid shared source fields.');
  const group=packet.evidence.filter(e=>e.kind==='observation'&&object(e.payload)&&e.payload.sourceSlug===source);
  if(group.length<2)throw Error('Unbound shared source fields.');
  for(const e of group){const p=e.payload as Record<string,unknown>;for(const [key,value] of Object.entries(defaults)){if(Object.hasOwn(p,key))throw Error('Shared field collision.');p[key]=structuredClone(value);}}
 }
 const nested=encoding.sharedNestedPayloadFields??[];
 if(!Array.isArray(nested)||encoding.version==='observation-root-aliases-v1'&&nested.length)throw Error('Invalid nested evidence encoding.');
 for(const entry of [...nested].reverse()){
  if(!object(entry)||!nestedPaths.includes(entry.path)||!Array.isArray(entry.indexes)||entry.indexes.length<2||new Set(entry.indexes).size!==entry.indexes.length||!object(entry.fields))throw Error('Invalid nested shared fields.');
  for(const index of entry.indexes){
   if(!Number.isInteger(index)||index<0||index>=packet.evidence.length||packet.evidence[index].kind!=='observation')throw Error('Invalid nested evidence index.');
   const target=nestedPayload(packet.evidence[index].payload,entry.path);if(!target)throw Error('Missing nested evidence object.');
   for(const [key,value] of Object.entries(entry.fields)){
    if(Object.hasOwn(target,key))throw Error('Nested shared field collision.');
    Object.defineProperty(target,key,{value:structuredClone(value),enumerable:true,writable:true,configurable:true});
   }
  }
 }
 for(const index of encoding.observationIndexes){
  const e=packet.evidence[index];if(!object(e.payload))throw Error('Invalid observation encoding.');
  for(const [field,root] of Object.entries(aliases))e.payload[field]=e[root as keyof typeof e];
 }
 for(const index of encoding.releaseProofIndexes){
  const e=packet.evidence[index],p=e.payload;if(!object(p)||!object(p.officialRelease)||!object(p.officialRelease.proof))throw Error('Invalid release encoding.');
  Object.assign(p.officialRelease.proof,{identity:p.externalId,latestPeriod:e.period,latestPeriodEnd:p.periodEnd,latestValue:e.value});
 }
 if(hash(packet)!==encoding.sourcePacketHash)throw Error('Evidence encoding lost or changed source data.');
 return packet;
}
