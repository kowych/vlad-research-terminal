import {createHash} from 'node:crypto';
import type {ScenarioPacket} from './daily-scenario-packet';
import {scenarioModelInput,type ScenarioModelInput} from './daily-scenario-model-input';
import {scenarioValueIssues} from './daily-scenario-values';
import {expectedScenarioClose} from './daily-scenario-packet';

import {SCENARIO_RESULT_VERSION} from './daily-scenario-status';
export const SCENARIO_REVIEW_VERSION=SCENARIO_RESULT_VERSION;
export type ScenarioSample='current'|'historical';
export type Paragraph={ru:string;en:string;factIds:string[]};
export type ScenarioCandidate={pair:string;base:string;quote:string;cutoff:string;D1:string;H4:string;outcome:'scenario'|'skip';skipBasis:'none'|'structure'|'zones'|'context';scenario:Paragraph;zones:{id:string;ru:string;en:string}[];factor:Paragraph};
// Optional claim is for reading legacy history only; the new wire schema rejects it.
export type ScenarioVerdict={decision:'accept'|'reject';errors:{section:string;kind:'fact'|'support'|'content'|'translation'|'incomplete'|'execution';temporalScope:'historical'|'at-cutoff'|'conditional'|'not-applicable';claim?:{ru:string;en:string};fact:{ru:string;en:string};ru:string;en:string;factIds:string[];zoneIds:string[]}[]};
const object=(properties:Record<string,unknown>)=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const string=(maxLength=80)=>({type:'string',minLength:1,maxLength});
const text=(maxLength:number)=>({...string(maxLength),description:'Complete text; this is a technical safety capacity, not a writing target.'});
const bilingual=(limit:number)=>object({ru:text(limit),en:text(limit)});
const list=(items:unknown,maxItems:number,minItems=0)=>({type:'array',items,maxItems,minItems});
const paragraph=object({ru:text(1024),en:text(1024),factIds:list(string(80),5,1)});
const paragraphRef={$ref:'#/$defs/paragraph'};
const state={type:'string',enum:['up','down','mixed','insufficient','unavailable']};
export const scenarioAnalystSchema={...object({pair:string(64),base:string(32),quote:string(32),cutoff:string(30),D1:state,H4:state,outcome:{type:'string',enum:['scenario','skip']},skipBasis:{type:'string',enum:['none','structure','zones','context']},scenario:paragraphRef,zones:list(object({id:string(30),ru:text(256),en:text(256)}),4),factor:paragraphRef}),$defs:{paragraph}};
// Bind service identity before each request. Raw responses and their original
// verdicts stay unchanged; normalisation is a separately recorded derivation.
export function scenarioAnalystSchemaFor(packet:ScenarioPacket,suppliedInput?:ScenarioModelInput){
 const {base,quote}=suppliedInput??scenarioModelInput(packet).input;return {...scenarioAnalystSchema,properties:{...scenarioAnalystSchema.properties,...Object.fromEntries(Object.entries({pair:packet.pair,base,quote,cutoff:packet.cutoff,D1:packet.timeframes.D1.status==='usable'?packet.timeframes.D1.structure.state:'unavailable',H4:packet.timeframes.H4.status==='usable'?packet.timeframes.H4.structure.state:'unavailable'}).map(([k,v])=>[k,{type:'string',enum:[v]}]))}};
}
// The verifier names an original candidate field; it cannot replace that
// assertion with a stronger paraphrase in a model-written quote.
export const scenarioVerifierSchema=object({decision:{type:'string',enum:['accept','reject']},errors:list(object({section:string(40),kind:{type:'string',enum:['fact','support','content','translation','incomplete','execution']},temporalScope:{type:'string',enum:['historical','at-cutoff','conditional','not-applicable']},fact:bilingual(512),ru:text(768),en:text(768),factIds:list(string(80),5),zoneIds:list(string(30),4)}),3)});
export function scenarioVerifierClaims(candidate:ScenarioCandidate){
 return [{section:'scenario',claim:{ru:candidate.scenario.ru,en:candidate.scenario.en}},{section:'factor',claim:{ru:candidate.factor.ru,en:candidate.factor.en}},...candidate.zones.map(z=>({section:'zone:'+z.id,claim:{ru:z.ru,en:z.en}}))];
}
export function scenarioVerifierSchemaForZones(zoneIds:string[]){
 const error=scenarioVerifierSchema.properties.errors as {type:string;items:ReturnType<typeof object>;maxItems:number;minItems:number};
 return {...scenarioVerifierSchema,properties:{...scenarioVerifierSchema.properties,errors:{...error,items:{...error.items,properties:{...error.items.properties,section:{type:'string',enum:['scenario','factor',...zoneIds.map(id=>'zone:'+id)]}}}}}};
}
export const scenarioVerifierSchemaFor=(candidate:ScenarioCandidate)=>scenarioVerifierSchemaForZones(candidate.zones.map(z=>z.id));
export const SCENARIO_CANDIDATE_BYTES=4096;
export const scenarioHash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function schemaIssues(schema:unknown,value:unknown,path='result',defs:Record<string,unknown>=(schema as {$defs?:Record<string,unknown>}).$defs??{}):string[]{
 const s=schema as {$ref?:string;type:string;properties?:Record<string,unknown>;required?:string[];items?:unknown;enum?:unknown[];maxLength?:number;minLength?:number;maxItems?:number;minItems?:number};
 if(s.$ref){const key=s.$ref.split('/').at(-1)!;return s.$ref==='#/$defs/'+key&&defs[key]?schemaIssues(defs[key],value,path,defs):[path+': unresolved schema reference'];}
 if(s.type==='object'){
  if(!record(value))return [path+': expected object'];
  return [...Object.keys(value).filter(k=>!Object.hasOwn(s.properties!,k)).map(k=>path+': unknown field '+k),...(s.required??[]).filter(k=>!Object.hasOwn(value,k)).map(k=>path+': missing '+k),...Object.entries(s.properties!).filter(([k])=>Object.hasOwn(value,k)).flatMap(([k,child])=>schemaIssues(child,value[k],path+'.'+k,defs))];
 }
 if(s.type==='array')return !Array.isArray(value)?[path+': expected array']:[...(value.length>(s.maxItems??Infinity)||value.length<(s.minItems??0)?[path+': array bound']:[]),...value.flatMap((v,i)=>schemaIssues(s.items,v,path+'['+i+']',defs))];
 if(s.type==='string')return typeof value!=='string'||value.length<(s.minLength??0)||value.length>(s.maxLength??Infinity)||s.enum&&!s.enum.includes(value)?[path+': invalid text/enum']:[];
 return typeof value!=='boolean'?[path+': expected boolean']:[];
}
// A completed JSON response can still saturate a schema text capacity. This is
// a transport/format guard, not a punctuation or natural-language classifier.
export function scenarioTextCapacityIssues(schema:unknown,value:unknown,path='result',defs:Record<string,unknown>=(schema as {$defs?:Record<string,unknown>}).$defs??{}):string[]{
 const s=schema as {$ref?:string;type?:string;description?:string;maxLength?:number;properties?:Record<string,unknown>;items?:unknown};
 if(s.$ref)return defs[s.$ref.split('/').at(-1)!]?scenarioTextCapacityIssues(defs[s.$ref.split('/').at(-1)!],value,path,defs):[];
 if(typeof value==='string'&&s.description?.startsWith('Complete text;')&&[...value].length>=(s.maxLength??Infinity))return [path+': text capacity reached; completeness unverified'];
 if(record(value))return Object.entries(s.properties??{}).flatMap(([k,child])=>scenarioTextCapacityIssues(child,value[k],path+'.'+k,defs));
 if(Array.isArray(value))return value.flatMap((v,i)=>scenarioTextCapacityIssues(s.items??{},v,path+'['+i+']',defs));
 return [];
}
export function scenarioParagraphs(c:ScenarioCandidate):[string,Paragraph][]{return [['scenario',c.scenario],['factor',c.factor]];}
export function scenarioInputIssues(input:ScenarioModelInput){
 const issues:string[]=[],at=Date.parse(input.cutoff),ids=new Set(input.bars.map(b=>b[0]));
 if(ids.size!==input.bars.length)issues.push('duplicate bar IDs');
 for(const b of input.bars)if(!Number.isFinite(Date.parse(b[7]))||Date.parse(b[7])>at||Date.parse(b[2])>at||![b[3],b[4],b[5],b[6]].every(n=>Number.isFinite(n)&&n>0)||Date.parse(b[2])<=Date.parse(b[1])||b[4]<Math.max(b[3],b[5],b[6])||b[5]>Math.min(b[3],b[4],b[6]))issues.push('invalid/future bar '+b[0]);
 for(const tf of Object.values(input.timeframes))for(const s of tf.swings??[])if(s.sourceIds.some(id=>!ids.has(id))||Date.parse(s.knownAt)>at)issues.push('unresolved/future swing '+s.id);
 for(const z of input.zones){const d=z.data as {formationBarIds:string[];atrBarIds:string[];knownAt:string};if([...d.formationBarIds,...d.atrBarIds].some(id=>!ids.has(id))||Date.parse(d.knownAt)>at)issues.push('unresolved/future zone '+z.id);}
 const bars=new Map(input.bars.map(b=>[b[0],b]));
 for(const z of input.zones){
  const d=z.data as {kind:string;low:number;high:number;atr:number;confirmedAt:string;formedAt:string;formationBarIds:string[];atrBarIds:string[];lifecycle:{state:string;gaps:unknown[]}};
  const src=d.formationBarIds.map(id=>bars.get(id)),a=d.atrBarIds.map(id=>bars.get(id));if(src.some(b=>!b)||a.some(b=>!b))continue;
  const candles=src as NonNullable<typeof src[number]>[],prior=a as NonNullable<typeof a[number]>[];
  const atr=prior.length===15?prior.slice(1).reduce((n,b,i)=>n+Math.max(b[4]-b[5],Math.abs(b[4]-prior[i][6]),Math.abs(b[5]-prior[i][6])),0)/14:NaN;
  const close=(x:number,y:number)=>Math.abs(x-y)<1e-9*Math.max(1,Math.abs(y));
  if(!close(atr,d.atr)||d.lifecycle.state!=='untouched'||d.lifecycle.gaps.length||d.confirmedAt!==candles.at(-1)![2]||d.formedAt!==candles[1][1])issues.push('zone proof mismatch '+z.id);
  if(d.kind.startsWith('fvg')){
   const [first,middle,last]=candles,up=d.kind==='fvg-up';
   if(candles.length!==3||!close(d.low,up?first[4]:last[4])||!close(d.high,up?last[5]:first[5])||d.low>=d.high||Math.abs(middle[6]-middle[3])<.75*atr||Math.abs(middle[6]-middle[3])/(middle[4]-middle[5])<.5||(up?middle[6]<=middle[3]:middle[6]>=middle[3]))issues.push('FVG boundaries/impulse mismatch '+z.id);
  }else if(candles.length!==4||!close(d.low,d.high)||!close(d.low,d.kind==='swing-high'?candles[1][4]:candles[1][5]))issues.push('swing origin mismatch '+z.id);
 }
 for(const z of input.zones){const d=z.data as {low:number;high:number;positions:Record<string,string>};for(const [ref,side]of Object.entries(d.positions??{})){const f=input.facts.find(f=>f.id===ref),v=f?.data as {value?:number;at?:string;date?:string;status?:string;datePrecision?:string}|undefined;const valid=v&&Number.isFinite(v.value)&&(f?.kind==='close'&&Date.parse(v.at??'')<=at||f?.kind==='price'&&v.status==='current-saved-observation'&&v.datePrecision==='timestamp'&&Date.parse(v.date??'')<=at);if(!valid||side!==(v!.value!>d.high?'above':v!.value!<d.low?'below':'inside'))issues.push('invalid code position '+z.id+' '+ref);}}
 // Facts contain their values, not external source-ID-only references.
 const visit=(v:unknown)=>{if(Array.isArray(v))return v.forEach(visit);if(!record(v))return;for(const [k,x] of Object.entries(v)){if(['knownAt','publishedAt','acquiredAt','checkedAt'].includes(k)&&x!==null&&(typeof x!=='string'||!Number.isFinite(Date.parse(x))||Date.parse(x)>at))issues.push('invalid/future fact '+k);else if(typeof x==='object')visit(x);}};
 input.facts.forEach(f=>{visit(f.data);if(f.kind==='calendar'&&Array.isArray(f.data)&&(!Number.isFinite(Date.parse(String(f.data[8])))||Date.parse(String(f.data[8]))>at))issues.push('future calendar fact');});return [...new Set(issues)];
}
// Format only. Punctuation, negation, causality and bilingual meaning belong
// to the independent verifier, not a natural-language regex classifier.
export function scenarioTextIssues(ru:string,en:string){
 const issues:string[]=[];
 if(!/[А-Яа-яЁё]/.test(ru)||!/[A-Za-z]/.test(en))issues.push('RU/EN text missing');
 for(const text of [ru,en])if(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u.test(text))issues.push('damaged text characters');
 return [...new Set(issues)];
}
export const scenarioReferenceIds=(input:ScenarioModelInput)=>new Set([...input.facts.map(f=>f.id),...input.bars.map(b=>b[0]),...Object.values(input.timeframes).flatMap(t=>t.swings.map(s=>s.id))]);
// Normalise only representation. Never fill missing analytical fields, infer
// outcome/zone roles, reverse orientation or repair language content.
export function normaliseScenarioCandidate(packet:ScenarioPacket,raw:unknown,input:ScenarioModelInput=scenarioModelInput(packet).input){
 const changes:string[]=[];const value=structuredClone(raw);
 if(!record(value))return {value,changes};
 const set=(obj:Record<string,unknown>,k:string,next:unknown)=>{if(JSON.stringify(obj[k])!==JSON.stringify(next)){obj[k]=next;changes.push(k);}};
 for(const k of ['pair','base','quote','cutoff','D1','H4','outcome','skipBasis'])if(typeof value[k]==='string')set(value,k,value[k].trim());
 if(typeof value.pair==='string'){const letters=value.pair.replace(/[\s/_\p{Dash_Punctuation}−]/gu,'').toLowerCase(),expected=packet.pair.replace(/[\s/_\p{Dash_Punctuation}−]/gu,'').toLowerCase();if(letters===expected)set(value,'pair',packet.pair);}
 for(const k of ['base','quote'])if(typeof value[k]==='string')set(value,k,value[k].toUpperCase());
 if(typeof value.cutoff==='string'&&/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value.cutoff)&&Number.isFinite(Date.parse(value.cutoff)))set(value,'cutoff',new Date(value.cutoff).toISOString());
 for(const k of ['D1','H4','outcome','skipBasis'])if(typeof value[k]==='string')set(value,k,value[k].toLowerCase());
 const known=[...scenarioReferenceIds(input),...input.zones.map(z=>z.id),'none'];
 const id=(v:unknown)=>typeof v==='string'?(known.find(k=>k.toLowerCase()===v.trim().toLowerCase())??v.trim()):v;
 for(const k of ['scenario','factor']){const p=value[k];if(!record(p))continue;for(const lang of ['ru','en'])if(typeof p[lang]==='string')set(p,lang,p[lang].trim().replace(/[ \t\u00a0\u202f]+/g,' '));if(Array.isArray(p.factIds))set(p,'factIds',[...new Set(p.factIds.map(id))]);}
 if(Array.isArray(value.zones))for(const z of value.zones)if(record(z)){set(z,'id',id(z.id));for(const lang of ['ru','en'])if(typeof z[lang]==='string')set(z,lang,z[lang].trim().replace(/[ \t\u00a0\u202f]+/g,' '));}
 if(Array.isArray(value.zones)){const unique=value.zones.filter((z,i,all)=>!record(z)||all.findIndex(other=>record(other)&&JSON.stringify([other.id,other.ru,other.en])===JSON.stringify([z.id,z.ru,z.en]))===i);if(unique.length!==value.zones.length)set(value,'zones',unique);}
 if(record(value.location)){for(const k of ['ref','zoneId'])set(value.location,k,id(value.location[k]));if(typeof value.location.side==='string')set(value.location,'side',value.location.side.trim().toLowerCase());}
 return {value,changes:[...new Set(changes)]};
}
export function scenarioCandidateIssues(packet:ScenarioPacket,value:unknown,input:ScenarioModelInput=scenarioModelInput(packet).input){
 const normalized=normaliseScenarioCandidate(packet,value,input);value=normalized.value;
 const issues=[...schemaIssues(scenarioAnalystSchemaFor(packet,input),value),...scenarioTextCapacityIssues(scenarioAnalystSchema,value)];if(issues.length){if(record(value))for(const k of ['scenario','factor']){const p=value[k];if(record(p)&&typeof p.ru==='string'&&typeof p.en==='string')issues.push(...scenarioTextIssues(p.ru,p.en).map(i=>k+': '+i));}return [...new Set(issues)];}
 const c=value as ScenarioCandidate;
 if(Buffer.byteLength(JSON.stringify(c))>SCENARIO_CANDIDATE_BYTES)issues.push('candidate exceeds bounded verifier input');
 if(c.pair!==input.pair||c.base!==input.base||c.quote!==input.quote||c.cutoff!==input.cutoff)issues.push('pair/base/quote/cutoff mismatch');
 const referenceIds=scenarioReferenceIds(input),zones=new Map(input.zones.map(z=>[z.id,z]));
 const paragraphs=scenarioParagraphs(c);
 for(const tf of ['D1','H4'] as const){const expected=packet.timeframes[tf].status==='usable'?packet.timeframes[tf].structure.state:'unavailable';
  if(c[tf]!==expected)issues.push(tf+': false structure/unavailable state');
  if(!c.scenario.factIds.includes(expected==='unavailable'?'coverage:'+tf:'structure:'+tf))issues.push(tf+': structure/coverage provenance missing');
 }
 for(const [section,p] of paragraphs){
  issues.push(...scenarioTextIssues(p.ru,p.en).map(x=>section+': '+x));
  if(p.factIds.some(id=>!referenceIds.has(id)))issues.push(section+': foreign factId');
  if(new Set(p.factIds).size!==p.factIds.length)issues.push(section+': duplicate references');
  for(const text of [p.ru,p.en]){
   issues.push(...scenarioValueIssues(text,input,p.factIds,c.zones.map(z=>z.id)).map(x=>section+': '+x));
  }
 }

 for(const z of c.zones){if(!zones.has(z.id))issues.push('foreign zoneId');issues.push(...scenarioTextIssues(z.ru,z.en).map(x=>'zone '+z.id+': '+x));for(const text of [z.ru,z.en])issues.push(...scenarioValueIssues(text,input,[],[z.id]).map(x=>'zone:'+z.id+': '+x));}
 if(new Set(c.zones.map(z=>z.id)).size!==c.zones.length)issues.push('duplicate selected zone');
 if(c.outcome==='scenario'&&c.skipBasis!=='none')issues.push('scenario cannot carry a skip basis');
 if(c.outcome==='skip'&&(c.skipBasis==='none'||c.zones.length))issues.push('skip needs a specific basis and no active scenario zones');

 return [...new Set(issues)];
}
export function scenarioVerifierIssues(value:unknown,packet?:ScenarioPacket,suppliedInput?:ScenarioModelInput,candidate?:ScenarioCandidate){
 const schema=candidate?scenarioVerifierSchemaFor(candidate):scenarioVerifierSchema;
 const issues=[...schemaIssues(schema,value),...scenarioTextCapacityIssues(schema,value)];if(issues.length)return issues;const v=value as ScenarioVerdict;
 if(v.decision==='accept'&&v.errors.length)issues.push('unsupported verifier acceptance');
 if(v.decision==='reject'&&!v.errors.length)issues.push('rejection needs specific errors');
 const input=suppliedInput??(packet?scenarioModelInput(packet).input:null);
 for(const e of v.errors){
  if([e,e.fact].some(p=>scenarioTextIssues(p.ru,p.en).length||!p.ru.trim()||!p.en.trim())||!e.factIds.length&&!e.zoneIds.length)issues.push('specific bilingual error/evidence required');
  if(input&&(e.factIds.some(id=>!scenarioReferenceIds(input).has(id))||e.zoneIds.some(id=>!input.zones.some(z=>z.id===id))))issues.push('foreign verifier evidence');
  if(input)for(const lang of ['ru','en'] as const)for(const [part,text]of [['fact',e.fact[lang]],['reason',e[lang]]])issues.push(...scenarioValueIssues(text,input,e.factIds,e.zoneIds).map(i=>'verifier '+part+': '+i));
 }
 // Conditional is a temporal scope, never a correctness decision. The verifier
 // must judge the original implication; host checks only binding/provenance.
 return [...new Set(issues)];
}
export function scenarioValidityIssues(packet:ScenarioPacket,sample:ScenarioSample,now:Date,headroomMs=0,suppliedInput?:ScenarioModelInput){
 const input=suppliedInput??scenarioModelInput(packet,sample==='historical'?packet.cutoff:new Date(now.getTime()+headroomMs).toISOString()).input,issues=scenarioInputIssues(input),at=now.getTime()+headroomMs;
 if(Date.parse(packet.cutoff)>now.getTime())issues.push('cutoff in future');
 if(!Object.values(packet.timeframes).some(v=>v.status==='usable'))issues.push('no usable timeframe');
 if(sample==='historical')return [...new Set(issues)];
 for(const tf of ['D1','H4'] as const)if(packet.timeframes[tf].status==='usable'&&expectedScenarioClose(tf,new Date(at).toISOString())!==packet.timeframes[tf].lastClosedAt)issues.push(tf+': inputs expire before completion');
 for(const f of input.facts.filter(f=>f.kind==='macro')){const d=f.data as {currency:string;field:string;validUntil?:string};if(d.validUntil&&Date.parse(d.validUntil)<=at)issues.push(d.currency+' '+d.field+': context expires');}
 if(input.facts.some(f=>f.kind==='monetary'))for(const c of packet.monetary?.policyChecks??[])if(c.validUntil&&Date.parse(c.validUntil)<=at)issues.push(c.currency+': policy check expires');
 if((input.facts.find(f=>f.id==='coverage:calendar')?.data as {riskKnown?:boolean})?.riskKnown&&Date.parse(packet.calendar.coverage?.lastSuccessfulCheckAt??'')+6*3600000<=at)issues.push('calendar check expires');
 return [...new Set(issues)];
}
