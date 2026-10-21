export type ObservationLineage={
 retainedVersions:number;distinctValues:number;
 firstObservation:{id:string;knownAt:string;publishedAt:string|null;publicationPrecision:string|null};
 firstSameValueAvailableAt:string;
};
export function sourceTiming(input:{availableAt:string|null;publishedAt:string|null;sourceMetadata:Record<string,unknown>|null;lineage:ObservationLineage|null}){
 const precision=typeof input.sourceMetadata?.publicationPrecision==='string'?input.sourceMetadata.publicationPrecision:null;
 const delay=(published:string|null,known:string|null,p:string|null)=>{
  if(!published||!known||!['second','minute'].includes(p??''))return null;
  const delta=Date.parse(known)-Date.parse(published);
  return Number.isFinite(delta)&&delta>=0?delta/1000:null;
 };
 const first=input.lineage?.firstObservation;
 return {publicationPrecision:precision,
  selectedVersionDelaySeconds:delay(input.publishedAt,input.availableAt,precision),
  firstObservationDelaySeconds:first?delay(first.publishedAt,first.knownAt,first.publicationPrecision):null};
}
