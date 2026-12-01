import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const api=await import(moduleUrl(new URL('../../lib/research/daily-scenario-detectors.ts',import.meta.url)));
const {fxSessionWindow,nextFxSessionLabel}=await import('../../lib/market/fx-session-clock.mjs');
const A=api.CALIBRATION_VARIANTS[0],B=api.CALIBRATION_VARIANTS[1],H4=14400000,t=Date.parse('2026-10-12T00:00:00Z');
const bar=(i,o=100,h=101,l=99,c=100)=>({id:'b'+i,inputId:'input'+i,start:new Date(t+i*H4).toISOString(),end:new Date(t+(i+1)*H4).toISOString(),open:o,high:h,low:l,close:c,availableAt:new Date(t+(i+1)*H4).toISOString(),collectedAt:new Date(t+(i+1)*H4).toISOString()});
function fvg(){const b=Array.from({length:22},(_,i)=>bar(i));b[20]=bar(20,100,104.5,99.5,104);b[21]=bar(21,105,106,103,105);return b;}
const run=(bars,extra={})=>api.detectScenario({instrumentId:'eur-usd',timeframe:'H4',bars,lifecycleBars:bars,priceThrough:bars.at(-1).end,knowledgeCutoff:bars.at(-1).availableAt,variant:A,...extra});
const focus=r=>r.zones.find(z=>z.formation.formedAt===bar(20).start&&z.formation.kind==='fvg-up');
const mirror=b=>({...b,open:300-b.open,high:300-b.low,low:300-b.high,close:300-b.close});
test('fixed calibration candidates, exact FVG boundaries and bullish/bearish symmetry',()=>{
 assert.deepEqual([A.impulseAtr,A.bodyFraction,A.swingAtr,B.impulseAtr,B.bodyFraction,B.swingAtr],[1,.6,1,.75,.5,.75]);
 const up=focus(run(fvg())),down=run(fvg().map(mirror)).zones.find(z=>z.formation.kind==='fvg-down'&&z.formation.formedAt===bar(20).start);
 assert(up&&down);assert.deepEqual([up.formation.low,up.formation.high],[101,103]);assert.deepEqual([down.formation.low,down.formation.high],[197,199]);
 assert.equal(up.formation.movementAtr,down.formation.movementAtr);assert.equal(up.formation.confirmedAt,bar(21).end);assert.equal(up.lifecycle.state,'untouched');
 assert.equal(up.formation.atr,2);assert.equal(up.formation.atrBarIds.length,15);
 const equal=fvg();equal[21]=bar(21,102,106,101,105);assert.equal(focus(run(equal)),undefined);
});
test('B is less restrictive, common IDs do not depend on selected variant',()=>{
 const b=fvg();b[20]=bar(20,100,102,102-1.7/.55,101.7);b[21]=bar(21,102,103,101.2,102);
 assert.equal(focus(run(b)),undefined);assert(focus(run(b,{variant:B})));
 assert.equal(focus(run(fvg())).formation.id,focus(run(fvg(),{variant:B})).formation.id);
});
test('swings use expansion of closed prices, no opposite-swing break, and mirror',()=>{
 const b=Array.from({length:23},(_,i)=>bar(i));b[20]=bar(20,100,101,95,100);b[21]=bar(21,100,102,98,101);b[22]=bar(22,101,103,100,102);
 const up=run(b).zones.find(z=>z.formation.kind==='swing-low'&&z.formation.formedAt===b[20].start);assert(up);assert.equal(up.formation.confirmedAt,b[22].end);assert.equal(up.formation.movementAtr,3.5);
 const down=run(b.map(mirror)).zones.find(z=>z.formation.kind==='swing-high'&&z.formation.formedAt===b[20].start);assert(down);assert.equal(down.formation.movementAtr,up.formation.movementAtr);
 b[19].low=95;assert(!run(b).zones.some(z=>z.formation.kind==='swing-low'&&z.formation.formedAt===b[20].start),'Equal neighbour is not a strict pivot');
});
test('the second closed confirmation is required; a repeat inside that window is not untouched',()=>{
 const b=Array.from({length:23},(_,i)=>bar(i));b[20]=bar(20,100,105,99,100);b[21]=bar(21,100,103,98,99);b[22]=bar(22,99,105,98,99);
 const partial=run(b,{priceThrough:b[22].start});assert(!partial.zones.some(z=>z.formation.kind==='swing-high'&&z.formation.formedAt===b[20].start));
 const p=run(b).zones.find(z=>z.formation.kind==='swing-high'&&z.formation.formedAt===b[20].start);assert(p);assert.equal(p.lifecycle.state,'touched');assert.equal(p.lifecycle.firstObservedTouch.barId,b[22].id);
});
test('first boundary touch, partial fill and full passage consume FVG; a forming bar may only touch',()=>{
 for(const low of [103,102,100]){const b=[...fvg(),bar(22,105,106,low,105)];b[22].collectedAt=new Date(t+22*H4+3600000).toISOString();b[22].availableAt=b[22].collectedAt;
  const p=focus(run(b,{priceThrough:b[22].availableAt}));assert.equal(p.lifecycle.state,'touched');assert.equal(p.lifecycle.firstObservedTouch.barId,b[22].id);
  const mirrored=run(b.map(mirror),{priceThrough:b[22].availableAt}).zones.find(z=>z.formation.kind==='fvg-down'&&z.formation.formedAt===b[20].start);assert.equal(mirrored.lifecycle.state,'touched');
 }
 const b=fvg();b[21].collectedAt=new Date(t+21*H4+3600000).toISOString();b[21].availableAt=b[21].collectedAt;
 assert.equal(focus(run(b,{priceThrough:new Date(t+23*H4).toISOString(),knowledgeCutoff:new Date(t+23*H4).toISOString()})),undefined,'Time cannot finalize forming OHLC');
});
test('missing formation/ATR bars block qualification, lifecycle gaps cannot prove untouched',()=>{
 const b=fvg();assert.equal(focus(run(b.filter((_,i)=>i!==19))),undefined);assert.equal(focus(run(b.filter((_,i)=>i!==10))),undefined);
 const complete=[...b,bar(22,105,107,104,106),bar(23,106,108,105,107)],partial=complete.filter((_,i)=>i!==22);
 const p=focus(run(complete,{lifecycleBars:partial}));assert.equal(p.lifecycle.state,'unknown');assert(p.lifecycle.gaps.length);
 assert.equal(focus(run(complete)).lifecycle.state,'untouched');
});
test('gapping past a level without observed intersection cannot claim untouched or invent a touch',()=>{
 const b=[...fvg(),bar(22,98,100,97,99)],p=focus(run(b));assert.equal(p.lifecycle.state,'unknown');assert.equal(p.lifecycle.firstObservedTouch,null);assert(p.lifecycle.unobservedCrossing);
});
test('future availability and delayed forming acquisitions do not leak into historical knowledge',()=>{
 const b=fvg(),original=structuredClone(b);b[21].availableAt=new Date(t+30*H4).toISOString();
 assert.equal(focus(run(b,{knowledgeCutoff:original[21].end})),undefined);
 const p=focus(run(b));assert(p);assert.equal(p.formation.knownAt,b[21].availableAt);assert.notEqual(p.formation.knownAt,p.formation.confirmedAt);
 const d=[...original,bar(22,105,107,104,106),bar(23,106,108,105,107)];d[22].collectedAt=new Date(t+22*H4+3600000).toISOString();d[22].availableAt=d[23].end;
 assert.equal(focus(run(d)).lifecycle.state,'unknown','Late import cannot cover the unobserved tail');
});
test('source revisions are selected as known, duplicates deduplicate and conflicts fail closed',()=>{
 const b=fvg(),revision={...b[20],id:'correction',close:103.8,availableAt:new Date(t+30*H4).toISOString(),collectedAt:new Date(t+30*H4).toISOString()};
 assert.deepEqual(api.selectScenarioRevisions([...b,b[20]],b.at(-1).end).bars,b);
 const old=focus(run([...b,revision],{priceThrough:b.at(-1).end,knowledgeCutoff:b.at(-1).end})),now=focus(run([...b,revision],{priceThrough:b.at(-1).end,knowledgeCutoff:revision.availableAt}));
 assert.equal(old.formation.sourceRevision,focus(run(b)).formation.sourceRevision);assert.equal(old.formation.id,now.formation.id);assert.notEqual(old.formation.sourceRevision,now.formation.sourceRevision);
 const conflict={...b[20],id:'ambiguous',close:103.8};const bad=run([...b,conflict]);assert.equal(focus(bad),undefined);assert(bad.issues.some(x=>x.startsWith('conflicting-source-row')));
});
test('future candles preserve every confirmed formation and the first observed touch',()=>{
 const b=fvg(),before=run(b),future=[...b,bar(22,105,106,103,105),bar(23,105,110,99,108)],after=run(future);
 for(const z of before.zones)assert.deepEqual(after.zones.find(p=>p.formation.id===z.formation.id)?.formation,z.formation);
 const first=focus(run(future.slice(0,23))).lifecycle.firstObservedTouch;assert.deepEqual(focus(after).lifecycle.firstObservedTouch,first);
 assert.deepEqual(run(future,{priceThrough:b.at(-1).end,knowledgeCutoff:b.at(-1).end}),before,'Later ranges never alter the old price/knowledge slice');
});
test('D1 preserves Sydney boundaries/DST; structure uses two highs/lows, independent of lifecycle',()=>{
 let label='2026-09-14';const d=[];for(let i=0;i<24;i++){const w=fxSessionWindow(label);d.push({...bar(i),id:'d'+i,sessionId:'fx-h4-sydney07-v1',sessionDate:label,start:new Date(w.start).toISOString(),end:new Date(w.end).toISOString(),availableAt:new Date(w.end).toISOString(),collectedAt:new Date(w.end).toISOString()});label=nextFxSessionLabel(label);}
 d[20]={...d[20],open:100,high:104.5,low:99.5,close:104};d[21]={...d[21],open:105,high:106,low:103,close:105};
 const r=api.detectScenario({instrumentId:'eur-usd',timeframe:'D1',bars:d,lifecycleBars:[],priceThrough:d[22].end,knowledgeCutoff:d.at(-1).end,variant:A});
 assert(r.zones.some(z=>z.formation.kind==='fvg-up'));assert(r.zones.every(z=>z.lifecycle.state==='unknown'));
 const mirrored=api.detectScenario({instrumentId:'eur-usd',timeframe:'D1',bars:d.map(mirror),lifecycleBars:[],priceThrough:d[22].end,knowledgeCutoff:d.at(-1).end,variant:A});assert(mirrored.zones.some(z=>z.formation.kind==='fvg-down'));
 const z=(kind,price,i,state='untouched')=>({formation:{id:String(i),kind,low:price,high:price,formedAt:new Date(t+i*H4).toISOString()},lifecycle:{state}});
 assert.equal(api.structuralState([z('swing-high',10,0),z('swing-low',4,1)]).state,'insufficient');
 const up=[z('swing-high',10,0,'touched'),z('swing-low',4,1,'touched'),z('swing-high',12,2),z('swing-low',6,3)];assert.equal(api.structuralState(up).state,'up');up[3].formation.low=4;assert.equal(api.structuralState(up).state,'mixed');
});

test('every successive closed slice preserves formations and any already observed first touch',()=>{
 const bars=[...fvg()];for(let i=22;i<62;i++){const o=105+Math.sin(i)*3,c=105+Math.sin(i+.7)*3;bars.push(bar(i,o,Math.max(o,c)+1,Math.min(o,c)-1,c));}
 let previous=run(bars.slice(0,22));
 for(let n=23;n<=bars.length;n++){
  const next=run(bars.slice(0,n));
  for(const z of previous.zones){const p=next.zones.find(p=>p.formation.id===z.formation.id);assert(p);assert.deepEqual(p.formation,z.formation);if(z.lifecycle.firstObservedTouch)assert.deepEqual(p.lifecycle.firstObservedTouch,z.lifecycle.firstObservedTouch);}
  previous=next;
 }
});

test('quarantined source coverage and invalid rows never authorize untouched claims',()=>{
 const r=run(fvg(),{qualityIssues:['source-quarantine: conflicting rows']});assert.equal(focus(r).lifecycle.state,'unknown');assert(r.issues.includes('source-quarantine: conflicting rows'));
 const bad=fvg();bad[20].high=NaN;const b=run(bad);assert.equal(focus(b),undefined);assert(b.issues.includes('invalid-source-bars'));
 const z=(kind,p,i)=>({formation:{id:String(i),kind,low:p,high:p,formedAt:new Date(t+i*H4).toISOString()},lifecycle:{state:'touched'}});
 assert.equal(api.structuralState([z('swing-high',12,0),z('swing-low',6,1),z('swing-high',10,2),z('swing-low',4,3)]).state,'down');
});
