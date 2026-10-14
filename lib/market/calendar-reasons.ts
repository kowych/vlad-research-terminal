import type {SharedCalendar} from '../calendar/service.server';
import {resolveInstrument} from './catalog';
export const CALENDAR_REASON_RULES='ff-calendar-reasons-v1';
export type CalendarReason={occurrenceId:string;revisionId:string;resultId:string|null;forecastRevisionId:string|null;currency:string;impact:string;title:string;scheduledAt:string;status:'upcoming'|'reported'|'result-unavailable';actual:string|null;forecast:string|null;forecastQuality:'schedule'|'pre-schedule'|'reported';sourceUrl:string;relevance:string;ambiguous:boolean};
export type CalendarReasons={rules:string;items:CalendarReason[];coverage:'available'|'stale'|'missing'|'truncated';truncated:boolean};
// Display-only evidence. No direction, numeric surprise or volatility inference.
export function selectCalendarReasons(instrumentId:string,calendar:SharedCalendar,asOf:string):CalendarReasons {
 const instrument=resolveInstrument(instrumentId);const time=Date.parse(asOf);
 if(!instrument||!Number.isFinite(time))throw Error('Invalid calendar reason selection');
 const currencies=instrument.id==='dxy'?['USD']:instrument.exposures.filter(e=>e.kind==='currency').map(e=>e.target);
 const unique=new Map<string,SharedCalendar['events'][number]>();
 for(const e of calendar.events){const scheduled=Date.parse(e.providerTimestamp);
  if(!currencies.includes(e.currency)||!['High','Medium'].includes(e.impact)||!Number.isFinite(scheduled)||Math.abs(scheduled-time)>86400000||Date.parse(e.availableAt)>time||Date.parse(e.observedAt)>time)continue;
  const old=unique.get(e.occurrenceId);if(!old||e.availableAt>old.availableAt||(e.availableAt===old.availableAt&&e.revisionId>old.revisionId))unique.set(e.occurrenceId,e);
 }
 const selected=[...unique.values()].sort((a,b)=>(a.impact==='High'?0:1)-(b.impact==='High'?0:1)||Math.abs(Date.parse(a.providerTimestamp)-time)-Math.abs(Date.parse(b.providerTimestamp)-time)||a.occurrenceId.localeCompare(b.occurrenceId));
 const items=selected.slice(0,3).map(e=>({occurrenceId:e.occurrenceId,revisionId:e.revisionId,resultId:e.result?.id??null,forecastRevisionId:e.result?.forecastRevisionId??null,currency:e.currency,impact:e.impact,title:e.title,scheduledAt:e.providerTimestamp,status:e.result?'reported' as const:Date.parse(e.providerTimestamp)<time?'result-unavailable' as const:'upcoming' as const,actual:e.actual,forecast:e.forecast,forecastQuality:e.result?(e.result.forecastRevisionId?'pre-schedule' as const:'reported' as const):'schedule' as const,sourceUrl:e.result?.sourceUrl??e.sourceUrl,relevance:instrument.id==='dxy'?'USD basket':`${e.currency} exposure`,ambiguous:e.possibleSameReleaseIds.length>0}));
 const truncated=selected.length>3||calendar.hasMore;
 const coverage=calendar.coverage.status==='missing'?'missing':calendar.hasMore?'truncated':(calendar.coverage.sourceAgeSeconds??Infinity)>21600?'stale':'available';
 return {rules:CALENDAR_REASON_RULES,items,coverage,truncated};
}
export function calendarReasonText(reason:CalendarReason){
 const time=new Date(reason.scheduledAt).toLocaleString('en-GB',{timeZone:'Europe/Warsaw',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const result=reason.status==='upcoming'?'Scheduled risk':reason.status==='reported'?`Actual ${reason.actual??'—'} · ${reason.forecastQuality==='reported'?'Reported forecast':'Forecast'} ${reason.forecast??'—'}`:'Result unavailable';
 return `${reason.currency} · ${reason.impact.toLowerCase()} impact · ${time} Warsaw (estimated) · ${result}${reason.ambiguous?' · Possible reschedule':''}`;
}
