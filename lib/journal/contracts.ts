import {confidenceInput,type ConfidenceBand} from './confidence';
import {PositionError,uuid} from '@/lib/positions/contracts';
import {validMonth,patternInput,type Idea,type DemoImage,type Pattern,type Change,type JournalSummary,type AuthorVersion} from './model';
export const JOURNAL_KIND='journal-idea-v1';
export function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw new PositionError(400,'Expected an object.');return value as Record<string,unknown>;}
export function id(value:unknown){if(!uuid(value))throw new PositionError(400,'Invalid identifier.');return value as string;}
export function text(value:unknown,name:string,max=10000){if(typeof value!=='string'||!value.trim()||value.length>max)throw new PositionError(400,`${name} is required (up to ${max} characters).`);return value;}
export function monthInput(value:unknown){if(typeof value!=='string'||!validMonth(value))throw new PositionError(400,'Choose a valid month (2000–2100).');return value;}
export function language(value:unknown):'ru'|'en'{if(value!=='ru'&&value!=='en')throw new PositionError(400,'Choose the original language.');return value;}
export function positive(value:unknown){if(typeof value!=='number'||!Number.isFinite(value)||value<=0||value>1e12)throw new PositionError(400,'Enter a finite positive number.');return value;}
export function numberList(value:unknown){if(!Array.isArray(value)||!value.length||value.length>10)throw new PositionError(400,'Enter 1–10 targets.');const a=value.map(positive);if(new Set(a).size!==a.length)throw new PositionError(400,'Targets must be distinct.');return a;}
export function imageInputs(value:unknown):DemoImage[]{if(!Array.isArray(value)||value.length>12)throw new PositionError(400,'Up to 12 images per record.');const images=value.map(v=>{const p=object(v);if(p.publish!==undefined&&typeof p.publish!=='boolean')throw new PositionError(400,'Image publication must be explicitly enabled or disabled.');return {id:id(p.id),name:text(p.name,'Image name',160),url:`/api/journal/files/${id(p.id)}`,...(typeof p.publish==='boolean'?{publication:{approved:p.publish,sha256:''}}:{})};});if(new Set(images.map(i=>i.id)).size!==images.length)throw new PositionError(400,'Duplicate image IDs.');return images;}
function optionalText(value:unknown){if(value==null)return '';if(typeof value!=='string'||value.length>10000)throw new PositionError(400,'Use up to 10,000 characters.');return value;}
export function ideaInput(value:unknown){const p=object(value);if(p.direction!=='LONG'&&p.direction!=='SHORT')throw new PositionError(400,'Choose LONG or SHORT.');return {title:text(p.title,'Title',160),thought:text(p.thought,'Thought'),...(p.marketIntent===undefined?{}:{marketIntent:optionalText(p.marketIntent)}),...(p.marketProgress===undefined?{}:{marketProgress:optionalText(p.marketProgress)}),entryConditions:optionalText(p.entryConditions),invalidation:optionalText(p.invalidation),direction:p.direction as Idea['direction'],at:text(p.at,'Time',40),invalidationLevel:p.invalidationLevel===null?null:positive(p.invalidationLevel),sourceLanguage:language(p.sourceLanguage),images:imageInputs(p.images)};}
export function pattern(value:unknown):Pattern{const p=object(value);if(p.kind==='standard')return checked(()=>patternInput({kind:'standard',code:p.code as 'Flag'}));if(p.kind==='custom')return checked(()=>patternInput({kind:'custom',name:text(p.name,'Custom pattern',300)}));throw new PositionError(400,'Choose a pattern.');}
export function entryInput(value:unknown){const p=object(value);if(p.accountId!=='prop'&&p.accountId!=='personal')throw new PositionError(400,'Choose prop or personal.');let risk=null;if(p.risk!=null){const v=object(p.risk);if(v.unit!=='USD')throw new PositionError(400,'Risk is recorded only in USD.');risk={unit:'USD' as const,value:positive(v.value)};}return {...(Object.hasOwn(p,'confidence')?{confidence:checked(()=>confidenceInput(p.confidence))}:{}),...(p.expectedRR===undefined?{}:{expectedRR:p.expectedRR===null?null:positive(p.expectedRR)}),at:text(p.at,'Time',40),accountId:p.accountId,risk,pattern:pattern(p.pattern),sourceLanguage:language(p.sourceLanguage),price:positive(p.price),initialStop:positive(p.initialStop),initialTargets:numberList(p.initialTargets),images:imageInputs(p.images)};}
export function followupInput(value:unknown){const p=object(value),v=object(p.change);let change:Change;
 if(v.kind==='note'||v.kind==='cancel')change={kind:v.kind};
 else if(v.kind==='stop'||v.kind==='idea-level')change={kind:v.kind,value:positive(v.value)};
 else if(v.kind==='targets')change={kind:v.kind,values:numberList(v.values)};
 else if(v.kind==='close'){if(!['manual','target','stop-loss'].includes(String(v.reason)))throw new PositionError(400,'Choose a close reason.');const resultR=v.resultR==null?null:v.resultR;if(resultR!==null&&(typeof resultR!=='number'||!Number.isFinite(resultR)||Math.abs(resultR)>10000))throw new PositionError(400,'Enter a finite recorded R contribution.');change={kind:'close',percent:positive(v.percent),price:positive(v.price),reason:v.reason as 'manual',resultR:resultR as number|null};}
 else throw new PositionError(400,'Unknown follow-up type.');
 return {at:text(p.at,'Time',40),entryId:p.entryId===null?null:id(p.entryId),note:text(p.note,'Follow-up'),sourceLanguage:language(p.sourceLanguage),change,images:imageInputs(p.images)};
}
export type JournalView={notionImports?:Record<string,string>;confidenceRules?:readonly ConfidenceBand[];instrumentChoices?:string[];instruments?:string[];continuingIds?:string[];journal:{id:string;instrumentId:string;month:string;isPublic:boolean}|null;ideas:Idea[];versions:Record<string,number>};
export type JournalOverviewRow={instrumentId:string;summary:JournalSummary|null;summaryVersion?:string;summarySourceVersion?:string;summaryEditable?:boolean};
export type JournalOverview={month:string;instruments:JournalOverviewRow[]};

export function checked<T>(work:()=>T):T{try{return work();}catch(e){if(e instanceof PositionError)throw e;throw new PositionError(400,e instanceof Error?e.message:'Invalid journal change.');}}

export function visibility(value:unknown,fallback:boolean){if(value===undefined)return fallback;if(typeof value!=='boolean')throw new PositionError(400,'Visibility must be public or owner-only.');return value;}

// Separate authenticated list DTO; never expands the guest/static month projection.
export type JournalOverviewGroup='open'|'observing'|'closed';
export type OwnerJournalIdea=Pick<AuthorVersion,'revision'|'translation'>&{id:string;instrumentId:string;title:string;excerpt:string;sourceLanguage:'ru'|'en';direction:'LONG'|'SHORT';at:string;savedAt:string|null;group:JournalOverviewGroup;observationState?:string;reviewed?:boolean;resultR?:number|null;entryCount:number;updateCount:number};
export type OwnerJournalPage={month:string;filter:string;q:string;observation?:string;asOf:string;total:number;monthResult?:{resultR:number|null;known:number;missing:number};groupTotals:Record<JournalOverviewGroup,number>;instruments:string[];ideas:OwnerJournalIdea[];next:string|null};

export function reviewInput(value:unknown){const p=object(value);return {completionId:id(p.completionId),expected:optionalText(p.expected),happened:text(p.happened,'What happened'),next:optionalText(p.next),sourceLanguage:language(p.sourceLanguage)};}
