import publishers from '@/data/currency-policy-publishers.json';
export const POLICY_PUBLISHERS:Record<string,{sources:string[];hosts:string[]}>=publishers;
export const POLICY_HEADLINE_PATTERN="FOMC statement|monetary policy (?:decision|statement|assessment|summary)|statement on monetary policy|minutes of the monetary policy meeting|summary of opinions at the monetary policy meeting|policy rate|Bank Rate (?:maintain|increas|reduc)|Official Cash Rate|overnight rate";
export type PolicyItem={id:string;sourceSlug:string;headline:string;summary:string|null;url:string;publishedAt:string;knownAt:string;checkedAt:string;dateQuality:string};
export function selectPolicyContext(currency:string,items:PolicyItem[],cutoff:string,requireFresh=true){
 const publisher=POLICY_PUBLISHERS[currency],at=Date.parse(cutoff);
 if(!publisher||!Number.isFinite(at))return [];
 const policy=new RegExp(POLICY_HEADLINE_PATTERN,'i');
 return items.filter(i=>{
  let host='';try{const u=new URL(i.url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return false;host=u.hostname;}catch{return false;}
  return publisher.sources.includes(i.sourceSlug)&&publisher.hosts.some(h=>host===h||host.endsWith('.'+h))&&i.dateQuality==='publisher'&&policy.test(i.headline)&&[i.publishedAt,i.knownAt,i.checkedAt].every(t=>Number.isFinite(Date.parse(t))&&Date.parse(t)<=at)&&at-Date.parse(i.publishedAt)<=180*86400000&&(!requireFresh||at-Date.parse(i.checkedAt)<=72*3600000);
 }).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||Date.parse(b.knownAt)-Date.parse(a.knownAt)||a.id.localeCompare(b.id)).slice(0,2);
}
