export type ReleaseWatch={revisionId:string;currency:string;title:string;scheduledAt:string;knownAt:string;period:string|null};
export type OfficialReleaseCheck={id:string;observationId:string;checkedAt:string;validUntil:string;snapshotIds:string[];proof:{method:string;identity:string;latestPeriod:string;latestPeriodEnd:string;latestValue:string;publicationPrecision:string;publicationDate?:string;publishedAt?:string;sourceUrl:string;nextReleaseDate?:string|null;acquisitionStartedAt?:string;publisherRelease?:string;publisherTimezone?:string;editionDate?:string}};
export function officialReleaseMatches(input:{cutoff:string;observationId?:string|null;externalId?:string;period:string|null;periodEnd?:string|null;value?:string|null;officialRelease?:OfficialReleaseCheck|null}){
 const check=input.officialRelease,at=Date.parse(input.cutoff);if(!check)return false;
 const verified=Date.parse(check.checkedAt),until=Date.parse(check.validUntil),p=check.proof;
 if(!Number.isFinite(at)||!Number.isFinite(verified)||!Number.isFinite(until)||verified>at||until<=at||at-verified>86400000)return false;
 if(!Array.isArray(check.snapshotIds)||!check.snapshotIds.length||check.snapshotIds.some(id=>typeof id!=='string'||!id)||!p||!['ons-latest-edition-v1','statcan-latest-cube-v1','statsnz-latest-release-v1','sbj-estat-monthly-file-v1','abs-current-workbook-v1'].includes(p.method))return false;
 if(p.acquisitionStartedAt&&(!Number.isFinite(Date.parse(p.acquisitionStartedAt))||Date.parse(p.acquisitionStartedAt)>verified))return false;
 if(p.publishedAt&&(!Number.isFinite(Date.parse(p.publishedAt))||Date.parse(p.publishedAt)>at))return false;
 if(p.editionDate&&p.editionDate>input.cutoff.slice(0,10))return false;
 if(p.publicationDate&&p.publicationDate>input.cutoff.slice(0,10))return false;
 // Exact text values come from the same numeric DB field; the host canonicalizes proof values on write.
 return check.observationId===input.observationId&&p.identity===input.externalId&&p.latestPeriod===input.period&&p.latestPeriodEnd===input.periodEnd&&p.latestValue===input.value;
}
export function releaseState(input:{cutoff:string;checkedAt:string|null;period:string|null;errorCode:string|null;events:ReleaseWatch[];observationId?:string|null;externalId?:string;periodEnd?:string|null;value?:string|null;officialRelease?:OfficialReleaseCheck|null}) {
  const at=Date.parse(input.cutoff),checked=Date.parse(input.checkedAt??'');
  const events=input.events.filter(e=>Date.parse(e.knownAt)<=at).sort((a,b)=>Date.parse(b.scheduledAt)-Date.parse(a.scheduledAt)||a.revisionId.localeCompare(b.revisionId));
  const due=events.find(e=>Date.parse(e.scheduledAt)<=at);
  const next=events.filter(e=>Date.parse(e.scheduledAt)>at).sort((a,b)=>Date.parse(a.scheduledAt)-Date.parse(b.scheduledAt))[0]??null;
  if(input.errorCode)return {status:input.errorCode==='official-release-due'?'release-due' as const:'source-failed' as const,due:due??null,next};
  if(!input.period)return {status:'missing-observation' as const,due:due??null,next};
  if(!Number.isFinite(checked)||checked>at)return {status:'unchecked' as const,due:due??null,next};
  if(due&&checked<Date.parse(due.scheduledAt))return {status:'release-due' as const,due,next};
  if(due?.period&&(input.periodEnd??input.period)<due.period)return {status:'acquisition-delayed' as const,due,next};
  if(due&&input.officialRelease){
    const p=input.officialRelease.proof,started=Date.parse(p.acquisitionStartedAt??'');
    if(!Number.isFinite(started)||started<Date.parse(due.scheduledAt))return {status:'release-due' as const,due,next};
    if(p.publishedAt&&Date.parse(p.publishedAt)<Date.parse(due.scheduledAt))return {status:'acquisition-delayed' as const,due,next};
    if(p.editionDate||p.publicationDate){
      const parts=new Intl.DateTimeFormat('en-CA',{timeZone:p.publisherTimezone??'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(due.scheduledAt));
      const day=['year','month','day'].map(type=>parts.find(part=>part.type===type)?.value).join('-');
      if((p.editionDate??p.publicationDate!)<day)return {status:'acquisition-delayed' as const,due,next};
    }
  }
  if(officialReleaseMatches(input))return {status:'verified' as const,due:due??null,next};
  // This watch is secondary schedule evidence, not authoritative latest-release certification.
  return {status:'official-release-unverified' as const,due:due??null,next};
}
