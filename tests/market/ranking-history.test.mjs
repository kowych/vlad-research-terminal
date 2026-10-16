import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {historyGap}=await import(moduleUrl(new URL('../../lib/research/ranking-history.ts',import.meta.url)));
const series=(frequency='monthly',count=13)=>({frequency,points:Array.from({length:count},(_,i)=>({period:new Date(Date.UTC(2023,(frequency==='quarterly'?3:1)*i,1)).toISOString().slice(0,10),unit:'percent'}))});
test('history readiness needs a full year and contiguous native references',()=>{
 assert.equal(historyGap(series()),null);assert.equal(historyGap(series('quarterly',5)),null);
 assert.match(historyGap(series('monthly',12)),/Less than/);
 const gap=series();gap.points.splice(6,1);gap.points.unshift({period:'2022-12-01',unit:'percent'});assert.match(historyGap(gap),/gaps/);
 assert.match(historyGap(series('quarterly',4)),/Less than/);assert.match(historyGap(series('monthly',0)),/No saved/);
});
test('historical base changes and uncontracted policy step continuity cannot pass silently',()=>{
 const s=series();s.points[0].unit='different native base';assert.match(historyGap(s),/units differ/);
 assert.match(historyGap(series('daily',100)),/continuity requires review/);
});
