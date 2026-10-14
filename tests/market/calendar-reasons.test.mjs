import test from 'node:test';
import assert from 'node:assert/strict';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {selectCalendarReasons,calendarReasonText}=await loadModule('../../lib/market/calendar-reasons.ts');
const now='2026-10-06T12:00:00Z';
const event=(id,currency='USD',extra={})=>({occurrenceId:id,revisionId:`rev-${id}`,currency,impact:'High',title:'CPI',providerTimestamp:'2026-10-06T13:00:00Z',availableAt:'2026-10-06T10:00:00Z',observedAt:'2026-10-06T10:00:00Z',forecast:'2.5%',actual:null,result:null,sourceUrl:'https://www.forexfactory.com/calendar',possibleSameReleaseIds:[],...extra});
const calendar=(events,extra={})=>({events,hasMore:false,coverage:{status:'partial',sourceAgeSeconds:100},...extra});
test('FX exposures, USD-only DXY and commodity quote currency exclude unrelated releases',()=>{
 const c=calendar([event('usd'),event('eur','EUR'),event('cad','CAD')]);
 assert.deepEqual(selectCalendarReasons('eur-usd',c,now).items.map(e=>e.currency),['EUR','USD']);
 assert.deepEqual(selectCalendarReasons('dxy',c,now).items.map(e=>e.currency),['USD']);
 assert.deepEqual(selectCalendarReasons('xau-usd',c,now).items.map(e=>e.currency),['USD']);
});
test('known revisions only; nearest +/-24h, medium/high; unique occurrence and priority cap',()=>{
 const c=calendar([event('old','USD',{providerTimestamp:'2026-10-05T11:59:59Z'}),event('far','USD',{providerTimestamp:'2026-10-07T12:00:01Z'}),event('low','USD',{impact:'Low'}),event('future','USD',{availableAt:'2026-10-06T12:00:01Z'}),event('observed','USD',{observedAt:'2026-10-06T12:00:01Z'}),event('a'),event('a'),event('b'),event('c'),event('d','USD',{impact:'Medium'})]);
 const out=selectCalendarReasons('eur-usd',c,now);assert.deepEqual(out.items.map(e=>e.occurrenceId),['a','b','c']);assert.equal(out.truncated,true);
});
test('scheduled, elapsed-without-result and result facts preserve revision/baseline quality',()=>{
 const e=event('usd');const initial=selectCalendarReasons('eur-usd',calendar([e]),now);assert.equal(initial.items[0].status,'upcoming');
 const elapsed=selectCalendarReasons('eur-usd',calendar([e]),'2026-10-06T14:00:00Z');assert.equal(elapsed.items[0].status,'result-unavailable');
 const released=selectCalendarReasons('eur-usd',calendar([{...e,actual:'2.6%',result:{id:'result1',forecastRevisionId:'baseline',sourceUrl:'https://www.forexfactory.com/calendar#detail=1'}}]),'2026-10-06T14:00:00Z');
 assert.equal(released.items[0].resultId,'result1');assert.equal(released.items[0].forecastQuality,'pre-schedule');assert.match(calendarReasonText(released.items[0]),/Actual 2.6% · Forecast 2.5%/);
 const reported=selectCalendarReasons('eur-usd',calendar([{...e,actual:'2.6%',result:{id:'r',forecastRevisionId:null}}]),now);assert.match(calendarReasonText(reported.items[0]),/Reported forecast/);
 assert.equal(initial.items[0].actual,null,'Original selection unchanged');assert.match(calendarReasonText(initial.items[0]),/Warsaw \(estimated\)/);
});
test('coverage missing/stale/truncated never claims no risk; ambiguity stays explicit',()=>{
 assert.equal(selectCalendarReasons('eur-usd',calendar([],{coverage:{status:'missing'}}),now).coverage,'missing');
 assert.equal(selectCalendarReasons('eur-usd',calendar([],{coverage:{status:'partial',sourceAgeSeconds:21601}}),now).coverage,'stale');
 assert.equal(selectCalendarReasons('eur-usd',calendar([],{hasMore:true}),now).coverage,'truncated');
 const reason=selectCalendarReasons('eur-usd',calendar([event('ambiguous','USD',{possibleSameReleaseIds:['another']})]),now).items[0];assert.match(calendarReasonText(reason),/Possible reschedule/);
});
