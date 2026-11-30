import type {Idea} from './model';
// Presentation only: validators and server version checks remain authoritative.
export function journalFormIssue(message:string,idea:Idea|undefined,entryId:string|undefined,locale:'en'|'ru'){
 const time=new Map<string,{at:string|undefined;after:boolean;kind:string}>([
  ['A follow-up cannot predate its idea.',{at:idea?.at,after:true,kind:'update'}],
  ['A follow-up cannot predate its entry.',{at:idea?.entries.find(e=>e.id===entryId)?.at,after:true,kind:'update'}],
  ['An entry cannot predate its idea.',{at:idea?.at,after:true,kind:'entry'}],
  ['The idea time cannot move after its first entry or follow-up.',{at:idea?[...idea.entries,...idea.followUps].map(x=>x.at).sort()[0]:undefined,after:false,kind:'idea'}],
 ]).get(message);
 if(time?.at){const date=new Intl.DateTimeFormat(locale==='ru'?'ru-RU':'en-GB',{timeZone:'Europe/Warsaw',dateStyle:'long',timeStyle:'short'}).format(new Date(time.at));return {field:'at',message:locale==='ru'?`${time.kind==='update'?'Время обновления':time.kind==='entry'?'Время входа':'Время идеи'} не соответствует хронологии записи. Укажите ${date} или ${time.after?'позже':'раньше'} (Варшава).`:`The ${time.kind} time conflicts with the record chronology. Choose ${date} or ${time.after?'later':'earlier'} (Warsaw).`};}
 const field:Record<string,string>={'R must be a finite explicitly recorded contribution to the fixed initial 1R.':'resultR','Expected RR must be a positive finite number.':'expectedRR','What happened is required (maximum 10,000 characters).':'happened','What happened is required (up to 10000 characters).':'happened','Closing percentage exceeds the remaining original size.':'percent','Record at least one target.':'targets','Record target prices.':'targets','Choose an entry belonging to this idea.':'entryId','Choose the entry affected by this execution change.':'entryId'};
 return {field:field[message],message};
}
