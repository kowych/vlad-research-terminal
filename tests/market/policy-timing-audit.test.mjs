import {test} from 'node:test';
import assert from 'node:assert/strict';
import {timingCases,verifyTimingReview} from '../../lib/research/policy-timing-audit.mjs';
function fixture(){
 const facts=(now,before)=>({USD:{now:{value:now},before:{value:before}}});
 const a={now:{cutoff:'2024-01-18',past:'2023-07-18',facts:facts(1,0)},prior:{cutoff:'2023-07-18',past:'2023-01-18',facts:facts(0,0)}};
 const b={now:{cutoff:'2024-01-31',past:'2023-07-31',facts:facts(2,0)},prior:{cutoff:'2023-07-31',past:'2023-01-31',facts:facts(0,0)}};
 const row={entry:'2024-02-01',scope:'pair',unit:'JPY/USD',rule:'gap-change',horizon:1,direction:1,signedLogReturnPct:1};
 const input={rates:{USD:[{id:'old',date:'2024-01-18',value:1},{id:'new',date:'2024-01-26',value:2}]}};
 const cases=timingCases(input,{rows:[row],decisions:{'2024-02-01:lag14':a}},{rows:[{...row,direction:-1,signedLogReturnPct:-1}],decisions:{'2024-02-01:lag1':b}});
 const review={events:cases.events.map(e=>({...e,announcedDate:'2024-01-25',announcementSource:'https://www.federalreserve.gov/newsevents/pressreleases/example.htm'}))};
 return {cases,review};
}
test('lag disagreement is tied to a real transition and its original observation IDs',()=>{
 const {cases,review}=fixture();assert.equal(cases.changes.length,1);assert.equal(cases.events.length,1);assert.equal(cases.events[0].pointId,'new');assert.equal(cases.events[0].oldRate,1);assert.equal(verifyTimingReview(cases,review).verified,1);
});
test('missing, duplicated and incorrectly valued annotations cannot certify coverage',()=>{
 const {cases,review}=fixture();assert.throws(()=>verifyTimingReview(cases,{events:[]}),/coverage/);
 assert.throws(()=>verifyTimingReview(cases,{events:[...review.events,...review.events]}),/coverage/);
 review.events[0].newRate=99;assert.throws(()=>verifyTimingReview(cases,review),/Unbound/);
});
test('future announcements and unofficial evidence cannot pass',()=>{
 const {cases,review}=fixture();review.events[0].announcedDate='2024-02-01';assert.throws(()=>verifyTimingReview(cases,review),/future/);
 review.events[0].announcedDate='2024-01-25';review.events[0].announcementSource='https://example.com';assert.throws(()=>verifyTimingReview(cases,review),/Unofficial/);
});
test('an effect cannot use a policy before its effective/announcement date',()=>{
 const {cases,review}=fixture();cases.effects[0].high='2024-01-24';assert.throws(()=>verifyTimingReview(cases,review),/not available/);
});
