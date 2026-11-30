import type {TrackerSnapshot} from '../fx-tracker/analysis';
import type {SharedCalendar} from '../calendar/service.server';
import {isRedNews} from './red-news';
import type {PoiRow} from './price-location';
import {resolveInstrument} from './catalog';
import {localDay,calendarRange} from '../calendar/view';
import {knownScheduleWeeks} from '../calendar/schedule';

// Screening policy, not a forecast or permission to enter. No engine weights change.
export const DAILY_RISK_RULES='daily-news-data-v4';
export const DAILY_RISK_POLICY={horizonHours:72,snapshotMaxAgeSeconds:3600,calendarBasis:'retained-weekly-schedule',checkMaxAgeSeconds:90} as const;
export type DailyRiskEvent={occurrenceId:string;revisionId:string;currency:string;title:string;scheduledAt:string;ambiguous:boolean};
export type DailyRisk={rules:string;assessedAt:string;until:string;state:'skip'|'check-data'|'review';reasons:string[];events:DailyRiskEvent[];eventCount:number;snapshotAt:string|null;flatAt:string;calendarStatus:'current'|'stale'|'missing'|'incomplete'};
type ScheduleWeek={snapshotId:string;fromDate:string;toDate:string;acquiredAt:string;availableAt:string};
type Calendar=Pick<SharedCalendar,'events'|'hasMore'> & {coverage:Pick<SharedCalendar['coverage'],'status'|'acquiredAt'|'availableAt'> & {scheduleWeeks?:ScheduleWeek[]}};
const time=(value:string|null|undefined)=>value?Date.parse(value):NaN;
const supportedCurrencies=new Set(['USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD','CNY']);
export function assessDailyRisk(instrumentId:string,snapshot:TrackerSnapshot,calendar:Calendar,asOf:string,plannedExitAt?:string,poi?:PoiRow):DailyRisk {
 const instrument=resolveInstrument(instrumentId),now=time(asOf),requestedEnd=plannedExitAt?time(plannedExitAt):now+DAILY_RISK_POLICY.horizonHours*3600000;
 if(!instrument||!Number.isFinite(now)||!Number.isFinite(requestedEnd)||requestedEnd<=now)throw Error('Invalid Daily risk window');
 // System 3.0: both trading books are flat Friday 21:00 Warsaw. The local
 // Monday-to-Friday interval contains no Warsaw DST transition.
 const friday=Date.parse(calendarRange(new Date(now),'week').from)+(4*24+21)*3600000;
 const weekend=now>=friday;
 const end=!plannedExitAt&&!weekend?Math.min(requestedEnd,friday):requestedEnd;
 const until=new Date(end).toISOString(),flatAt=new Date(friday).toISOString(),reasons:string[]=[];
 if(weekend)reasons.push('weekend-flat');
 else if(plannedExitAt&&requestedEnd>friday)reasons.push('weekend-hold');
 const currencies=instrument.id==='dxy'?['USD']:instrument.exposures.filter(e=>e.kind==='currency').map(e=>e.target);
 const known=calendar.events.filter(e=>time(e.availableAt)<=now&&time(e.observedAt)<=now);
 const revisions=new Map<string,Calendar['events'][number]>();
 for(const e of known){const old=revisions.get(e.occurrenceId);if(!old||time(e.observedAt)>time(old.observedAt)||(time(e.observedAt)===time(old.observedAt)&&(time(e.availableAt)>time(old.availableAt)||(e.availableAt===old.availableAt&&e.revisionId>old.revisionId))))revisions.set(e.occurrenceId,e);}
 const relevant=[...revisions.values()].filter(e=>currencies.includes(e.currency)&&isRedNews(e));
 const releases=relevant.filter(e=>time(e.providerTimestamp)>=now&&time(e.providerTimestamp)<=end).sort((a,b)=>a.providerTimestamp.localeCompare(b.providerTimestamp)||a.occurrenceId.localeCompare(b.occurrenceId));
 if(releases.length)reasons.push('red-news');
 if(relevant.some(e=>!Number.isFinite(time(e.providerTimestamp))))reasons.push('calendar-time-unknown');

 const market=snapshot.markets.find(m=>m.instrumentId===instrumentId);
 const derived=snapshot.derivedSeries.find(m=>m.instrumentId===instrumentId);
 const quality=market?.quality??derived?.quality;
 const snapshotAt=market?.generatedAt??quality?.referenceAt??poi?.priceAt??null;
 const poiEligible=!!poi&&['current','partial'].includes(poi.state)&&poi.price!==null&&poi.coverage.h4Bars>=15&&poi.coverage.d1Bars>=3;
 if(!(quality?.eligible??poiEligible)||market?.identityValid===false)reasons.push(...(quality?.reasons.length?quality.reasons:['missing-data']));
 // A recent acquisition is independent of D1 coverage/history. Never call it a live quote.
 const age=(now-time(snapshotAt))/1000;
 if(!Number.isFinite(age)||age<0)reasons.push('snapshot-time-unknown');
 else if(age>DAILY_RISK_POLICY.snapshotMaxAgeSeconds)reasons.push('snapshot-old');
 if(market&&(!market.bars[0]||market.bars[0].datetime!==localDay(asOf)))reasons.push('no-forming-snapshot');
 if(derived&&derived.constituentSeriesIds.some(id=>snapshot.markets.find(m=>m.seriesId===id)?.latestBarDate!==localDay(asOf)))reasons.push('no-forming-snapshot');

 const acquired=time(calendar.coverage.acquiredAt),available=time(calendar.coverage.availableAt);
 let calendarStatus:DailyRisk['calendarStatus']='current';
 if(calendar.coverage.status==='missing'||!Number.isFinite(acquired)||!Number.isFinite(available)||acquired>now||available>now)calendarStatus='missing';
 else {
  // A fresh current-week check cannot clear an unseen next week or an unsupported currency.
  const weeks=knownScheduleWeeks(calendar.coverage.scheduleWeeks??[],asOf);
  const startDay=localDay(asOf),endDay=localDay(until);
  let day=startDay,covered=!!currencies.length&&currencies.every(c=>supportedCurrencies.has(c));
  for(let i=0;day<=endDay&&i<94;i++){
   if(!weeks.some(w=>w.fromDate<=day&&day<w.toDate))covered=false;
   day=new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  }
  if(day<=endDay||!covered||calendar.hasMore)calendarStatus=weeks.length&&weeks.every(w=>w.toDate<=startDay)?'stale':'incomplete';
 }
 if(calendarStatus!=='current')reasons.push('calendar-'+calendarStatus);
 const unique=[...new Set(reasons)];
 return {rules:DAILY_RISK_RULES,assessedAt:new Date(now).toISOString(),until,flatAt,state:releases.length||weekend||unique.includes('weekend-hold')?'skip':unique.length?'check-data':'review',reasons:unique,
  events:releases.slice(0,20).map(e=>({occurrenceId:e.occurrenceId,revisionId:e.revisionId,currency:e.currency,title:e.title,scheduledAt:e.providerTimestamp,ambiguous:e.possibleSameReleaseIds.length>0})),eventCount:releases.length,snapshotAt,calendarStatus};
}

export function dailyRiskLabel(risk:DailyRisk|undefined){return risk?.state==='skip'?(risk.events.length?'Skip · red news':'Skip · weekend'):risk?.state==='review'?'No red news':'Check data';}
// Poll failure or a sleeping tab must not leave an old positive screen on display.
export function visibleDailyRisk(risk:DailyRisk|undefined,now:string):DailyRisk|undefined {
 if(!risk)return undefined;
 const current=time(now),age=(current-time(risk.assessedAt))/1000;
 const recent=age>=0&&age<=DAILY_RISK_POLICY.checkMaxAgeSeconds;
 const today=Number.isFinite(current)?localDay(now):null;
 // Daily's badge is for today's Warsaw date. Keep the retained holding-risk
 // window and its future events unchanged for Calendar/Context.
 const events=risk.events.filter(e=>Number.isFinite(time(e.scheduledAt))&&localDay(e.scheduledAt)===today&&(recent||time(e.scheduledAt)>=current));
 const reasons=events.length?risk.reasons:risk.reasons.filter(r=>r!=='red-news');
 if(recent){
  const otherSkip=reasons.includes('weekend-flat')||reasons.includes('weekend-hold');
  const state=risk.state==='skip'&&!events.length&&!otherSkip?(reasons.length?'check-data':'review'):risk.state;
  return {...risk,state,events,eventCount:events.length,reasons};
 }
 return {...risk,state:events.length?'skip':'check-data',events,eventCount:events.length,reasons:[...reasons,'check-expired']};
}
export function dailyRiskReasons(risk:DailyRisk){
 const reasons=new Set(risk.reasons),out:string[]=[];
 if(reasons.has('weekend-flat')||reasons.has('weekend-hold'))out.push('Flat by Friday 21:00 Warsaw');
 if(reasons.has('missing-data')||reasons.has('identity-mismatch'))out.push('Price data unavailable');
 if(reasons.has('insufficient-closed-history'))out.push('Insufficient D1 history');
 if(reasons.has('missing-expected-closed-bar'))out.push('Missing closed D1');
 if(['reference-age-exceeded','snapshot-old','stale-source-fallback'].some(r=>reasons.has(r)))out.push('Refresh prices');
 if(['unknown-reference-time','future-reference-time','snapshot-time-unknown','not-yet-available'].some(r=>reasons.has(r)))out.push('Snapshot time unknown');
 if(reasons.has('dependency-quality-ineligible'))out.push('Check DXY inputs');
 if(reasons.has('no-forming-snapshot'))out.push('No current-day snapshot');
 if(risk.calendarStatus==='stale')out.push('Refresh calendar');
 if(risk.calendarStatus==='missing')out.push('Calendar unavailable');
 if(risk.calendarStatus==='incomplete')out.push('Calendar window incomplete');
 if(reasons.has('calendar-time-unknown'))out.push('Release time unknown');
 if(reasons.has('check-expired'))out.push('Update check unavailable');
 return out;
}
