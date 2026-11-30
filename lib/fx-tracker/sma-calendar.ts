// Frozen, explicitly complete session evidence. No holiday inference from absent
// prices, weekday fallback, network access, timers or automatic calendar updates.
export type SmaCalendar={version:'sma-calendar-v1';id:string;instrumentId:string;symbol:string;timeZone:string;knownAt:string;reference:string;from:string;through:string;days:{date:string;segments:{start:string;end:string}[]}[]};
export type SmaSlot={start:string;end:string};
const DAY=86400000,H4=14400000,ms=Date.parse,iso=(t:number)=>new Date(t).toISOString();
const day=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(ms(value))&&iso(ms(value)).slice(0,10)===value;
export const calendarIdentity=(c:SmaCalendar)=>[c.version,c.id,c.instrumentId,c.symbol,c.timeZone,c.knownAt,c.reference,c.from,c.through,c.days.map(d=>[d.date,d.segments.map(s=>[s.start,s.end])])];
function localDate(at:number,format:Intl.DateTimeFormat){const p=Object.fromEntries(format.formatToParts(new Date(at)).map(p=>[p.type,p.value]));return p.year+'-'+p.month+'-'+p.day;}
export function calendarSlots(calendar:SmaCalendar,tf:'H4'|'D1',at:string):SmaSlot[]{
 if(calendar?.version!=='sma-calendar-v1'||!calendar.id||!calendar.instrumentId||!calendar.symbol||!/^https:\/\//.test(calendar.reference)||!day(calendar.from)||!day(calendar.through)||!Number.isFinite(ms(at))||!Number.isFinite(ms(calendar.knownAt))||ms(calendar.knownAt)>ms(at))throw Error('Session calendar identity/known-at evidence missing');
 const format=new Intl.DateTimeFormat('en-CA',{timeZone:calendar.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 const date=localDate(ms(at),format),length=(ms(calendar.through)-ms(calendar.from))/DAY+1;
 // An overnight session may already trade today under tomorrow's trade date.
 // A last-day snapshot cannot certify that the next such session is absent.
 const nextDate=iso(ms(date)+DAY).slice(0,10);
 if(length<1||length>64||calendar.days.length!==length||date<calendar.from||nextDate>calendar.through)throw Error('Session calendar coverage missing');
 const out:SmaSlot[]=[];let last=-Infinity;
 calendar.days.forEach((entry,i)=>{
  if(entry.date!==iso(ms(calendar.from)+i*DAY).slice(0,10)||!Array.isArray(entry.segments))throw Error('Session calendar date missing');
  for(const segment of entry.segments){const a=ms(segment.start),b=ms(segment.end);if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a||a<last||b-a>DAY||localDate(b-1,format)!==entry.date)throw Error('Session interval invalid');last=b;}
  if(!entry.segments.length)return; // An explicit closed session, not an inferred gap.
  if(tf==='D1'){out.push({start:iso(ms(entry.segments[0].start)),end:iso(ms(entry.segments.at(-1)!.end))});return;}
  for(const s of entry.segments)for(let start=ms(s.start);start<ms(s.end);start+=H4)out.push({start:iso(start),end:iso(Math.min(start+H4,ms(s.end)))});
 });
 return out;
}
export function expectedCalendarClose(calendar:SmaCalendar,tf:'H4'|'D1',at:string){return calendarSlots(calendar,tf,at).filter(s=>ms(s.end)<=ms(at)).at(-1)?.end??null;}
