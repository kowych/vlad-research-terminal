import {confidenceInput} from './confidence';
// Shared journal contract. Pure functions; no storage, acquisition or generated translation.
export type DemoImage = {id:string;name:string;url:string;publication?:{approved:boolean;sha256:string};publicationReason?:'not-approved'|'file-changed'|'unlinked'};
export type DailyMode = 'signal'|'no-signal'|'missing-explanation'|'unavailable';
// stale: a Daily existed but was older than DAILY_CONTEXT_MAX_AGE_HOURS at entry time. Optional fields are absent in older records.
export type DailyEvidence = {fixture?:true;publishedAt?:string|null;capturedAt?:string;state:'available'|'unavailable'|'stale';signal:string|null;explanation:string|null;asOf:string|null;sourceId:string|null;reason:string|null;source?:'daily-ai'|'legacy';runId?:string|null;disposition?:string|null;explanationRu?:string|null;ageHours?:number|null;agreement?:'yes'|'no'|'none'};
export const PATTERNS=['Flag','BnR','TPF'] as const;
export type StandardPattern=typeof PATTERNS[number];
// The author's own expansions (5 Dec 2026). TPF stays in English in Russian: no approved Russian wording yet.
export const PATTERN_EXPANSIONS:Record<StandardPattern,string>={Flag:'Bearish/bullish flag',BnR:'Break and retest',TPF:'Trend pullback failure'};
export type Pattern={kind:'standard';code:StandardPattern}|{kind:'custom';name:string};
export const DEMO_ACCOUNTS=[{id:'prop',label:'Prop',type:'prop',riskUnit:'USD'},{id:'personal',label:'Personal',type:'personal',riskUnit:'USD'}] as const;
export type Risk={unit:'USD';value:number};
export function standardPattern(code:StandardPattern):Pattern{return {kind:'standard',code};}
export function customPattern(name:string):Pattern{return {kind:'custom',name};}
export function patternName(pattern:Pattern):string{return pattern.kind==='standard'?pattern.code:pattern.name;}
export function samePattern(a:Pattern,b:Pattern){return a.kind===b.kind&&patternName(a)===patternName(b);}
export function sameImages(a:DemoImage[],b:DemoImage[],includePublication=true){return a.length===b.length&&a.every((v,i)=>v.id===b[i].id&&v.name===b[i].name&&v.url===b[i].url&&(!includePublication||(v.publication?.approved??false)===(b[i].publication?.approved??false)));}
export function patternInput(value:Pattern):Pattern{
 if(value?.kind==='standard'&&PATTERNS.includes(value.code))return {...value};
 if(value?.kind==='custom'&&typeof value.name==='string'&&value.name.trim()&&value.name.length<=300)return {...value};
 throw Error('Choose a standard pattern or enter a custom name (up to 300 characters).');
}
export function riskInput(accountId:string|undefined,risk:Risk|null|undefined):Risk|null{
 const account=DEMO_ACCOUNTS.find(a=>a.id===accountId);if(!account)throw Error('Choose an account for this entry.');
 if(risk==null)return null;
 if(risk.unit!==account.riskUnit||!Number.isFinite(risk.value)||risk.value<=0)throw Error('Enter positive planned risk in USD.');
 return {...risk};
}
export type Translation={sourceRevision:number;targetLanguage:'ru'|'en';demo?:boolean;revision?:number;fields:Record<string,string>};
export type AuthorVersion={revision?:number;sourceLanguage?:'ru'|'en';translation?:Translation;translationHistory?:Translation[]};
export type JournalSummary=AuthorVersion&{text:string};
export function editJournalSummary(current:JournalSummary|null,input:{kind:'original'|'translation';text:string;sourceLanguage?:'ru'|'en';sourceRevision?:number}):JournalSummary{
 if(typeof input.text!=='string'||input.text.length>1000)throw Error('Use up to 1,000 characters for the monthly summary.');
 if(input.kind==='original'){
  if(input.sourceLanguage!=='ru'&&input.sourceLanguage!=='en')throw Error('Choose the original language.');
  if(current&&current.text===input.text&&current.sourceLanguage===input.sourceLanguage)return current;
  return {...current,text:input.text,sourceLanguage:input.sourceLanguage,revision:(current?.revision??0)+1};
 }
 if(!current?.text.trim())throw Error('Save the original summary before its translation.');
 if(input.sourceRevision!==(current.revision??1))throw Error('Original changed. Review it before attaching a translation.');
 if(!input.text.trim())throw Error('Translation is required (up to 1000 characters).');
 const translation:Translation={sourceRevision:current.revision??1,targetLanguage:current.sourceLanguage==='en'?'ru':'en',revision:(current.translation?.revision??0)+1,fields:{text:input.text}};
 return {...current,translation,translationHistory:[...(current.translationHistory??[]),...(current.translation?[structuredClone(current.translation)]:[])]};
}
export type EntryCorrection={at:string;previous:Omit<Entry,'corrections'>};
export type RemovedEntry={entryIndex:number;followUpIndices:number[];direction:Idea['direction'];entry:Entry;followUps:FollowUp[];removedAt:string};
export function manualExpectedRR(value:number){if(!Number.isFinite(value)||value<=0||value>1e12)throw Error('Expected RR must be a positive finite number.');return value;}
export type Entry=AuthorVersion&{confidence?:number|null;expectedRR?:number|null;corrections?:EntryCorrection[];history?:TextRevision[];accountId?:string;risk?:Risk|null;riskR?:number|null;id:string;ideaId:string;at:string;recordedAt:string;pattern:Pattern;price:number;initialStop:number;initialTargets:number[];daily:DailyEvidence;images:DemoImage[]};
export type Change={kind:'note'}|{kind:'stop';value:number}|{kind:'targets';values:number[]}|{kind:'close';percent:number;price:number;reason:'manual'|'target'|'stop-loss';resultR?:number|null;resultPct?:number|null}|{kind:'cancel'}|{kind:'idea-level';value:number};
export type TextRevision=AuthorVersion&{images?:DemoImage[];fields:Record<string,string>};
export type FollowUp=AuthorVersion&{closeHistory?:{correctedAt:string;at:string;change:Extract<Change,{kind:'close'}>}[];history?:TextRevision[];id:string;ideaId:string;entryId:string|null;at:string;note:string;images:DemoImage[];change:Change};
export type Observation={state:'watching'|'completed';at:string;completionId?:string;reason?:'finished'|'cancelled-before-entry';entryNotBefore?:string};
export type IdeaReview=AuthorVersion&{completionId:string;expected:string;happened:string;next:string;savedAt:string;history?:TextRevision[]};
export type Idea=AuthorVersion&{marketIntent?:string;marketProgress?:string;activity?:import('./presentation').JournalActivity[];observation?:Observation;review?:IdeaReview;recordHistory?:{version:number;action:string;observation?:Observation;review?:IdeaReview}[];removedEntries?:RemovedEntry[];history?:IdeaRevision[];isPublic?:boolean;id:string;originMonth:string;months:string[];title:string;direction:'LONG'|'SHORT';at:string;thought:string;entryConditions:string;invalidation:string;invalidationLevel:number|null;images:DemoImage[];entries:Entry[];followUps:FollowUp[]};
export type IdeaRevision=AuthorVersion&{marketIntent?:string;marketProgress?:string;revision:number;at:string;title:string;thought:string;entryConditions:string;invalidation:string;direction:Idea['direction'];invalidationLevel:number|null;images:DemoImage[]};
export const MONTHS=[{id:'2026-10',label:'October 2026'},{id:'2026-11',label:'November 2026'}];
export function numberPrice(value:unknown):number{const n=Number(value);if(value===''||!Number.isFinite(n)||n<=0)throw Error('Enter a positive price.');return n;}
export function targets(value:string):number[]{if(value.split(/[,;\n]+/).some(x=>x.trim()&&!Number.isFinite(Number(x))))throw Error('Targets must be positive prices. Use a dot for decimals and commas between targets.');const values=value.split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean).map(numberPrice);if(!values.length||values.length>10||new Set(values).size!==values.length)throw Error('Enter 1–10 distinct target prices, separated by commas. Use a dot for decimals.');return values;}
// datetime-local is interpreted in Warsaw, never in the browser/host timezone.
export const JOURNAL_ZONE='Europe/Warsaw';
export function warsawInput(at:string):string{
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:JOURNAL_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(at));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function possibleInstants(value:string):string[]{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return [];
 return ['+02:00','+01:00'].map(offset=>new Date(value+':00'+offset)).filter(d=>Number.isFinite(d.getTime())&&warsawInput(d.toISOString())===value).map(d=>d.toISOString());
}
export function instant(value:string,offset?:string):string{
 if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)){
  const candidates=possibleInstants(value);
  if(offset){const chosen=new Date(value+':00'+offset);if(Number.isFinite(chosen.getTime())&&candidates.includes(chosen.toISOString()))return chosen.toISOString();throw Error('The UTC offset does not match this Warsaw time.');}
  if(candidates.length===2)throw Error('This Warsaw time occurs twice. Choose CEST (+02:00) or CET (+01:00).');
  if(candidates.length!==1)throw Error('Enter a valid Warsaw time. This date may fall in the daylight-saving gap.');return candidates[0];
 }
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value))throw Error('Enter an unambiguous timestamp.');
 const calendar=new Date(value.slice(0,10)+'T00:00:00Z');if(!Number.isFinite(calendar.getTime())||calendar.toISOString().slice(0,10)!==value.slice(0,10))throw Error('Enter a valid calendar date.');
 const date=new Date(value);if(!Number.isFinite(date.getTime()))throw Error('Enter a valid date and time.');return date.toISOString();
}
export function journalMonth(at:string){return warsawInput(instant(at)).slice(0,7);}
export function dateLabel(at:string){return new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:JOURNAL_ZONE,timeZoneName:'shortOffset'}).format(new Date(at))+' · Warsaw';}
// File input `cancel` bubbles to the enclosing dialog. Only dialog-originated
// cancel requests (Escape on the editor) should dismiss the editor.
export function editorCancel(event:{target:unknown;currentTarget:unknown;preventDefault:()=>void},close:()=>void){if(event.target!==event.currentTarget)return;event.preventDefault();close();}
export function authorText(record:AuthorVersion,original:string,key:string,english:boolean){
 const requested=english?'en':'ru',source=record.sourceLanguage??'ru';
 if(requested===source)return {text:original,lang:source,status:'original' as const};
 if(!record.translation||record.translation.targetLanguage!==requested)return {text:null,lang:requested,status:'missing' as const};
 if(record.translation.sourceRevision!==(record.revision??1))return {text:null,lang:requested,status:'stale' as const};
 return record.translation.fields[key]!==undefined?{text:record.translation.fields[key],lang:requested,status:(record.translation.demo?'demo':'translated') as 'demo'|'translated'}:{text:null,lang:requested,status:'missing' as const};
}
export function sameAuthorFields(a:Record<string,string>,b:Record<string,string>){return Object.keys({...a,...b}).every(key=>a[key]===b[key]);}
export function captureDaily(at:string,_mode:DailyMode):DailyEvidence{
 void at;void _mode;
 return {state:'unavailable',signal:null,explanation:null,asOf:null,sourceId:null,reason:'Historical snapshot is resolved by the server on save; no current context is substituted.'};
}
function text(value:string,name:string){if(!value?.trim()||value.length>10000)throw Error(name+' is required (maximum 10,000 characters).');return value;}
export function observation(idea:Idea):Observation|null{
 if(idea.observation)return idea.observation;
 const cancel=idea.followUps.find(e=>e.change.kind==='cancel');
 return cancel?{state:'completed',at:cancel.at,reason:'cancelled-before-entry',completionId:cancel.id}:null;
}
export function isCancelled(idea:Idea){return observation(idea)?.reason==='cancelled-before-entry';}
export function currentReview(idea:Idea){const state=observation(idea);return state?.state==='completed'&&idea.review?.completionId===state.completionId?idea.review:null;}
export function completeObservation(idea:Idea,completionId:string,at=new Date().toISOString()):Idea{
 if(observation(idea)?.state==='completed')throw Error('Observation is already completed.');
 if(at<idea.at)throw Error('Observation cannot end before the idea.');
 return {...idea,observation:{state:'completed',reason:'finished',completionId,at,entryNotBefore:idea.observation?.entryNotBefore}};
}
export function resumeObservation(idea:Idea,at=new Date().toISOString()):Idea{
 const state=observation(idea);if(state?.state!=='completed')throw Error('Observation is not completed.');
 if(at<state.at)throw Error('Observation cannot resume before its completion.');
 return {...idea,observation:{state:'watching',at,entryNotBefore:idea.followUps.some(f=>f.change.kind==='cancel')?at:state.entryNotBefore}};
}
export function saveReview(idea:Idea,input:{completionId:string;expected:string;happened:string;next:string;sourceLanguage:'ru'|'en'},at=new Date().toISOString()):Idea{
 const state=observation(idea);if(state?.state!=='completed'||state.completionId!==input.completionId)throw Error('Observation changed. Review the latest completion before saving.');
 text(input.happened,'What happened');optionalIdeaText(input.expected);optionalIdeaText(input.next);
 const old=idea.review,revision=old?.revision??0;
 if(input.sourceLanguage!=='ru'&&input.sourceLanguage!=='en')throw Error('Choose the original language.');
 const history=old?[...(old.history??[]),{revision,sourceLanguage:old.sourceLanguage,translation:old.translation,translationHistory:old.translationHistory,fields:{expected:old.expected,happened:old.happened,next:old.next}}]:[];
 return {...idea,review:{...input,savedAt:at,revision:revision+1,history}};
}
export function ideaLevel(idea:Idea,at='9999-12-31T00:00:00.000Z'){
 const changes=idea.followUps.filter(e=>e.at<=at&&e.change.kind==='idea-level').sort((a,b)=>a.at.localeCompare(b.at));
 const last=changes.at(-1);return last?.change.kind==='idea-level'?last.change.value:idea.invalidationLevel;
}
function optionalIdeaText(value:string){if(typeof value!=='string'||value.length>10000)throw Error('Use up to 10,000 characters.');return value;}
export function createIdea(input:Omit<Idea,'id'|'months'|'entries'|'followUps'>,id:string):Idea{
 if(!validMonth(input.originMonth)||!['LONG','SHORT'].includes(input.direction))throw Error('Choose a valid month and direction.');
 const at=instant(input.at);if(journalMonth(at)!==input.originMonth)throw Error('The idea date must belong to its original month in Europe/Warsaw.');
 return {...input,revision:input.revision??1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation,id,at,title:text(input.title,'Title'),thought:text(input.thought,'Thought'),marketIntent:optionalIdeaText(input.marketIntent??''),marketProgress:optionalIdeaText(input.marketProgress??''),entryConditions:optionalIdeaText(input.entryConditions),invalidation:optionalIdeaText(input.invalidation),invalidationLevel:input.invalidationLevel===null?null:numberPrice(input.invalidationLevel),months:[input.originMonth],entries:[],followUps:[],images:structuredClone(input.images)};
}
export function execution(entry:Entry,followUps:FollowUp[]){
 let stop=entry.initialStop,goals=[...entry.initialTargets],closed=0;
 for(const event of [...followUps].filter(e=>e.entryId===entry.id).sort((a,b)=>a.at.localeCompare(b.at))){
  if(event.change.kind==='stop')stop=event.change.value;
  if(event.change.kind==='targets')goals=[...event.change.values];
  if(event.change.kind==='close')closed+=event.change.percent;
 }
 const closes=followUps.filter(e=>e.entryId===entry.id&&e.change.kind==='close');const resultR=closes.length&&closes.every(e=>e.change.kind==='close'&&typeof e.change.resultR==='number'&&Number.isFinite(e.change.resultR))?closes.reduce((n,e)=>n+(e.change.kind==='close'?e.change.resultR??0:0),0):null;
 // % of the account: present only after withPercent (read side), null while any close lacks it.
 const resultPct=closes.length&&closes.every(e=>e.change.kind==='close'&&typeof e.change.resultPct==='number'&&Number.isFinite(e.change.resultPct))?Math.round(closes.reduce((n,e)=>n+(e.change.kind==='close'?e.change.resultPct??0:0),0)*1e6)/1e6:null;
 return {resultR,resultPct,stop,targets:goals,closed:Math.round(closed*1e6)/1e6,remaining:Math.round((100-closed)*1e6)/1e6};
}
export function addEntry(idea:Idea,input:Omit<Entry,'id'|'ideaId'|'daily'|'recordedAt'>,mode:DailyMode,id:string):Idea{
 if(isCancelled(idea))throw Error('This idea was cancelled before entry. No trade was created.');
 if(observation(idea)?.state==='completed')throw Error('Resume observation before recording a new entry.');
 const at=instant(input.at);if(at<idea.at)throw Error('An entry cannot predate its idea.');
 if(idea.observation?.entryNotBefore&&at<idea.observation.entryNotBefore)throw Error('A new entry cannot predate resumption after cancellation.');
 if(idea.entries.some(e=>e.at>at))throw Error('Record attempts in chronological order; do not insert an earlier attempt ahead of the original.');
 if(input.expectedRR!=null)manualExpectedRR(input.expectedRR);
 const confidence=confidenceInput(input.confidence??null);
 const pattern=patternInput(input.pattern),risk=riskInput(input.accountId,input.risk);
 const price=numberPrice(input.price),stop=numberPrice(input.initialStop);
 if(!input.initialTargets.length||input.initialTargets.length>10)throw Error('Record at least one target.');
 input.initialTargets.forEach(numberPrice);

 const entry:Entry={...structuredClone(input),confidence,id,ideaId:idea.id,revision:1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation,pattern,risk,riskR:1,at,price,initialStop:stop,daily:captureDaily(at,mode),recordedAt:new Date().toISOString()};
 return {...idea,entries:[...idea.entries,entry]};
}
export function addFollowUp(idea:Idea,input:Omit<FollowUp,'id'|'ideaId'>,id:string):Idea{
 const at=instant(input.at);if(at<idea.at)throw Error('A follow-up cannot predate its idea.');
 const entry=input.entryId?idea.entries.find(e=>e.id===input.entryId):undefined;
 if(input.entryId&&!entry)throw Error('Choose an entry belonging to this idea.');
 if(entry&&at<entry.at)throw Error('A follow-up cannot predate its entry.');
 const change=input.change;
 if(['stop','targets','close'].includes(change.kind)&&!entry)throw Error('Choose the entry affected by this execution change.');
 if(change.kind==='cancel'&&idea.observation?.state==='watching'&&at<idea.observation.at)throw Error('Cancellation cannot predate resumption.');
 if(change.kind==='cancel'&&(idea.entries.length||observation(idea)?.state==='completed'))throw Error('Cancellation before entry applies only to an idea without entries. It is not a stop-loss.');
 if(isCancelled(idea)&&change.kind!=='note')throw Error('This idea is already cancelled; only a reflection can be added.');
 if(change.kind==='idea-level')numberPrice(change.value);
 if(change.kind==='stop')numberPrice(change.value);
 if(change.kind==='targets'){if(!change.values.length||change.values.length>10)throw Error('Record target prices.');change.values.forEach(numberPrice);}
 if(entry&&['stop','targets','close'].includes(change.kind)&&execution(entry,idea.followUps.filter(e=>e.at<=at)).remaining<=0)throw Error('This entry was already fully closed at this time.');
 if(change.kind==='close'){
  if(change.resultR!=null&&(!Number.isFinite(change.resultR)||Math.abs(change.resultR)>10000))throw Error('R must be a finite explicitly recorded contribution to the fixed initial 1R.');
  if('resultPct' in change)throw Error('The percentage is computed on read and cannot be recorded.');
  numberPrice(change.price);if(!Number.isFinite(change.percent)||change.percent<=0||change.percent>execution(entry!,idea.followUps).remaining)throw Error('Closing percentage exceeds the remaining original size.');
 }
 const event:FollowUp={...structuredClone(input),id,ideaId:idea.id,revision:1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation,at,note:text(input.note,'Follow-up text')};
 return {...idea,...(change.kind==='cancel'?{observation:{state:'completed' as const,at,completionId:id,reason:'cancelled-before-entry' as const,entryNotBefore:idea.observation?.entryNotBefore}}:{}),followUps:[...idea.followUps,event].sort((a,b)=>a.at.localeCompare(b.at))};
}
export function editIdea(idea:Idea,input:Pick<Idea,'title'|'at'|'thought'|'marketIntent'|'marketProgress'|'entryConditions'|'invalidation'|'direction'|'invalidationLevel'|'images'|'sourceLanguage'>):Idea{
 const checked=createIdea({...idea,...input},idea.id);
 const earliest=[...idea.entries,...idea.followUps].map(x=>x.at).sort()[0];
 if(earliest&&checked.at>earliest)throw Error('The idea time cannot move after its first entry or follow-up.');
 if(idea.entries.length&&(checked.direction!==idea.direction||checked.invalidationLevel!==idea.invalidationLevel))throw Error('After entry, record direction/level changes as dated follow-ups.');
 const authored=(i:typeof input)=>({title:i.title,thought:i.thought,marketIntent:i.marketIntent??'',marketProgress:i.marketProgress??'',entryConditions:i.entryConditions,invalidation:i.invalidation,sourceLanguage:i.sourceLanguage??'ru'});
 const sameOriginal=sameAuthorFields(authored(idea),authored(checked))&&idea.at===checked.at&&idea.direction===input.direction&&idea.invalidationLevel===input.invalidationLevel;
 if(sameOriginal&&sameImages(idea.images,input.images))return idea;
 if(sameOriginal&&sameImages(idea.images,input.images,false))return {...idea,images:structuredClone(input.images)};
 const revision=idea.revision??1;
 const original:IdeaRevision={revision,sourceLanguage:idea.sourceLanguage,translation:structuredClone(idea.translation),at:idea.at,title:idea.title,thought:idea.thought,marketIntent:idea.marketIntent,marketProgress:idea.marketProgress,entryConditions:idea.entryConditions,invalidation:idea.invalidation,direction:idea.direction,invalidationLevel:idea.invalidationLevel,images:structuredClone(idea.images)};
 return {...idea,...input,at:checked.at,title:checked.title,thought:checked.thought,marketIntent:checked.marketIntent,marketProgress:checked.marketProgress,entryConditions:checked.entryConditions,invalidation:checked.invalidation,images:structuredClone(input.images),revision:revision+1,history:[...(idea.history??[]),original]};
}
export function editPattern(idea:Idea,entryId:string,pattern:Pattern,sourceLanguage:'ru'|'en'):Idea{
 const entry=idea.entries.find(e=>e.id===entryId);if(!entry)throw Error('Entry not found');
 const next=patternInput(pattern);if(samePattern(next,entry.pattern)&&sourceLanguage===entry.sourceLanguage)return idea;
 const revision=entry.revision??1;
 const updated:Entry={...entry,pattern:next,sourceLanguage,revision:revision+1,history:[...(entry.history??[]),{revision,sourceLanguage:entry.sourceLanguage,translation:structuredClone(entry.translation),fields:{pattern:patternName(entry.pattern)}}]};
 return {...idea,entries:idea.entries.map(e=>e.id===entryId?updated:e)};
}
// Corrections change the recorded facts, never the fixed original 1R base or Daily.
export type EntryCorrectionInput=Pick<Entry,'at'|'pattern'|'accountId'|'risk'|'price'|'initialStop'|'initialTargets'|'images'|'sourceLanguage'|'expectedRR'|'confidence'>;
export function correctEntry(idea:Idea,entryId:string,input:EntryCorrectionInput,at=new Date().toISOString()):Idea{
 const old=idea.entries.find(e=>e.id===entryId);if(!old)throw Error('Entry not found');
 const value=instant(input.at),risk=riskInput(input.accountId,input.risk);
 if(input.accountId!==old.accountId||risk?.unit!==old.risk?.unit||risk?.value!==old.risk?.value)throw Error('The original account and USD risk are fixed. They cannot be replaced by a correction.');
 if(value<idea.at||!idea.months.includes(journalMonth(value)))throw Error('The corrected entry time must belong to this idea and one of its recorded months.');
 const related=idea.followUps.filter(f=>f.entryId===old.id);
 if(related.some(f=>f.at<value))throw Error('The corrected entry cannot follow an update or close already linked to it.');
 if(value!==old.at&&(old.daily.state==='available'||old.daily.sourceId||old.daily.asOf))throw Error('The entry time is fixed to its retained Daily snapshot. Its historical context cannot be moved.');
 const ordered=[...idea.entries].sort((a,b)=>a.at.localeCompare(b.at)),index=ordered.findIndex(e=>e.id===old.id);
 if(index>0&&value<ordered[index-1].at||index<ordered.length-1&&value>ordered[index+1].at)throw Error('A correction cannot reorder the recorded entries.');
 const price=numberPrice(input.price),stop=numberPrice(input.initialStop),goals=targets(input.initialTargets.join(','));
 const patterned=editPattern(idea,old.id,input.pattern,input.sourceLanguage??old.sourceLanguage??'ru').entries.find(e=>e.id===old.id)!;
 const expectedRR=input.expectedRR===undefined?old.expectedRR:input.expectedRR===null?null:manualExpectedRR(input.expectedRR);
 const confidence=input.confidence===undefined?old.confidence??null:confidenceInput(input.confidence);
 const candidate={...patterned,confidence,expectedRR,at:value,price,initialStop:stop,initialTargets:goals,images:structuredClone(input.images)};
 const same=(old.confidence??null)===confidence&&(old.expectedRR??null)===(expectedRR??null)&&old.at===value&&old.price===price&&old.initialStop===stop&&old.initialTargets.join()===goals.join()&&samePattern(old.pattern,candidate.pattern)&&old.sourceLanguage===candidate.sourceLanguage&&sameImages(old.images,candidate.images);
 if(same)return idea;
 const {corrections:prior,...previous}=old;
 const next:Entry={...candidate,corrections:[...(prior??[]),{at:instant(at),previous:structuredClone(previous)}]};
 return {...idea,entries:idea.entries.map(e=>e.id===old.id?next:e)};
}
export function removeEntry(idea:Idea,entryId:string,at=new Date().toISOString()):Idea{
 const entry=idea.entries.find(e=>e.id===entryId);if(!entry)throw Error('Entry not found');
 return {...idea,entries:idea.entries.filter(e=>e.id!==entryId),followUps:idea.followUps.filter(f=>f.entryId!==entryId),removedEntries:[...(idea.removedEntries??[]),{entryIndex:idea.entries.findIndex(e=>e.id===entryId),followUpIndices:idea.followUps.flatMap((f,n)=>f.entryId===entryId?[n]:[]),direction:idea.direction,entry:structuredClone(entry),followUps:structuredClone(idea.followUps.filter(f=>f.entryId===entryId)),removedAt:instant(at)}]};
}
export function restoreEntry(idea:Idea,entryId:string):Idea{
 const removed=idea.removedEntries?.find(r=>r.entry.id===entryId);if(!removed)throw Error('Removed entry not found');
 if(isCancelled(idea)||removed.direction!==idea.direction)throw Error('Restore is unavailable after cancellation or a direction change of the idea.');
 if(idea.entries.some(e=>e.id===entryId)||removed.followUps.some(f=>idea.followUps.some(current=>current.id===f.id)))throw Error('This entry or a linked event is already present.');
 if(removed.entry.at<idea.at||!idea.months.includes(journalMonth(removed.entry.at)))throw Error('The original entry no longer fits this idea.');
 const entries=[...idea.entries],followUps=[...idea.followUps];entries.splice(Math.min(removed.entryIndex,entries.length),0,structuredClone(removed.entry));
 removed.followUps.forEach((f,n)=>followUps.splice(Math.min(removed.followUpIndices[n],followUps.length),0,structuredClone(f)));
 return {...idea,entries:entries.sort((a,b)=>a.at.localeCompare(b.at)),followUps:followUps.sort((a,b)=>a.at.localeCompare(b.at)),removedEntries:idea.removedEntries!.filter(r=>r.entry.id!==entryId)};
}
export function editFollowUp(idea:Idea,eventId:string,note:string,sourceLanguage:'ru'|'en',images:DemoImage[]):Idea{
 const event=idea.followUps.find(e=>e.id===eventId);if(!event)throw Error('Follow-up not found');
 text(note,'Follow-up text');if(note===event.note&&sourceLanguage===event.sourceLanguage&&sameImages(images,event.images))return idea;
 if(note===event.note&&sourceLanguage===event.sourceLanguage&&sameImages(images,event.images,false))return {...idea,followUps:idea.followUps.map(e=>e.id===eventId?{...e,images:structuredClone(images)}:e)};
 const revision=event.revision??1;
 const updated:FollowUp={...event,note,sourceLanguage,images:structuredClone(images),revision:revision+1,history:[...(event.history??[]),{revision,sourceLanguage:event.sourceLanguage,translation:structuredClone(event.translation),images:structuredClone(event.images),fields:{note:event.note}}]};
 return {...idea,followUps:idea.followUps.map(e=>e.id===eventId?updated:e)};
}

export function validMonth(value:string){return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)&&value>='2000-01'&&value<='2100-12';}
export function monthLabel(month:string){return new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));}
export function shiftMonth(month:string,delta:number){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);}
export function continueIn(idea:Idea,month:string):Idea{
 if(!validMonth(month)||month<idea.originMonth)throw Error('Choose a valid later month.');
 return idea.months.includes(month)?idea:{...idea,months:[...idea.months,month]};
}
export function editTranslation(idea:Idea,targetId:string,fields:Record<string,string>,sourceRevision:number):Idea{
 const target=targetId==='review'?idea.review:targetId===idea.id?idea:[...idea.entries,...idea.followUps].find(x=>x.id===targetId);if(!target)throw Error('Translation target not found.');
 if((target.revision??1)!==sourceRevision)throw Error('Original changed. Review it before attaching a translation.');
 const keys=targetId==='review'?['expected','happened','next']:targetId===idea.id?['title','thought','marketIntent','marketProgress','entryConditions','invalidation']:'pattern' in target?['pattern']:['note'];
 if(Object.keys(fields).some(k=>!keys.includes(k))||!Object.keys(fields).length||Object.values(fields).some(v=>typeof v!=='string'||!v.trim()||v.length>10000))throw Error('Enter supported translation fields (up to 10,000 characters each).');
 const translated={...target,translation:{sourceRevision,targetLanguage:((target.sourceLanguage??'ru')==='ru'?'en':'ru') as 'ru'|'en',revision:(target.translation?.revision??0)+1,fields:{...fields}},translationHistory:[...(target.translationHistory??[]),...(target.translation?[structuredClone(target.translation)]:[])]};
 if(targetId==='review')return {...idea,review:translated as IdeaReview};
 if(targetId===idea.id)return translated as Idea;
 return {...idea,entries:idea.entries.map(e=>e.id===targetId?translated as Entry:e),followUps:idea.followUps.map(f=>f.id===targetId?translated as FollowUp:f)};
}

// A correction updates this close's one current contribution, never a second total.
export function correctCloseEvent(idea:Idea,eventId:string,input:{at:string;resultR:number|null},correctedAt=new Date().toISOString()):Idea{
 const old=idea.followUps.find(f=>f.id===eventId);if(!old||old.change.kind!=='close')throw Error('Close record not found.');
 const entry=idea.entries.find(e=>e.id===old.entryId);if(!entry)throw Error('Active entry not found.');
 const at=instant(input.at);if(at<entry.at)throw Error('A close cannot predate its entry.');
 if(input.resultR!==null&&(!Number.isFinite(input.resultR)||Math.abs(input.resultR)>10000))throw Error('R must be a finite explicitly recorded contribution to the fixed initial 1R.');
 if(at===old.at&&(old.change.resultR??null)===input.resultR)return idea;
 // Read copies carry the derived resultPct (percent.ts); it is never part of the stored record.
 const plain=(c:Change):Change=>{const copy=structuredClone(c);if(copy.kind==='close')delete copy.resultPct;return copy;};
 const next={...old,at,change:{...plain(old.change),resultR:input.resultR},closeHistory:[...(old.closeHistory??[]).map(h=>({...h,change:plain(h.change)})),{correctedAt:instant(correctedAt),at:old.at,change:plain(old.change)}]} as FollowUp;
 let check={...idea,followUps:[] as FollowUp[]};
 for(const event of idea.followUps.filter(f=>f.entryId===entry.id).map(f=>f.id===eventId?next:{...f,change:plain(f.change)}).sort((a,b)=>a.at.localeCompare(b.at)))check=addFollowUp(check,event,event.id);
 return {...idea,followUps:idea.followUps.map(f=>f.id===eventId?next:f)};
}
