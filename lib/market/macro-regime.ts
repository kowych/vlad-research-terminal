// Bounded US descriptive rules. Observation IDs/vintages are facts; labels are interpretations.
export const MACRO_RULES='us-macro-context-v1';
export type MacroObservation={id:string;seriesId:string;indicator:string;externalId:string;source:string;sourceType:string;unit:string;frequency:string;periodStart:string;periodEnd:string|null;vintage:string;availableAt:string;publishedAt:string|null;value:number};
export type MacroDimension={key:string;label:string;state:string;status:'available'|'missing'|'stale'|'insufficient';latest:number|null;change:number|null;period:string|null;evidenceIds:string[];reason:string};
export type MacroAssessment={country:'US';rules:string;asOf:string;horizon:'three-month-descriptive';label:string;status:'available'|'partial'|'missing';dimensions:MacroDimension[];inputs:MacroObservation[];limitations:string[]};
export type MacroVersion={id:string;country:string;asOf:string;publishedAt:string;payload:MacroAssessment};
const day=86400000;
const month=(value:string,n:number)=>{const d=new Date(value.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);};
export function assessUsMacro(rows:MacroObservation[],asOf:string):MacroAssessment{
 const now=Date.parse(asOf);if(!Number.isFinite(now))throw Error('Invalid macro asOf');
 const known=rows.filter(r=>r.source==='fred'&&r.sourceType==='official'&&Number.isFinite(r.value)&&Date.parse(r.availableAt)<=now&&r.vintage<=asOf.slice(0,10)&&Date.parse(r.periodStart)<=now&&(!r.publishedAt||Date.parse(r.publishedAt)<=now));
 const used=new Map<string,MacroObservation>();
 function select(indicator:string,externalId:string,unit:string,frequency:string){
  const periods=new Map<string,MacroObservation>();
  for(const r of known.filter(r=>r.indicator===indicator&&r.externalId===externalId&&r.unit===unit&&r.frequency===frequency)){
   const old=periods.get(r.periodStart);if(!old||r.vintage>old.vintage||(r.vintage===old.vintage&&r.availableAt>old.availableAt))periods.set(r.periodStart,r);
  }return [...periods.values()].sort((a,b)=>b.periodStart.localeCompare(a.periodStart));
 }
 const specs=[{key:'inflation',label:'Core inflation · YoY',indicator:'core-cpi',externalId:'CPILFESL',unit:'index',frequency:'monthly',maxAge:130},
  {key:'labour',label:'Unemployment',indicator:'unemployment-rate',externalId:'UNRATE',unit:'percent',frequency:'monthly',maxAge:130},
  {key:'short-rate',label:'Effective federal funds rate',indicator:'policy-rate',externalId:'DFF',unit:'percent',frequency:'daily',maxAge:35}];
 const dimensions=specs.map(spec=>{
  const values=select(spec.indicator,spec.externalId,spec.unit,spec.frequency),last=values[0];
  const refs:MacroObservation[]=last?[last]:[];
  const out:MacroDimension={key:spec.key,label:spec.label,state:'Unknown',status:'missing',latest:null,change:null,period:last?.periodStart??null,evidenceIds:[],reason:'No comparable official FRED observations available as of this snapshot.'};
  if(last){
   const age=(now-Date.parse(last.periodEnd??last.periodStart))/day;
   if(age>spec.maxAge){out.status='stale';out.reason=`Latest reference period exceeds ${spec.maxAge} days.`;}
   else{
    let current=last.value,previous:MacroObservation|undefined,oldValue:number|undefined;
    if(spec.key==='short-rate'){const target=Date.parse(last.periodStart)-90*day;previous=values.find(r=>Date.parse(r.periodStart)<=target&&target-Date.parse(r.periodStart)<=7*day);oldValue=previous?.value;}
    else{previous=values.find(r=>r.periodStart.slice(0,7)===month(last.periodStart,-3));oldValue=previous?.value;}
    if(previous)refs.push(previous);
    if(spec.key==='inflation'){
     const yearAgo=values.find(r=>r.periodStart.slice(0,7)===month(last.periodStart,-12)),oldYear=previous&&values.find(r=>r.periodStart.slice(0,7)===month(previous.periodStart,-12));
     if(yearAgo)refs.push(yearAgo);if(oldYear)refs.push(oldYear);
     current=yearAgo&&yearAgo.value>0&&last.value>0?(last.value/yearAgo.value-1)*100:NaN;
     oldValue=previous&&oldYear&&oldYear.value>0&&previous.value>0?(previous.value/oldYear.value-1)*100:undefined;
    }
    out.latest=Number.isFinite(current)?Number(current.toFixed(6)):null;
    if(!previous||oldValue===undefined||!Number.isFinite(oldValue)||!Number.isFinite(current)){out.status='insufficient';out.reason='Matching three-month comparison / YoY base observations are missing.';}
    else{
     out.change=Number((current-oldValue).toFixed(6));out.status='available';
     const rising=out.change>=0.2,falling=out.change<=-0.2;
     out.state=spec.key==='inflation'?(rising?'Rising':falling?'Easing':'Broadly stable'):spec.key==='labour'?(rising?'Weakening':falling?'Improving':'Broadly stable'):(rising?'Rising':falling?'Falling':'Broadly stable');
     out.reason=spec.key==='short-rate'?'Effective overnight rate versus approximately 90 days earlier; not the FOMC target range.':'Change over three reference months; ±0.2 percentage-point descriptive band.';
    }
   }
  }
  for(const r of refs)used.set(r.id,r);out.evidenceIds=refs.map(r=>r.id);return out;
 });
 const count=dimensions.filter(d=>d.status==='available').length;
 return {country:'US',rules:MACRO_RULES,asOf,horizon:'three-month-descriptive',label:count===3?dimensions.map(d=>`${d.key==='short-rate'?'Short rate':d.key==='labour'?'Labour':'Inflation'} ${d.state.toLowerCase()}`).join(' · '):count?'Partial US macro context':'US macro context unavailable',status:count===3?'available':count?'partial':'missing',dimensions,inputs:[...used.values()].sort((a,b)=>a.id.localeCompare(b.id)),limitations:['descriptive-unvalidated-rules','effective-rate-not-policy-target','growth-and-financial-conditions-not-assessed','no-causal-fx-direction','local-archive-starts-at-ingestion']};
}
