import type {SharedCalendar} from '../calendar/service.server';
import {CALENDAR_ZONE,calendarRange,localDay} from '../calendar/view';
import {resolveInstrument} from '../market/catalog';

export type DailyCalendar=Pick<SharedCalendar,'asOf'|'events'|'hasMore'|'coverage'>;
export type DailyCalendarEvent=DailyCalendar['events'][number];
export type DailyReminder={at:string;currency:string;day:'Today'|'Tomorrow';events:DailyCalendarEvent[]};

export function dailyCalendarResponse(value:unknown):DailyCalendar{
 const data=value as DailyCalendar;
 if(!data||!Number.isFinite(Date.parse(data.asOf))||!Array.isArray(data.events)||typeof data.hasMore!=='boolean'||!Array.isArray(data.coverage?.scheduleWeeks)
  ||data.events.some(e=>!e||typeof e.occurrenceId!=='string'||typeof e.title!=='string'||typeof e.currency!=='string'||!['High','Medium','Low','Holiday'].includes(e.impact)||!Number.isFinite(Date.parse(e.providerTimestamp))))throw Error('Saved calendar unavailable');
 return data;
}

// Informational presentation of the latest shared saved calendar, not Daily risk.
// Every High event qualifies; the CPI family is used only for display grouping.
export function dailyReminders(events:DailyCalendarEvent[],instrumentId:string,now:string):DailyReminder[]{
 const currencies=resolveInstrument(instrumentId)?.exposures.filter(e=>e.kind==='currency').map(e=>e.target)??[];
 const today=localDay(now),tomorrow=localDay(calendarRange(new Date(now),'day').to),time=Date.parse(now),seen=new Set<string>(),groups=new Map<string,DailyReminder>();
 for(const event of events){
  const at=Date.parse(event.providerTimestamp);
  if(event.impact!=='High'||!currencies.includes(event.currency)||at<=time||seen.has(event.occurrenceId))continue;
  const day=localDay(event.providerTimestamp);if(day!==today&&day!==tomorrow)continue;
  seen.add(event.occurrenceId);
  const family=/^(?:Core\s+)?CPI\b/i.test(event.title)?'cpi':event.occurrenceId,key=JSON.stringify([at,event.currency,family]);
  const group=groups.get(key)??{at:new Date(at).toISOString(),currency:event.currency,day:day===today?'Today':'Tomorrow',events:[]};
  group.events.push(event);groups.set(key,group);
 }
 const core=(e:DailyCalendarEvent)=>Number(/^Core\s+CPI\b/i.test(e.title));
 for(const group of groups.values())group.events.sort((a,b)=>core(a)-core(b)||a.title.localeCompare(b.title)||a.occurrenceId.localeCompare(b.occurrenceId));
 return [...groups.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.currency.localeCompare(b.currency)||a.events[0].title.localeCompare(b.events[0].title));
}
export function dailyReminderTime(at:string){return new Intl.DateTimeFormat('en-GB',{timeZone:CALENDAR_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));}

// One board timer removes a release at its exact scheduled instant and advances
// civil-day labels at Warsaw midnight, including 23/25-hour DST days.
export function nextDailyCalendarChange(events:DailyCalendarEvent[],now:string){
 let next=Date.parse(calendarRange(new Date(now),'day').to);const time=Date.parse(now);
 for(const event of events){const at=Date.parse(event.providerTimestamp);if(event.impact==='High'&&at>time&&at<next)next=at;}
 return next;
}
