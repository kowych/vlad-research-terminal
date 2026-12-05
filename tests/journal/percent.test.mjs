import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {sizeAt,closePct,withPercent,percentLabel}=await import(moduleUrl(new URL('../../lib/journal/percent.ts',import.meta.url)));
const m=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url)));
const sizes=[{accountId:'prop',from:'2026-10-01',usd:10000},{accountId:'prop',from:'2026-11-15',usd:20000},{accountId:'personal',from:'2026-01-01',usd:5000}];
const entry=(at,accountId='prop',risk={unit:'USD',value:100})=>({id:'e',at,accountId,risk});
test('the size in force on the entry Warsaw day applies; none before the first size',()=>{
 assert.equal(sizeAt(sizes,'prop','2026-09-30T21:59:00Z'),null);
 assert.equal(sizeAt(sizes,'prop','2026-09-30T22:00:00Z'),10000,'00:00 on 1 Oct in Warsaw');
 assert.equal(sizeAt(sizes,'prop','2026-11-15T10:00:00Z'),20000);
 assert.equal(sizeAt(sizes,'personal','2026-11-15T10:00:00Z'),5000);
 assert.equal(sizeAt(sizes,undefined,'2026-11-15T10:00:00Z'),null);
});
test('% = R × USD risk ÷ size; unknown when R, risk or size is missing, never guessed',()=>{
 assert.equal(closePct(1.5,entry('2026-10-05T10:00:00Z'),sizes),1.5);
 assert.equal(closePct(-1,entry('2026-11-20T10:00:00Z'),sizes),-0.5);
 assert.equal(closePct(0,entry('2026-10-05T10:00:00Z'),sizes),0);
 for(const [r,e] of [[null,entry('2026-10-05T10:00:00Z')],[1,entry('2026-09-01T10:00:00Z')],[1,{...entry('2026-10-05T10:00:00Z'),risk:null}],[1,undefined]])assert.equal(closePct(r,e,sizes),null);
});
test('withPercent copies; the stored idea keeps R only',()=>{
 const idea={entries:[entry('2026-10-05T10:00:00Z')],followUps:[{entryId:'e',change:{kind:'close',percent:100,resultR:2},closeHistory:[{change:{kind:'close',percent:100,resultR:1}}]}]};
 const before=JSON.stringify(idea),view=withPercent(idea,sizes);
 assert.equal(JSON.stringify(idea),before);assert.equal(view.followUps[0].change.resultPct,2);assert.equal(view.followUps[0].closeHistory[0].change.resultPct,1);
});
test('labels round to 0.01 and use a true minus',()=>{
 assert.deepEqual([2.775,-0.5,0,1.005e-7].map(percentLabel),['+2.78%','−0.5%','0%','0%']);
});
test('a close shown with % can still be corrected; the correction stores R only',()=>{
 let idea=m.createIdea({originMonth:'2026-10',sourceLanguage:'en',title:'Idea',direction:'LONG',at:'2026-10-01T08:00:00Z',thought:'Thought',entryConditions:'Retest',invalidation:'Below',invalidationLevel:null,images:[]},'idea');
 idea=m.addEntry(idea,{at:'2026-10-02T08:00:00Z',sourceLanguage:'en',accountId:'prop',risk:{unit:'USD',value:100},pattern:m.customPattern('Flag'),price:1.08,initialStop:1.075,initialTargets:[1.09],images:[]},'unavailable','e');
 for(const [id,at,resultR] of [['c1','2026-10-03T08:00:00Z',1],['c2','2026-10-04T08:00:00Z',null]])idea=m.addFollowUp(idea,{at,sourceLanguage:'en',entryId:'e',note:'Close',images:[],change:{kind:'close',percent:50,price:1.09,reason:'manual',resultR}},id);
 const shown=withPercent(idea,sizes),fixed=m.correctCloseEvent(shown,'c2',{at:'2026-10-04T08:00:00Z',resultR:0.5});
 assert.equal(fixed.followUps.find(f=>f.id==='c2').change.resultR,0.5);
 assert.equal(JSON.stringify(fixed.followUps.filter(f=>f.id==='c2')).includes('resultPct'),false);
 assert.equal(withPercent(m.correctCloseEvent(idea,'c2',{at:'2026-10-04T08:00:00Z',resultR:0.5}),sizes).followUps.find(f=>f.id==='c2').change.resultPct,0.5);
});
