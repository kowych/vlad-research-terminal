// Statistical reference age and collector health are separate facts.
export type MacroFrequency='daily'|'weekly'|'monthly'|'quarterly'|'annual'|'event';
export type MacroHealth={status:'CURRENT'|'DELAYED'|'ANNUAL BASELINE'|'UNCHECKED'|'CHECK FAILED';checkedAt:string|null;nextCheckAt:string|null;sourceUpdatedAt:string|null;reason:string;collectionStatus:string;collectionReason:string};
export type MacroFreshnessInput={frequency:MacroFrequency;maximumReferenceAgeDays?:number;referenceBasis?:'period'|'effective-date';periodStart:string;periodEnd?:string|null;checkedAt?:string|null;nextCheckAt?:string|null;sourceUpdatedAt?:string|null;collectionStatus?:string|null;errorCode?:string|null};
function endDate(input:MacroFreshnessInput){
 if(input.periodEnd)return Date.parse(input.periodEnd+'T00:00:00Z');
 const [y,m,d]=input.periodStart.split('-').map(Number);
 if(input.frequency==='monthly')return Date.UTC(y,m,0);
 if(input.frequency==='quarterly')return Date.UTC(y,Math.floor((m-1)/3)*3+3,0);
 if(input.frequency==='annual')return Date.UTC(y,11,31);
 return Date.UTC(y,m-1,d);
}
export function macroHealth(input:MacroFreshnessInput,now=new Date()):MacroHealth{
 const collectionReason=input.collectionStatus==='failed'?(input.errorCode==='missing-fred-key'?'FRED key missing.':'Source check failed; saved data retained.'):!input.checkedAt?'Not checked.':'Saved source check.';
 const base={collectionStatus:input.collectionStatus??'pending',collectionReason,checkedAt:input.checkedAt??null,nextCheckAt:input.nextCheckAt??null,sourceUpdatedAt:input.sourceUpdatedAt??null};
 const age=Math.max(0,(now.getTime()-endDate(input))/86400000);
 const limit=input.maximumReferenceAgeDays??{daily:7,weekly:21,monthly:50,quarterly:160,annual:750,event:35}[input.frequency];
 // A successful check does not advance the period or mask a missing release.
 if(!Number.isFinite(age)||Date.parse(input.periodStart)>now.getTime()||(input.referenceBasis!=='effective-date'&&age>limit))return {...base,status:'DELAYED',reason:'Expected newer data; cadence estimate.'};
 if(input.collectionStatus==='failed')return {...base,status:'CHECK FAILED',reason:input.errorCode==='missing-fred-key'?'FRED key missing.':'Source check failed; saved data retained.'};
 if(input.frequency==='annual')return {...base,status:'ANNUAL BASELINE',reason:'Annual reference.'};
 if(!input.checkedAt||!Number.isFinite(Date.parse(input.checkedAt)))return {...base,status:'UNCHECKED',reason:'Latest release not checked.'};
 const overdue=input.nextCheckAt&&Date.parse(input.nextCheckAt)<now.getTime()-86400000;
 if(overdue||now.getTime()-Date.parse(input.checkedAt)>3*86400000||Date.parse(input.checkedAt)>now.getTime())return {...base,status:'UNCHECKED',reason:'Source check overdue.'};
 return {...base,status:'CURRENT',reason:input.maximumReferenceAgeDays===14?'Daily reference points; H.10 is published weekly. Holiday timing is approximate.':input.referenceBasis==='effective-date'?'Latest published rate; date marks when it took effect.':'Within expected cadence; exact next release unknown.'};
}
