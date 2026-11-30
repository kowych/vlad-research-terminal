import type {DailyAiSnapshot,DailyAiPrior} from './daily-ai';
const withoutProof=(zone:unknown)=>{const {provenance,formation,...semantic}=zone as Record<string,unknown>;void provenance;void formation;return semantic;};
const obj=(v:unknown)=>v&&typeof v==='object'?v as Record<string,unknown>:{};
const FORWARD_NOTES=new Set(['OIS contains premia. A 0.5–0.75 year overnight-rate window is not a 5-day FX forecast.','Same-window change comparison unavailable; no substitution of rolling change.']);
const POLICY_NOTE='Dated observations; different dates are not compared and latest policy verification may be missing.';
const CURRENCY_NOTE='Reference and macro policy observations can repeat the same underlying source; not independent corroboration.';
// Exact, reversible repeated metadata/formula projection for Daily only. The
// saved host snapshot and immutable facts remain complete.
export function dailyModelSnapshot(snapshot:DailyAiSnapshot){
 const copy=structuredClone(snapshot),notes=new Set<string>();
 for(const currency of Object.values(copy.currencies)){const p=obj(currency.policy);if(p.note===CURRENCY_NOTE){notes.add(CURRENCY_NOTE);delete p.note;}}
 for(const host of Object.values(copy.instruments)){if(host.priceContext){const {evidence,...context}=host.priceContext;void evidence;const trim=(zone:unknown)=>{const z=obj(zone);const {provenance,...semantic}=z;void provenance;return semantic;};host.priceContext={...context,supportBelow:{...context.supportBelow,zone:context.supportBelow.zone?trim(context.supportBelow.zone):null,overlapping:context.supportBelow.overlapping?trim(context.supportBelow.overlapping):null}} as typeof host.priceContext;}const rates=obj(host.relativeRates),policy=obj(rates.policy);if(policy.limitation===POLICY_NOTE){notes.add(POLICY_NOTE);delete policy.limitation;}const f=obj(rates.forwards);
  if(Array.isArray(f.limitations))f.limitations=f.limitations.filter(note=>{if(FORWARD_NOTES.has(note)){notes.add(note);return false;}return true;});
  for(const [key,currency,factId] of [['window',host.baseCurrency,f.baseFactId],['quoteWindow',host.quoteCurrency,f.quoteFactId]]){const window=obj(f[key as string]),ccy=typeof currency==='string'?copy.currencies[currency]:undefined,canonical=obj(obj(ccy?.expectations.find(e=>e.factId===factId)).window).calculation;if(window.calculation&&canonical&&JSON.stringify(window.calculation)===JSON.stringify(canonical)){window.calculationFactId=factId;delete window.calculation;}}
 }
 copy.limitations=[...new Set([...copy.limitations,...notes])];const sourceDefaults={acquisition:'saved-reader',rights:'existing-source-metadata'};
 for(const source of Object.values(copy.sources))for(const [key,value] of Object.entries(sourceDefaults))if(obj(source)[key]===value)delete obj(source)[key];
 return {...copy,sourceDefaults};
}
export function dailyModelPrior(prior:DailyAiPrior|null){if(!prior)return null;const {basis,...copy}=prior;void basis;
 return {...copy,instruments:copy.instruments.map(e=>{const {zoneIds,...semantic}=e;void zoneIds;return semantic;}),facts:copy.facts.map(f=>{if(f.type==='daily-price-context'){const d=obj(f.data),{evidence,fvgZones,...context}=d;void evidence;return {...f,data:{...context,supportBelow:{...obj(context.supportBelow),zone:obj(obj(context.supportBelow).zone).id?withoutProof(obj(context.supportBelow).zone):null,overlapping:obj(obj(context.supportBelow).overlapping).id?withoutProof(obj(context.supportBelow).overlapping):null},fvgZones:Array.isArray(fvgZones)?fvgZones.map(withoutProof):[]}};}if(f.type!=='daily-zone-context')return f;const selected=prior.instruments.find(e=>e.instrumentId===f.data.pair)?.zoneIds??[],zones=Array.isArray(f.data.zones)?f.data.zones.filter(z=>selected.includes(String(obj(z).id))):[];return {id:f.id,type:f.type,publisher:f.publisher,url:f.url,sourcePublishedAt:f.sourcePublishedAt,availableAt:f.availableAt,observedAt:f.observedAt,referencePeriod:f.referencePeriod,status:f.status,data:{version:f.data.version,pair:f.data.pair,structures:f.data.structures,zones:zones.map(z=>{const v=obj(z);return {id:v.id,kind:v.kind,timeframe:v.timeframe,low:v.low,high:v.high,role:v.role,state:v.state};})}};})};
}
