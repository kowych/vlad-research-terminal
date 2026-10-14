import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {calendarRange,localDay,impactLevel,calendarDayClosed}=await loadModule('../../lib/calendar/view.ts');
test('Warsaw whole day includes elapsed events and DST 23/25-hour days',()=>{
 for(const [date,hours] of [['2026-03-29T12:00:00Z',23],['2026-10-25T12:00:00Z',25]]){
  const r=calendarRange(new Date(date),'day');assert.equal((Date.parse(r.to)-Date.parse(r.from))/3600000,hours);
 }
 assert.equal(localDay('2026-10-04T22:30:00Z'),'2026-10-05');
});
test('week starts Monday; month uses civil month; medium is two dots',()=>{
 const week=calendarRange(new Date('2026-10-07T12:00:00Z'),'week');
 assert.equal(week.from,'2026-10-04T22:00:00.000Z');assert.equal(week.to,'2026-10-11T22:00:00.000Z');
 const month=calendarRange(new Date('2026-10-07T12:00:00Z'),'month');assert.equal(month.to,'2026-10-31T23:00:00.000Z');
 assert.equal(impactLevel('Medium'),2);assert.equal(impactLevel('High'),3);
});

test('only Wednesday is open; past and future days are folded',()=>{
 const now=new Date('2026-10-14T12:00:00Z');
 for(const day of ['2026-10-12','2026-10-13','2026-10-15','2026-10-16'])assert.equal(calendarDayClosed(day,now),true);
 assert.equal(calendarDayClosed('2026-10-14',now),false);
});
test('today follows Warsaw civil dates across midnight, DST and month end',()=>{
 for(const [now,yesterday,today,tomorrow] of [
  ['2026-10-13T22:30:00Z','2026-10-13','2026-10-14','2026-10-15'],
  ['2026-10-24T22:30:00Z','2026-10-24','2026-10-25','2026-10-26'],
  ['2026-10-31T23:30:00Z','2026-10-31','2026-11-01','2026-11-02']
 ]){assert.equal(calendarDayClosed(yesterday,now),true);assert.equal(calendarDayClosed(today,now),false);assert.equal(calendarDayClosed(tomorrow,now),true);}
});
test('manual expansion/collapse overrides the default',()=>{
 assert.equal(calendarDayClosed('2026-10-13','2026-10-14T12:00:00Z',false),false);
 assert.equal(calendarDayClosed('2026-10-14','2026-10-14T12:00:00Z',true),true);
});
