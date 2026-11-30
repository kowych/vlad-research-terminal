// Daily-only exact repetition removal. Native snapshots/prior are never edited.
type Fields=Record<string,unknown>;
const fields=(v:unknown):Fields=>v&&typeof v==='object'&&!Array.isArray(v)?v as Fields:{};
const own=(v:Fields,k:string)=>Object.hasOwn(v,k);
const metadata=['publisher','url','status','acquisition','rights'] as const;
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export const DAILY_WIRE_NOTE='Local JSON references: omissions.calendar.coverageRef points only to snapshot.events.coverage. Each previous.factDefaults[type] supplies absent metadata fields of previous.facts of that exact type; explicit fields, including null, override defaults. A previous fact referencePeriodRef names the exact object in previous.referencePeriods. Keep current and previous separate; these references remove exact repetitions only. snapshot.sourceDefaults apply to absent source metadata.';
export function dailyWireInput<T extends {snapshot:unknown;previous:unknown}>(input:T):T{
 const copy=structuredClone(input),snapshot=fields(copy.snapshot),events=fields(snapshot.events),omissions=fields(snapshot.omissions);
 if(own(omissions,'calendar')&&own(events,'coverage')&&equal(omissions.calendar,events.coverage))omissions.calendar={coverageRef:'snapshot.events.coverage'};
 if(copy.previous){
  const previous=fields(copy.previous),facts=Array.isArray(previous.facts)?previous.facts.map(fields):[];
  if(own(previous,'factDefaults')||own(previous,'referencePeriods')||facts.some(f=>own(f,'referencePeriodRef')))throw Error('daily-wire-reserved-reference-field');
  const defaults:Fields=Object.create(null),periods:Fields={};
  for(const type of new Set(facts.map(f=>f.type).filter((t):t is string=>typeof t==='string'))){
   const group=facts.filter(f=>f.type===type),values:Fields={};
   for(const key of metadata){
    // If ANY fact lacks the field, no default: absent must not inherit a value.
    if(group.length<2||!group.every(f=>own(f,key)&&(f[key]===null||typeof f[key]==='string')))continue;
    const repeated=group.map(f=>f[key]).map(value=>({value,count:group.filter(f=>equal(f[key],value)).length})).sort((a,b)=>b.count-a.count)[0];
    if(repeated.count<2)continue;
    values[key]=repeated.value;for(const f of group)if(equal(f[key],repeated.value))delete f[key];
   }
   if(Object.keys(values).length)defaults[type]=values;
  }
  const groups=new Map<string,Fields[]>();
  for(const fact of facts)if(own(fact,'referencePeriod')&&fact.referencePeriod!==null&&typeof fact.referencePeriod==='object'&&!Array.isArray(fact.referencePeriod)){
   const key=JSON.stringify(fact.referencePeriod),group=groups.get(key)??[];group.push(fact);groups.set(key,group);
  }
  for(const group of groups.values())if(group.length>1){const name='reference-period-'+(Object.keys(periods).length+1);periods[name]=group[0].referencePeriod;for(const f of group){delete f.referencePeriod;f.referencePeriodRef=name;}}
  if(Object.keys(defaults).length)previous.factDefaults=defaults;if(Object.keys(periods).length)previous.referencePeriods=periods;
 }
 assertDailyWireReferences(copy);return copy;
}
// Narrow validator, not an arbitrary-path resolver. Also run at the payment boundary.
export function assertDailyWireReferences(input:unknown){
 const root=fields(input),snapshot=fields(root.snapshot),calendar=fields(fields(snapshot.omissions).calendar);
 if(own(calendar,'coverageRef')&&(calendar.coverageRef!=='snapshot.events.coverage'||Object.keys(calendar).length!==1||!own(fields(snapshot.events),'coverage')))throw Error('daily-wire-unresolved-calendar-reference');
 const previous=fields(root.previous),defaults=fields(previous.factDefaults),periods=fields(previous.referencePeriods),facts=Array.isArray(previous.facts)?previous.facts.map(fields):[];
 for(const key of ['factDefaults','referencePeriods'])if(own(previous,key)&&(!previous[key]||typeof previous[key]!=='object'||Array.isArray(previous[key])))throw Error('daily-wire-invalid-reference-map');
 for(const [type,value]of Object.entries(defaults))if(!facts.some(f=>f.type===type)||!value||typeof value!=='object'||Array.isArray(value)||Object.entries(fields(value)).some(([k,v])=>!metadata.includes(k as typeof metadata[number])||v!==null&&typeof v!=='string'))throw Error('daily-wire-invalid-fact-defaults');
 for(const fact of facts)if(own(fact,'referencePeriodRef')&&(own(fact,'referencePeriod')||typeof fact.referencePeriodRef!=='string'||!own(periods,fact.referencePeriodRef)||!periods[fact.referencePeriodRef]||typeof periods[fact.referencePeriodRef]!=='object'||Array.isArray(periods[fact.referencePeriodRef])))throw Error('daily-wire-unresolved-period-reference');
}
