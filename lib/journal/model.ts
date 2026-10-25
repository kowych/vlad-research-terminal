// Shared journal contract. Pure functions; no storage, acquisition or generated translation.
export type DemoImage = {id:string;name:string;url:string};
export type DailyMode = 'signal'|'no-signal'|'missing-explanation'|'unavailable';
export type DailyEvidence = {fixture?:true;publishedAt?:string|null;capturedAt?:string;state:'available'|'unavailable';signal:string|null;explanation:string|null;asOf:string|null;sourceId:string|null;reason:string|null};
export const PATTERNS=['Flag','BnR','TPF'] as const;
export type StandardPattern=typeof PATTERNS[number];
export type Pattern={kind:'standard';code:StandardPattern}|{kind:'custom';name:string};
export const DEMO_ACCOUNTS=[{id:'prop',label:'Prop',type:'prop',riskUnit:'USD'},{id:'personal',label:'Personal',type:'personal',riskUnit:'USD'}] as const;
export type Risk={unit:'USD';value:number};
export function standardPattern(code:StandardPattern):Pattern{return {kind:'standard',code};}
export function customPattern(name:string):Pattern{return {kind:'custom',name};}
export function patternName(pattern:Pattern):string{return pattern.kind==='standard'?pattern.code:pattern.name;}
export function samePattern(a:Pattern,b:Pattern){return a.kind===b.kind&&patternName(a)===patternName(b);}
export function sameImages(a:DemoImage[],b:DemoImage[]){return a.length===b.length&&a.every((v,i)=>v.id===b[i].id&&v.name===b[i].name&&v.url===b[i].url);}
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
export type Entry=AuthorVersion&{history?:TextRevision[];accountId?:string;risk?:Risk|null;riskR?:number|null;id:string;ideaId:string;at:string;recordedAt:string;pattern:Pattern;price:number;initialStop:number;initialTargets:number[];daily:DailyEvidence;images:DemoImage[]};
export type Change={kind:'note'}|{kind:'stop';value:number}|{kind:'targets';values:number[]}|{kind:'close';percent:number;price:number;reason:'manual'|'target'|'stop-loss';resultR?:number|null}|{kind:'cancel'}|{kind:'idea-level';value:number};
export type TextRevision=AuthorVersion&{images?:DemoImage[];fields:Record<string,string>};
export type FollowUp=AuthorVersion&{history?:TextRevision[];id:string;ideaId:string;entryId:string|null;at:string;note:string;images:DemoImage[];change:Change};
export type Idea=AuthorVersion&{history?:IdeaRevision[];isPublic?:boolean;id:string;originMonth:string;months:string[];title:string;direction:'LONG'|'SHORT';at:string;thought:string;entryConditions:string;invalidation:string;invalidationLevel:number|null;images:DemoImage[];entries:Entry[];followUps:FollowUp[]};
export type IdeaRevision=AuthorVersion&{revision:number;at:string;title:string;thought:string;entryConditions:string;invalidation:string;direction:Idea['direction'];invalidationLevel:number|null;images:DemoImage[]};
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
export function isCancelled(idea:Idea){return idea.followUps.some(e=>e.change.kind==='cancel');}
export function ideaLevel(idea:Idea,at='9999-12-31T00:00:00.000Z'){
 const changes=idea.followUps.filter(e=>e.at<=at&&e.change.kind==='idea-level').sort((a,b)=>a.at.localeCompare(b.at));
 const last=changes.at(-1);return last?.change.kind==='idea-level'?last.change.value:idea.invalidationLevel;
}
function optionalIdeaText(value:string){if(typeof value!=='string'||value.length>10000)throw Error('Use up to 10,000 characters.');return value;}
export function createIdea(input:Omit<Idea,'id'|'months'|'entries'|'followUps'>,id:string):Idea{
 if(!validMonth(input.originMonth)||!['LONG','SHORT'].includes(input.direction))throw Error('Choose a valid month and direction.');
 const at=instant(input.at);if(journalMonth(at)!==input.originMonth)throw Error('The idea date must belong to its original month in Europe/Warsaw.');
 return {...input,revision:input.revision??1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation,id,at,title:text(input.title,'Title'),thought:text(input.thought,'Thought'),entryConditions:optionalIdeaText(input.entryConditions),invalidation:optionalIdeaText(input.invalidation),invalidationLevel:input.invalidationLevel===null?null:numberPrice(input.invalidationLevel),months:[input.originMonth],entries:[],followUps:[],images:structuredClone(input.images)};
}
export function execution(entry:Entry,followUps:FollowUp[]){
 let stop=entry.initialStop,goals=[...entry.initialTargets],closed=0;
 for(const event of [...followUps].filter(e=>e.entryId===entry.id).sort((a,b)=>a.at.localeCompare(b.at))){
  if(event.change.kind==='stop')stop=event.change.value;
  if(event.change.kind==='targets')goals=[...event.change.values];
  if(event.change.kind==='close')closed+=event.change.percent;
 }
 const closes=followUps.filter(e=>e.entryId===entry.id&&e.change.kind==='close');const resultR=closes.length&&(entry.risk?.value||entry.riskR===1)&&closes.every(e=>e.change.kind==='close'&&typeof e.change.resultR==='number')?closes.reduce((n,e)=>n+(e.change.kind==='close'?e.change.resultR??0:0),0):null;
 return {resultR,stop,targets:goals,closed:Math.round(closed*1e6)/1e6,remaining:Math.round((100-closed)*1e6)/1e6};
}
export function addEntry(idea:Idea,input:Omit<Entry,'id'|'ideaId'|'daily'|'recordedAt'>,mode:DailyMode,id:string):Idea{
 if(isCancelled(idea))throw Error('This idea was cancelled before entry. No trade was created.');
 const at=instant(input.at);if(at<idea.at)throw Error('An entry cannot predate its idea.');
 if(idea.entries.some(e=>e.at>at))throw Error('Record attempts in chronological order; do not insert an earlier attempt ahead of the original.');
 const pattern=patternInput(input.pattern),risk=riskInput(input.accountId,input.risk);
 const price=numberPrice(input.price),stop=numberPrice(input.initialStop);
 if(!input.initialTargets.length||input.initialTargets.length>10)throw Error('Record at least one target.');
 input.initialTargets.forEach(numberPrice);

 const entry:Entry={...structuredClone(input),id,ideaId:idea.id,revision:1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation,pattern,risk,at,price,initialStop:stop,daily:captureDaily(at,mode),recordedAt:new Date().toISOString()};
 return {...idea,entries:[...idea.entries,entry]};
}
export function addFollowUp(idea:Idea,input:Omit<FollowUp,'id'|'ideaId'>,id:string):Idea{
 const at=instant(input.at);if(at<idea.at)throw Error('A follow-up cannot predate its idea.');
 const entry=input.entryId?idea.entries.find(e=>e.id===input.entryId):undefined;
 if(input.entryId&&!entry)throw Error('Choose an entry belonging to this idea.');
 if(entry&&at<entry.at)throw Error('A follow-up cannot predate its entry.');
 const change=input.change;
 if(['stop','targets','close'].includes(change.kind)&&!entry)throw Error('Choose the entry affected by this execution change.');
 if(change.kind==='cancel'&&(idea.entries.length||isCancelled(idea)))throw Error('Cancellation before entry applies only to an idea without entries. It is not a stop-loss.');
 if(isCancelled(idea)&&change.kind!=='note')throw Error('This idea is already cancelled; only a reflection can be added.');
 if(change.kind==='idea-level')numberPrice(change.value);
 if(change.kind==='stop')numberPrice(change.value);
 if(change.kind==='targets'){if(!change.values.length||change.values.length>10)throw Error('Record target prices.');change.values.forEach(numberPrice);}
 if(entry&&['stop','targets','close'].includes(change.kind)&&execution(entry,idea.followUps.filter(e=>e.at<=at)).remaining<=0)throw Error('This entry was already fully closed at this time.');
 if(change.kind==='close'){
  if(change.resultR!=null&&(!Number.isFinite(change.resultR)||Math.abs(change.resultR)>10000||!entry?.risk?.value))throw Error('R requires a known initial planned USD risk and a finite explicitly recorded contribution.');
  numberPrice(change.price);if(!Number.isFinite(change.percent)||change.percent<=0||change.percent>execution(entry!,idea.followUps).remaining)throw Error('Closing percentage exceeds the remaining original size.');
 }
 const event:FollowUp={...structuredClone(input),id,ideaId:idea.id,revision:1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation,at,note:text(input.note,'Follow-up text')};
 return {...idea,followUps:[...idea.followUps,event].sort((a,b)=>a.at.localeCompare(b.at))};
}
export function editIdea(idea:Idea,input:Pick<Idea,'title'|'at'|'thought'|'entryConditions'|'invalidation'|'direction'|'invalidationLevel'|'images'|'sourceLanguage'>):Idea{
 const checked=createIdea({...idea,...input},idea.id);
 const earliest=[...idea.entries,...idea.followUps].map(x=>x.at).sort()[0];
 if(earliest&&checked.at>earliest)throw Error('The idea time cannot move after its first entry or follow-up.');
 if(idea.entries.length&&(checked.direction!==idea.direction||checked.invalidationLevel!==idea.invalidationLevel))throw Error('After entry, record direction/level changes as dated follow-ups.');
 const authored=(i:typeof input)=>({title:i.title,thought:i.thought,entryConditions:i.entryConditions,invalidation:i.invalidation,sourceLanguage:i.sourceLanguage??'ru'});
 if(sameAuthorFields(authored(idea),authored(input))&&idea.at===checked.at&&idea.direction===input.direction&&idea.invalidationLevel===input.invalidationLevel&&sameImages(idea.images,input.images))return idea;
 const revision=idea.revision??1;
 const original:IdeaRevision={revision,sourceLanguage:idea.sourceLanguage,translation:structuredClone(idea.translation),at:idea.at,title:idea.title,thought:idea.thought,entryConditions:idea.entryConditions,invalidation:idea.invalidation,direction:idea.direction,invalidationLevel:idea.invalidationLevel,images:structuredClone(idea.images)};
 return {...idea,...input,at:checked.at,title:checked.title,thought:checked.thought,entryConditions:checked.entryConditions,invalidation:checked.invalidation,images:structuredClone(input.images),revision:revision+1,history:[...(idea.history??[]),original]};
}
export function editPattern(idea:Idea,entryId:string,pattern:Pattern,sourceLanguage:'ru'|'en'):Idea{
 const entry=idea.entries.find(e=>e.id===entryId);if(!entry)throw Error('Entry not found');
 const next=patternInput(pattern);if(samePattern(next,entry.pattern)&&sourceLanguage===entry.sourceLanguage)return idea;
 const revision=entry.revision??1;
 const updated:Entry={...entry,pattern:next,sourceLanguage,revision:revision+1,history:[...(entry.history??[]),{revision,sourceLanguage:entry.sourceLanguage,translation:structuredClone(entry.translation),fields:{pattern:patternName(entry.pattern)}}]};
 return {...idea,entries:idea.entries.map(e=>e.id===entryId?updated:e)};
}
export function editFollowUp(idea:Idea,eventId:string,note:string,sourceLanguage:'ru'|'en',images:DemoImage[]):Idea{
 const event=idea.followUps.find(e=>e.id===eventId);if(!event)throw Error('Follow-up not found');
 text(note,'Follow-up text');if(note===event.note&&sourceLanguage===event.sourceLanguage&&sameImages(images,event.images))return idea;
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
 const target=targetId===idea.id?idea:[...idea.entries,...idea.followUps].find(x=>x.id===targetId);if(!target)throw Error('Translation target not found.');
 if((target.revision??1)!==sourceRevision)throw Error('Original changed. Review it before attaching a translation.');
 const keys=targetId===idea.id?['title','thought','entryConditions','invalidation']:'pattern' in target?['pattern']:['note'];
 if(Object.keys(fields).some(k=>!keys.includes(k))||!Object.keys(fields).length||Object.values(fields).some(v=>typeof v!=='string'||!v.trim()||v.length>10000))throw Error('Enter supported translation fields (up to 10,000 characters each).');
 const translated={...target,translation:{sourceRevision,targetLanguage:((target.sourceLanguage??'ru')==='ru'?'en':'ru') as 'ru'|'en',revision:(target.translation?.revision??0)+1,fields:{...fields}},translationHistory:[...(target.translationHistory??[]),...(target.translation?[structuredClone(target.translation)]:[])]};
 if(targetId===idea.id)return translated as Idea;
 return {...idea,entries:idea.entries.map(e=>e.id===targetId?translated as Entry:e),followUps:idea.followUps.map(f=>f.id===targetId?translated as FollowUp:f)};
}
