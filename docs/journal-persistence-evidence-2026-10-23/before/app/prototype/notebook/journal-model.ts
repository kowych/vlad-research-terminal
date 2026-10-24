// Demonstration model only. No API, persistence, provider or production imports.
export type DemoImage = {id:string;name:string;url:string};
export type DailyMode = 'signal'|'no-signal'|'missing-explanation'|'unavailable';
export type DailyEvidence = {fixture:true;state:'available'|'unavailable';signal:string|null;explanation:string|null;asOf:string|null;sourceId:string|null;reason:string|null};
export const PATTERNS=['Flag','BnR','TPF'] as const;
export type StandardPattern=typeof PATTERNS[number];
export type Pattern={kind:'standard';code:StandardPattern}|{kind:'custom';name:string};
export const DEMO_ACCOUNTS=[{id:'demo-prop',label:'Prop demo',type:'prop',riskUnit:'percent'},{id:'demo-personal',label:'Personal demo',type:'personal',riskUnit:'USD'}] as const;
export type Risk={unit:'percent'|'USD';value:number};
export function standardPattern(code:StandardPattern):Pattern{return {kind:'standard',code};}
export function customPattern(name:string):Pattern{return {kind:'custom',name};}
export function patternName(pattern:Pattern):string{return pattern.kind==='standard'?pattern.code:pattern.name;}
export function patternInput(value:Pattern):Pattern{
 if(value?.kind==='standard'&&PATTERNS.includes(value.code))return {...value};
 if(value?.kind==='custom'&&typeof value.name==='string'&&value.name.trim()&&value.name.length<=300)return {...value};
 throw Error('Choose a standard pattern or enter a custom name (up to 300 characters).');
}
export function riskInput(accountId:string,risk:Risk|null):Risk|null{
 const account=DEMO_ACCOUNTS.find(a=>a.id===accountId);if(!account)throw Error('Choose an account for this entry.');
 if(risk===null)return null;
 if(risk.unit!==account.riskUnit||!Number.isFinite(risk.value)||risk.value<=0||(risk.unit==='percent'&&risk.value>100))throw Error('Enter positive risk in the selected account’s unit; percent cannot exceed 100.');
 return {...risk};
}
export type Translation={sourceRevision:number;targetLanguage:'ru'|'en';demo:true;fields:Record<string,string>};
export type AuthorVersion={revision?:number;sourceLanguage?:'ru'|'en';translation?:Translation};
export type Entry=AuthorVersion&{history?:TextRevision[];accountId:string;risk:Risk|null;id:string;ideaId:string;at:string;recordedAt:string;pattern:Pattern;price:number;initialStop:number;initialTargets:number[];daily:DailyEvidence;images:DemoImage[]};
export type Change={kind:'note'}|{kind:'stop';value:number}|{kind:'targets';values:number[]}|{kind:'close';percent:number;price:number;reason:'manual'|'target'|'stop-loss'}|{kind:'cancel'}|{kind:'idea-level';value:number};
export type TextRevision=AuthorVersion&{images?:DemoImage[];fields:Record<string,string>};
export type FollowUp=AuthorVersion&{history?:TextRevision[];id:string;ideaId:string;entryId:string|null;at:string;note:string;images:DemoImage[];change:Change};
export type Idea=AuthorVersion&{history?:IdeaRevision[];id:string;originMonth:string;months:string[];title:string;direction:'LONG'|'SHORT';at:string;thought:string;entryConditions:string;invalidation:string;invalidationLevel:number|null;images:DemoImage[];entries:Entry[];followUps:FollowUp[]};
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
 return record.translation.fields[key]!==undefined?{text:record.translation.fields[key],lang:requested,status:'demo' as const}:{text:null,lang:requested,status:'missing' as const};
}
export function sameAuthorFields(a:Record<string,string>,b:Record<string,string>){return Object.keys({...a,...b}).every(key=>a[key]===b[key]);}
export function captureDaily(at:string,mode:DailyMode):DailyEvidence{
 const asOf='2026-10-22T09:00:00.000Z';
 if(mode==='unavailable'||instant(at)<asOf)return {fixture:true,state:'unavailable',signal:null,explanation:null,asOf:null,sourceId:null,reason:mode==='unavailable'?'No saved Daily snapshot in this fixture.':'No historical Daily snapshot was saved for this entry time.'};
 return {fixture:true,state:'available',signal:mode==='no-signal'?null:'Long',explanation:mode==='missing-explanation'?null:mode==='no-signal'?'No entry signal was recorded.':'The example waits for a pullback and confirmation.',asOf,sourceId:'demo-daily-22-oct-'+mode,reason:null};
}
function text(value:string,name:string){if(!value?.trim()||value.length>10000)throw Error(name+' is required (maximum 10,000 characters).');return value;}
export function isCancelled(idea:Idea){return idea.followUps.some(e=>e.change.kind==='cancel');}
export function ideaLevel(idea:Idea,at='9999-12-31T00:00:00.000Z'){
 const changes=idea.followUps.filter(e=>e.at<=at&&e.change.kind==='idea-level').sort((a,b)=>a.at.localeCompare(b.at));
 const last=changes.at(-1);return last?.change.kind==='idea-level'?last.change.value:idea.invalidationLevel;
}
export function createIdea(input:Omit<Idea,'id'|'months'|'entries'|'followUps'>,id:string):Idea{
 if(!MONTHS.some(m=>m.id===input.originMonth)||!['LONG','SHORT'].includes(input.direction))throw Error('Choose a valid month and direction.');
 const at=instant(input.at);if(journalMonth(at)!==input.originMonth)throw Error('The idea date must belong to its original month in Europe/Warsaw.');
 return {...input,revision:input.revision??1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation??preparedTranslation(input as unknown as Record<string,unknown>,1),id,at,title:text(input.title,'Title'),thought:text(input.thought,'Thought'),entryConditions:text(input.entryConditions,'Entry conditions'),invalidation:text(input.invalidation,'Cancellation conditions'),invalidationLevel:input.invalidationLevel===null?null:numberPrice(input.invalidationLevel),months:[input.originMonth],entries:[],followUps:[],images:structuredClone(input.images)};
}
export function execution(entry:Entry,followUps:FollowUp[]){
 let stop=entry.initialStop,goals=[...entry.initialTargets],closed=0;
 for(const event of [...followUps].filter(e=>e.entryId===entry.id).sort((a,b)=>a.at.localeCompare(b.at))){
  if(event.change.kind==='stop')stop=event.change.value;
  if(event.change.kind==='targets')goals=[...event.change.values];
  if(event.change.kind==='close')closed+=event.change.percent;
 }
 return {stop,targets:goals,closed:Math.round(closed*1e6)/1e6,remaining:Math.round((100-closed)*1e6)/1e6};
}
export function addEntry(idea:Idea,input:Omit<Entry,'id'|'ideaId'|'daily'|'recordedAt'>,mode:DailyMode,id:string):Idea{
 if(isCancelled(idea))throw Error('This idea was cancelled before entry. No trade was created.');
 const at=instant(input.at);if(at<idea.at)throw Error('An entry cannot predate its idea.');
 if(idea.entries.some(e=>e.at>at))throw Error('Record attempts in chronological order; do not insert an earlier attempt ahead of the original.');
 const pattern=patternInput(input.pattern),risk=riskInput(input.accountId,input.risk);
 const price=numberPrice(input.price),stop=numberPrice(input.initialStop);
 if(!input.initialTargets.length||input.initialTargets.length>10)throw Error('Record at least one target.');
 input.initialTargets.forEach(numberPrice);

 const entry:Entry={...structuredClone(input),id,ideaId:idea.id,revision:1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation??preparedTranslation({sourceLanguage:input.sourceLanguage,pattern:pattern.kind==='custom'?pattern.name:''},1),pattern,risk,at,price,initialStop:stop,daily:captureDaily(at,mode),recordedAt:new Date().toISOString()};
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
  numberPrice(change.price);if(!Number.isFinite(change.percent)||change.percent<=0||change.percent>execution(entry!,idea.followUps).remaining)throw Error('Closing percentage exceeds the remaining original size.');
 }
 const event:FollowUp={...structuredClone(input),id,ideaId:idea.id,revision:1,sourceLanguage:input.sourceLanguage??'ru',translation:input.translation??preparedTranslation(input as unknown as Record<string,unknown>,1),at,note:text(input.note,'Follow-up text')};
 return {...idea,followUps:[...idea.followUps,event].sort((a,b)=>a.at.localeCompare(b.at))};
}
export function editIdea(idea:Idea,input:Pick<Idea,'title'|'at'|'thought'|'entryConditions'|'invalidation'|'direction'|'invalidationLevel'|'images'|'sourceLanguage'>):Idea{
 const checked=createIdea({...idea,...input},idea.id);
 const earliest=[...idea.entries,...idea.followUps].map(x=>x.at).sort()[0];
 if(earliest&&checked.at>earliest)throw Error('The idea time cannot move after its first entry or follow-up.');
 if(idea.entries.length&&(checked.direction!==idea.direction||checked.invalidationLevel!==idea.invalidationLevel))throw Error('After entry, record direction/level changes as dated follow-ups.');
 const authored=(i:typeof input)=>({title:i.title,thought:i.thought,entryConditions:i.entryConditions,invalidation:i.invalidation,sourceLanguage:i.sourceLanguage??'ru'});
 if(sameAuthorFields(authored(idea),authored(input))&&idea.at===checked.at&&idea.direction===input.direction&&idea.invalidationLevel===input.invalidationLevel&&JSON.stringify(idea.images)===JSON.stringify(input.images))return idea;
 const revision=idea.revision??1;
 const original:IdeaRevision={revision,sourceLanguage:idea.sourceLanguage,translation:structuredClone(idea.translation),at:idea.at,title:idea.title,thought:idea.thought,entryConditions:idea.entryConditions,invalidation:idea.invalidation,direction:idea.direction,invalidationLevel:idea.invalidationLevel,images:structuredClone(idea.images)};
 return {...idea,...input,at:checked.at,title:checked.title,thought:checked.thought,entryConditions:checked.entryConditions,invalidation:checked.invalidation,images:structuredClone(input.images),revision:revision+1,history:[...(idea.history??[]),original]};
}
export function editPattern(idea:Idea,entryId:string,pattern:Pattern,sourceLanguage:'ru'|'en'):Idea{
 const entry=idea.entries.find(e=>e.id===entryId);if(!entry)throw Error('Entry not found');
 const next=patternInput(pattern);if(JSON.stringify(next)===JSON.stringify(entry.pattern)&&sourceLanguage===entry.sourceLanguage)return idea;
 const revision=entry.revision??1;
 const updated:Entry={...entry,pattern:next,sourceLanguage,revision:revision+1,history:[...(entry.history??[]),{revision,sourceLanguage:entry.sourceLanguage,translation:structuredClone(entry.translation),fields:{pattern:patternName(entry.pattern)}}]};
 return {...idea,entries:idea.entries.map(e=>e.id===entryId?updated:e)};
}
export function editFollowUp(idea:Idea,eventId:string,note:string,sourceLanguage:'ru'|'en',images:DemoImage[]):Idea{
 const event=idea.followUps.find(e=>e.id===eventId);if(!event)throw Error('Follow-up not found');
 text(note,'Follow-up text');if(note===event.note&&sourceLanguage===event.sourceLanguage&&JSON.stringify(images)===JSON.stringify(event.images))return idea;
 const revision=event.revision??1;
 const updated:FollowUp={...event,note,sourceLanguage,images:structuredClone(images),revision:revision+1,history:[...(event.history??[]),{revision,sourceLanguage:event.sourceLanguage,translation:structuredClone(event.translation),images:structuredClone(event.images),fields:{note:event.note}}]};
 return {...idea,followUps:idea.followUps.map(e=>e.id===eventId?updated:e)};
}
export const DEMO_AUTHORS:{sourceLanguage:'ru';fields:Record<string,string>;translated:Record<string,string>}[]=[
 {sourceLanguage:'ru' as const,fields:{title:'EURUSD: возврат к 1.08000',thought:'Демонстрация. Жду pullback к 1.08000; уверенность умеренная. Flag / BnR / TPF — варианты подтверждения, не обещание результата.\nНе вхожу без подтверждения.',entryConditions:'Retest 1.08000 и подтверждение структуры. Сохраняю риск отдельно от объёма.',invalidation:'Отмена ниже 1.07500; stop-loss входа может отличаться.'},translated:{title:'EURUSD: a return to 1.08000',thought:'Demonstration. I am waiting for a pullback to 1.08000; confidence is moderate. Flag / BnR / TPF are possible confirmations, not a promise of an outcome.\nI do not enter without confirmation.',entryConditions:'A retest of 1.08000 and structural confirmation. I keep risk separate from volume.',invalidation:'Cancel below 1.07500; the entry stop-loss may differ.'}},
 {sourceLanguage:'ru' as const,fields:{pattern:'Возврат к зоне после sweep 1.08000'},translated:{pattern:'Return to the zone after a sweep of 1.08000'}},
 {sourceLanguage:'ru' as const,fields:{note:'Демонстрационный разбор: закрыл 40% первоначального объёма Entry 2 на 1.09000. Уверенность не повысилась; это не доказательство преимущества.'},translated:{note:'Demonstration review: I closed 40% of the original volume of Entry 2 at 1.09000. My confidence did not increase; this is not evidence of an edge.'}}
];
export function preparedTranslation(input:Record<string,unknown>,revision:number):Translation|undefined{
 const example=DEMO_AUTHORS.find(x=>x.sourceLanguage===(input.sourceLanguage??'ru')&&Object.entries(x.fields).every(([key,value])=>input[key]===value));
 return example?{sourceRevision:revision,targetLanguage:'en',demo:true,fields:{...example.translated}}:undefined;
}
export function continueIn(idea:Idea,month:string):Idea{
 if(!MONTHS.some(m=>m.id===month)||month<idea.originMonth)throw Error('Choose a later supported month.');
 return idea.months.includes(month)?idea:{...idea,months:[...idea.months,month]};
}
export function demoChart(name='Chart study'):DemoImage{
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="430" viewBox="0 0 900 430"><rect width="900" height="430" fill="#263b31"/><g stroke="#74836b" opacity=".3"><path d="M30 90H870M30 160H870M30 230H870M30 300H870"/></g><rect x="30" y="235" width="840" height="30" fill="#a9ba89" opacity=".13"/><path d="M30 258H870" stroke="#c6d1a5" stroke-dasharray="5 7"/><g fill="#b9cdb7" stroke="#b9cdb7">${[310,300,315,275,255,265,235,225,245,217,185,200,171,156,180,145,130,147,105,85].map((v,i)=>`<path d="M${45+i*41} ${v-15}V${v+30}"/><rect x="${39+i*41}" y="${v}" width="12" height="16"/>`).join('')}</g><text x="30" y="38" fill="#d8e2ce" font-family="monospace" font-size="13">SCHEMATIC / DEMO CHART · NO MARKET DATA</text><text x="30" y="397" fill="#d8e2ce" font-family="monospace" font-size="12">Illustration only · not a broker statement or real trade</text></svg>`;
 return {id:'demo-chart-'+name.replace(/\W/g,''),name:name+'.svg',url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)};
}
export function seedIdeas():Idea[]{
 let first=createIdea({originMonth:'2026-10',sourceLanguage:'ru',title:'Возврат к зоне и повторный вход',direction:'LONG',at:'2026-10-21T08:00:00Z',thought:'Демонстрационная запись: жду возврат к отмеченной области. Не хочу догонять первое движение.\nЕсли первый вход закроется по стопу, вернусь к исходной мысли и проверю, сохранились ли условия.',entryConditions:'Возврат к зоне и подтверждение Flag, BnR или TPF. Самого касания недостаточно.',invalidation:'Отмена идеи при потере отмеченного уровня. Стоп отдельного входа записываю независимо.',invalidationLevel:1.075,images:[demoChart('Original context'),demoChart('Area of interest')]},'demo-pullback');
 first.translation={sourceRevision:1,targetLanguage:'en',demo:true,fields:{title:'A return to the zone and a second entry',thought:'Demonstration record: I am waiting for a return to the marked area. I do not want to chase the first move.\nIf the first entry stops out, I will revisit the original thought and check whether the conditions still hold.',entryConditions:'A return to the zone and confirmation with Flag, BnR or TPF. A touch alone is not enough.',invalidation:'Cancel the idea if the marked level is lost. Record each entry stop independently.'}};
 first=addEntry(first,{at:'2026-10-22T09:30:00Z',pattern:standardPattern('Flag'),accountId:'demo-prop',risk:{unit:'percent',value:0.5},price:1.080,initialStop:1.075,initialTargets:[1.088,1.096],images:[demoChart('First entry')]},'signal','demo-entry-1');
 first=addFollowUp(first,{at:'2026-10-22T10:00:00Z',entryId:'demo-entry-1',sourceLanguage:'ru',translation:{sourceRevision:1,targetLanguage:'en',demo:true,fields:{note:'The first attempt stopped. This closes the entry, not the identity or history of the idea.'}},note:'Первый вход закрылся по стопу. Это закрывает вход, но сохраняет идею и её историю.',images:[],change:{kind:'close',percent:100,price:1.075,reason:'stop-loss'}},'demo-exit-1');
 first=addEntry(first,{at:'2026-10-22T10:30:00Z',pattern:standardPattern('BnR'),accountId:'demo-personal',risk:{unit:'USD',value:50},price:1.081,initialStop:1.077,initialTargets:[1.09,1.096],images:[]},'missing-explanation','demo-entry-2');
 first=addFollowUp(first,{at:'2026-10-22T11:00:00Z',entryId:'demo-entry-2',sourceLanguage:'ru',translation:{sourceRevision:1,targetLanguage:'en',demo:true,fields:{note:'A partial execution is recorded separately. The initial targets and stop remain unchanged.'}},note:'Частичное закрытие записано отдельно. Первоначальные цели и стоп сохраняются.',images:[demoChart('Partial close')],change:{kind:'close',percent:40,price:1.09,reason:'target'}},'demo-partial');
 first=addFollowUp(first,{at:'2026-10-22T11:10:00Z',entryId:'demo-entry-2',sourceLanguage:'ru',translation:{sourceRevision:1,targetLanguage:'en',demo:true,fields:{note:'A manual stop adjustment, preserved as a dated event. No rule for repeat-entry stops is inferred.'}},note:'Ручной перенос стопа записан отдельным событием. Правило для повторного входа не предполагается.',images:[],change:{kind:'stop',value:1.081}},'demo-stop');
 first=addEntry(first,{at:'2026-10-22T12:00:00Z',pattern:customPattern('Возврат к зоне после sweep 1.08000'),accountId:'demo-prop',risk:{unit:'percent',value:0.25},sourceLanguage:'ru',price:1.082,initialStop:1.078,initialTargets:[1.092],images:[]},'signal','demo-custom-entry');
 first=addFollowUp(first,{at:'2026-10-22T12:30:00Z',entryId:'demo-entry-2',sourceLanguage:'ru',note:DEMO_AUTHORS[2].fields.note!,images:[],change:{kind:'note'}},'demo-reflection');
 first=continueIn(first,'2026-11');
 let cancelled=createIdea({originMonth:'2026-10',sourceLanguage:'en',translation:{sourceRevision:1,targetLanguage:'ru',demo:true,fields:{title:'Сетап, который не стал сделкой',thought:'Этот пример не выполнил условия входа. Наблюдение — не исполнение.',entryConditions:'Чистый ретест с подтверждением. При отсутствии условий не записывать вход.',invalidation:'Отменить при смене контекста до подтверждения.'}},title:'The setup that never became a trade',direction:'SHORT',at:'2026-10-19T09:00:00Z',thought:'This sample never met its entry conditions. An observation is not an execution.',entryConditions:'A clean retest with confirmation. Do not record an entry if the conditions are absent.',invalidation:'Cancel if the context changes before confirmation.',invalidationLevel:null,images:[]},'demo-cancelled');
 cancelled=addFollowUp(cancelled,{at:'2026-10-20T08:00:00Z',entryId:null,sourceLanguage:'en',note:'The conditions changed before entry. No trade, stop-loss or loss is recorded.',images:[],change:{kind:'cancel'}},'demo-cancel-event');
 return [first,cancelled];
}
