import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {executeCandidate,generateCandidates,weekdayGap,calendarGrid,pairedSummary,studyBars} from '../../lib/research/poi-bias-study.mjs';
const {detectPoi,eligiblePoiBar}=await import(moduleUrl(new URL('../../lib/market/price-location.ts',import.meta.url)));
const H4=14400000,DAY=86400000,t=Date.parse('2025-01-06T00:00Z'),iso=t=>new Date(t).toISOString();
const config={start:'2025-01-01',end:'2025-12-31',targetR:2,maxHoldCalendarDays:20,families:['H4-FVG','D1-swing-rejection'],delayBars:[0,1],costScenariosR:[0,.1],primaryCostR:.1,bootstrap:{minimumDays:168,blockCalendarDays:56,replicates:50,seed:1}};
const bar=(i,o,h,l,c,width=H4)=>({id:String(i),inputId:'i'+i,start:iso(t+i*width),end:iso(t+(i+1)*width),availableAt:iso(t+(i+1)*width),t:t+i*width,e:t+(i+1)*width,open:o,high:h,low:l,close:c});
const setup=(extra={})=>({entryIndex:0,entry:10,stop:9,dir:1,confirmedAt:iso(t),limit:false,signalAt:iso(t),...extra});
test('stop/target ambiguity produces bounds, not an invented winning path',()=>{
 const r=executeCandidate(setup(),[bar(0,10,13,8,11)],config);
 assert.equal(r.lowR,-1);assert.equal(r.highR,2);assert(r.ambiguous);
});
test('intrabar limit fill cannot assume an earlier target happened after entry',()=>{
 const h=[bar(0,11,13,9.5,10),bar(1,10,10.5,8,9)];
 const r=executeCandidate(setup({limit:true}),h,config);
 assert.equal(r.lowR,-1);assert.equal(r.highR,2);assert(r.ambiguous);
});
test('opening stop gap slips and opening target gap is capped at limit target',()=>{
 const a=executeCandidate(setup(),[bar(0,10,11,9.5,10),bar(1,8,9,7,8)],config);assert.equal(a.lowR,-2);
 const b=executeCandidate(setup(),[bar(0,10,11,9.5,10),bar(1,15,16,14,15)],config);assert.equal(b.lowR,2);
});
test('missing weekday execution bar is unknown and weekend closure is allowed',()=>{
 assert(weekdayGap(t,t+H4));assert(!weekdayGap(Date.parse('2025-01-11T00:00Z'),Date.parse('2025-01-13T00:00Z')));
 const r=executeCandidate(setup(),[bar(0,10,11,9.5,10),bar(2,10,13,9.5,12)],config);assert.equal(r.status,'execution-gap');assert.equal(r.lowR,null);
});
test('a first touch before delayed availability is consumed, not deferred',()=>{
 const s=setup({limit:true}),h=[bar(0,11,11.5,9.5,10)];
 assert.equal(executeCandidate(s,h,config,1).status,'missed-before-available');
});
test('D1 swing requires its right closed day; failed first raid cannot be retried',()=>{
 const d=[bar(0,10,12,8,10,DAY),bar(1,10,15,5,10,DAY),bar(2,10,13,7,10,DAY)];
 const h=[bar(17,10,12,8,10),bar(18,10,16,8,16),bar(19,16,16.5,8,14),bar(20,14,15,8,10)];
 const generated=generateCandidates(h,d,detectPoi,config);
 assert(!generated.candidates.some(s=>s.family==='D1-swing-rejection'&&s.dir===-1));
});
test('FVG formation matches production, retains sources and uses first touch only',()=>{
 const h=[bar(0,10,12,8,11),bar(1,11,15,10,14),bar(2,15,18,14,17),bar(3,17,18,13,15),bar(4,15,17,13,16)];
 const a=generateCandidates(h,[],detectPoi,config).candidates;
 assert.equal(a.length,1);assert.equal(a[0].entryIndex,3);assert.equal(a[0].entry,14);assert.equal(a[0].stop,8);assert.equal(a[0].formationIds.length,3);
 const future=[...h,bar(5,16,100,1,10)];
 assert.deepEqual(generateCandidates(future,[],detectPoi,config).candidates[0],a[0]);
});
test('quarantined candles cannot create formations or execution profits',()=>{
 const h=[bar(0,10,12,8,11),{...bar(1,11,15,10,14),suspect:true},bar(2,15,18,14,17),bar(3,17,18,13,15)];
 assert.equal(generateCandidates(h,[],detectPoi,config).candidates.length,0);
 const r=executeCandidate(setup(),[{...bar(0,10,13,9.5,12),suspect:true}],config);assert.equal(r.status,'source-anomaly');
});
test('calendar comparison includes Sunday FX entries and rejected trades stay zero',()=>{
 assert(calendarGrid('2025-01-05','2025-01-06').includes('2025-01-05'));
 const rows=[{id:'a',pair:'AUD/NZD',pointId:'a',confirmedAt:iso(t),family:'H4-FVG',delay:0,bias:-1,aligned:false,execution:{status:'known',entryAt:'2025-01-05T20:00:00Z',exitAt:'2025-01-06T04:00:00Z',lowR:-1,highR:-1,ambiguous:false}},{id:'b',pair:'AUD/NZD',pointId:'b',confirmedAt:iso(t),family:'H4-FVG',delay:0,bias:1,aligned:true,execution:{status:'known',entryAt:'2025-01-06T04:00:00Z',exitAt:'2025-01-06T08:00:00Z',lowR:2,highR:2,ambiguous:false}}];
 const s=pairedSummary(rows,config)[0].costs.find(r=>r.costR===.1);
 assert.equal(s.baseline.n,2);assert.equal(s.aligned.n,1);assert.ok(Math.abs(s.pairedDeltaRPerDay-1.1/365)<1e-12);
});
test('raw acquisition timestamps remain distinct from the reconstructed bar clock',()=>{
 const b=bar(0,10,12,8,11),r={...b,series_slug:'aud-usd.twelvedata.poi.h4.v1',input_id:'x',acquired_at:'2026-10-19T12:00:00Z'};
 const {groups}=studyBars([r],eligiblePoiBar);assert.equal(groups[r.series_slug][0].availableAt,b.end);assert.equal(r.acquired_at,'2026-10-19T12:00:00Z');
});


test('overlapping H4 source intervals fail instead of moving backward in time',()=>{
 const a=bar(0,10,12,8,11),b={...bar(1,11,13,10,12),start:iso(t+3600000),end:iso(t+5*3600000)};
 const raw=[a,b].map((x,i)=>({...x,series_slug:'aud-usd.twelvedata.poi.h4.v1',input_id:'x'+i}));
 assert.throws(()=>studyBars(raw,eligiblePoiBar),/overlapping/);
});

test('source anomaly uses only prior ranges, not later volatility',()=>{
 const raw=[];for(let i=0;i<100;i++){const b=bar(i,10,10.1,9.9,10);raw.push({...b,series_slug:'aud-usd.twelvedata.poi.h4.v1',input_id:'r'+i});}
 const last=raw.at(-1);last.high=100;
 const a=studyBars(raw,eligiblePoiBar).groups[last.series_slug];
 assert(a.at(-1).suspect);assert(!a.at(-2).suspect);
});
