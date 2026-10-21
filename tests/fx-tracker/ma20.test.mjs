import assert from 'node:assert/strict';import {test} from 'node:test';import {calculateTracker} from '../../lib/fx-tracker/calculations.js';
const day=86400000,start=Date.parse('2026-09-01T00:00Z');
const bars=Array.from({length:28},(_,i)=>({datetime:new Date(start+i*day).toISOString().slice(0,10),open:99+i,high:102+i,low:98+i,close:100+i})).filter(b=>![0,6].includes(new Date(b.datetime+'T00:00Z').getUTCDay())).reverse();
const run=(rows,now='2026-10-02T12:00:00Z',collected)=>calculateTracker({pairs:{'EUR/USD':rows},...(collected?{pairAcquiredAt:{'EUR/USD':collected}}:{})},now).cards.find(c=>c.pair==='EUR/USD');
test('MA20 is absent until exactly twenty closed daily observations exist',()=>{
 for(const n of [10,15,19]){const a=run(bars.slice(0,n));assert.equal(a.metrics.ma20,null);assert.equal(a.metrics.ma20Dist,null);}
 const a=run(bars.slice(0,20));assert.equal(a.metrics.ma20,bars.slice(0,20).reduce((sum,b)=>sum+b.close,0)/20);
});
test('Warsaw midnight cannot close the UTC-labelled D1 or include a future daily label',()=>{
 const rows=[{datetime:'2026-10-02',open:100,high:1000,low:90,close:999},{datetime:'2026-10-01',open:100,high:101,low:99,close:100},...bars];
 const a=run(rows,'2026-10-01T22:30:00Z');assert.equal(a.latest.date,'2026-10-01');assert.equal(a.isLive,true);assert.equal(a.metrics.ma20,run(bars).metrics.ma20);
});
test('a cached forming D1 stays provisional after midnight until a later source acquisition',()=>{
 const rows=[{datetime:'2026-10-01',open:100,high:1000,low:90,close:999},...bars];
 const a=run(rows,'2026-10-02T01:00:00Z','2026-10-01T23:00:00Z');assert.equal(a.isLive,true);assert.equal(a.metrics.ma20,run(bars).metrics.ma20);
 const final=run(rows,'2026-10-02T01:00:00Z','2026-10-02T00:30:00Z');assert.equal(final.isLive,false);assert.notEqual(final.metrics.ma20,a.metrics.ma20);
});
