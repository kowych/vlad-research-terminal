import {calendarRange,localDay} from './view';
export type ScheduleWeek={snapshotId:string;fromDate:string;toDate:string;acquiredAt:string;availableAt:string};
// UI weeks start Monday in Warsaw; FF exports start on the preceding Sunday.
export function currentProviderWeek(now:Date){
 const monday=localDay(calendarRange(now,'week').from);
 return new Date(Date.parse(monday+'T12:00:00Z')-86400000).toISOString().slice(0,10);
}
export function knownScheduleWeeks(weeks:ScheduleWeek[],cutoff:string){
 const now=Date.parse(cutoff);
 return weeks.filter(w=>Number.isFinite(now)&&Number.isFinite(Date.parse(w.acquiredAt))&&Number.isFinite(Date.parse(w.availableAt))&&Date.parse(w.acquiredAt)<=now&&Date.parse(w.availableAt)<=now&&/^\d{4}-\d{2}-\d{2}$/.test(w.fromDate)&&Number.isFinite(Date.parse(w.fromDate))&&new Date(Date.parse(w.fromDate+'T12:00:00Z')).toISOString().slice(0,10)===w.fromDate&&new Date(Date.parse(w.fromDate+'T12:00:00Z')+7*86400000).toISOString().slice(0,10)===w.toDate);
}
export function hasCurrentSchedule(weeks:ScheduleWeek[],cutoff:string){
 return knownScheduleWeeks(weeks,cutoff).some(w=>w.fromDate===currentProviderWeek(new Date(cutoff)));
}
