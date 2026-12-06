import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const m=await import(moduleUrl(new URL('../../lib/journal/model.ts',import.meta.url))),tm=await import(moduleUrl(new URL('../../lib/journal/time-machine.ts',import.meta.url))),d=await import(moduleUrl(new URL('../../lib/journal/deal-line.ts',import.meta.url)));
const entry={sourceLanguage:'en',accountId:'personal',risk:{unit:'USD',value:100},pattern:m.standardPattern('BnR'),images:[]};
const base=m.createIdea({originMonth:'2026-11',title:'Synthetic idea',thought:'Synthetic thought',entryConditions:'',invalidation:'',invalidationLevel:1.66,direction:'SHORT',at:'2026-11-30T15:53:00Z',sourceLanguage:'en',images:[]},'idea');
const fu=(i,id,at,entryId,change)=>m.addFollowUp(i,{entryId,at,sourceLanguage:'en',note:id,images:[],change},id);
let idea=m.addEntry(base,{...entry,at:'2026-11-30T16:29:00Z',price:1.64778,initialStop:1.6518,initialTargets:[1.62]},'unavailable','e1');
idea=fu(idea,'stop','2026-12-01T11:05:00Z','e1',{kind:'stop',value:1.644});
idea=fu(idea,'half','2026-12-01T15:17:00Z','e1',{kind:'close',percent:50,price:1.6384,reason:'manual',resultR:1.05});
idea=fu(idea,'sl','2026-12-02T08:54:00Z','e1',{kind:'close',percent:50,price:1.644,reason:'stop-loss',resultR:0.5});
idea=m.addEntry(idea,{...entry,at:'2026-12-02T16:35:00Z',price:1.6345,initialStop:1.6377,initialTargets:[1.618]},'unavailable','e2');
idea=fu(idea,'full','2026-12-03T12:04:00Z','e2',{kind:'close',percent:100,price:1.6335,reason:'manual',resultR:null});
// Results are shown as % of the account: 100 USD risk on a 10 000 USD account, so 1R reads as 1%.
idea=(await import(moduleUrl(new URL('../../lib/journal/percent.ts',import.meta.url)))).withPercent(idea,[{accountId:'personal',from:'2026-01-01',usd:10000}]);

test('each step shows only what was recorded up to that moment',()=>{
 const steps=tm.timeMachineSteps(idea);
 assert.deepEqual(steps.map(s=>s.id),['idea','e1','stop','half','sl','e2','full']);
 assert.deepEqual(steps.map(s=>s.open.map(o=>o.entry+':'+o.remaining).join(',')),['','1:100','1:100','1:50','','2:100','']);
 assert.deepEqual(steps.map(s=>s.resultR),[null,null,null,1.05,1.55,1.55,1.55]);
 assert.equal(steps.at(-1).missingR,1);
});
test('trade map tags every level with the step it was recorded at',()=>{
 const steps=tm.timeMachineSteps(idea),map=tm.tradeMap(idea,steps);
 assert.deepEqual(map.map(e=>[e.n,e.step,e.price,e.stop]),[[1,1,1.64778,1.6518],[2,5,1.6345,1.6377]]);
 assert.deepEqual(map[0].stops,[{step:2,value:1.644}]);
 assert.deepEqual(map[0].closes.map(c=>[c.step,c.percent,c.resultR]),[[3,50,1.05],[4,50,0.5]]);
 assert.deepEqual(map[1].closes.map(c=>[c.step,c.resultR]),[[6,null]]);
});
test('Now lists open positions first, then watched ideas, never closed ones',()=>{
 const open=m.addEntry(m.createIdea({...base,title:'Open',at:'2026-10-26T10:06:00Z',originMonth:'2026-10'},'open'),{...entry,at:'2026-10-26T16:22:00Z',price:110.54,initialStop:109.53,initialTargets:[113.7]},'unavailable','o1');
 const watch=m.createIdea({...base,title:'Watch',at:'2026-11-04T15:38:00Z'},'watch');
 const closed=m.completeObservation(idea,'done','2026-12-03T12:40:00Z');
 const now=d.journalNow([{idea:watch,instrumentId:'xag-usd'},{idea:closed,instrumentId:'eur-aud'},{idea:open,instrumentId:'aud-jpy'}]);
 assert.deepEqual(now.map(n=>[n.id,n.group,n.month]),[['open','open','2026-10'],['watch','observing','2026-11']]);
 assert.deepEqual(now[0].position,{price:110.54,stop:109.53,targets:[113.7]});
 assert.equal(now[0].lastAt,'2026-10-26T16:22:00.000Z');
 assert.equal(now[1].position,null);assert.equal(now[1].cancelLevel,1.66);
});
test('the idea as it stood at a step hides every later record',()=>{
 const done=m.completeObservation(idea,'done','2026-12-03T12:40:00Z'),steps=tm.timeMachineSteps(done);
 const at3=tm.ideaAtStep(done,steps,3);
 assert.deepEqual(at3.entries.map(e=>e.id),['e1']);assert.deepEqual(at3.followUps.map(f=>f.id),['stop','half']);
 assert.equal(at3.observation,undefined);assert.equal(m.execution(at3.entries[0],at3.followUps).remaining,50);
 assert.equal(tm.ideaAtStep(done,steps,steps.length-1).observation.completionId,'done');
});
test('map, screenshot and start step never reach past the current step',()=>{
 const steps=tm.timeMachineSteps(idea),map=tm.tradeMap(idea,steps);
 for(let i=0;i<steps.length;i++){for(const e of tm.knownMap(map,i)){assert.ok(e.step<=i);assert.ok(e.stops.every(s=>s.step<=i));assert.ok(e.closes.every(c=>c.step<=i));}assert.ok(tm.stageStep(steps,i)<=i);}
 assert.deepEqual(tm.knownMap(map,2).map(e=>e.n),[1]);assert.equal(tm.stageStep(steps,3),-1);
 assert.equal(tm.startStep(steps),0);assert.equal(tm.startStep(steps,'half'),3);assert.equal(tm.startStep(steps,'missing'),0);
 const open=tm.timeMachineSteps(m.addEntry(base,{...entry,at:'2026-11-30T16:29:00Z',price:1.64778,initialStop:1.6518,initialTargets:[1.62]},'unavailable','e1'));
 assert.equal(tm.startStep(open),1);
});
test('time scale keeps order, a minimum gap and cuts one dominant pause',()=>{
 const steps=tm.timeMachineSteps(idea),{at,breaks}=tm.timeScale(steps,600);
 assert.equal(at[0],0);assert.ok(Math.abs(at.at(-1)-1)<1e-9);for(let k=1;k<at.length;k++)assert.ok(at[k]-at[k-1]>=16/600-1e-9);
 assert.equal(breaks.filter(Boolean).length,0);
 const pause=[{at:'2026-11-01T00:00:00Z'},{at:'2026-11-01T01:00:00Z'},{at:'2026-11-20T00:00:00Z'},{at:'2026-11-20T02:00:00Z'}];
 assert.deepEqual(tm.timeScale(pause,600).breaks,[false,true,false]);
});

// Run against a published snapshot: JOURNAL_SNAPSHOT=/path/snapshot.json node --test tests/journal/time-machine.test.mjs
const p=await import(moduleUrl(new URL('../../lib/journal/presentation.ts',import.meta.url))),{readFileSync}=await import('node:fs');
function publicIdeas(){const file=process.env.JOURNAL_SNAPSHOT;if(!file)return null;const by=new Map();
 for(const v of Object.values(JSON.parse(readFileSync(file,'utf8')).journal.views))for(const i of v.ideas){if(i.isPublic===false)continue;const o=by.get(i.id);if(!o||(i.revision??1)>(o.revision??1))by.set(i.id,i);}
 return [...by.values()];}
const ideas=[idea,m.completeObservation(idea,'done','2026-12-03T12:40:00Z'),...(publicIdeas()??[])];
test('no step of any idea shows a later record, level, screenshot or R',()=>{
 let checked=0;
 for(const i0 of ideas){const steps=tm.timeMachineSteps(i0),map=tm.tradeMap(i0,steps),order=new Map(steps.map((s,k)=>[s.id,k]));
  for(let i=0;i<steps.length;i++){const view=tm.ideaAtStep(i0,steps,i);
   for(const r of [...view.entries,...view.followUps,...(view.activity??[])])assert.ok(order.get(r.id)<=i,i0.id+' '+r.id);
   for(const e of tm.knownMap(map,i))assert.ok(e.step<=i&&e.stops.every(s=>s.step<=i)&&e.closes.every(c=>c.step<=i));
   assert.ok(tm.stageStep(steps,i)<=i);
   const closes=view.followUps.filter(f=>f.change.kind==='close'&&typeof f.change.resultPct==='number').map(f=>f.change.resultPct);
   assert.equal(steps[i].resultR,closes.length?Math.round(closes.reduce((a,b)=>a+b,0)*1e9)/1e9:null);checked++;}}
 assert.ok(checked>=ideas.length*2);
});
test('the time machine holds exactly the records of the old feed, and the same R',()=>{
 for(const i0 of ideas){const steps=tm.timeMachineSteps(i0).slice(1).map(s=>s.id).sort();
  const feed=p.journalTimelineGroups(i0).flatMap(g=>g.items).flatMap(item=>[item.id,...(item.kind==='entry'?p.journalEntryRecords(i0,item.entry.id).map(c=>c.id):[])]).sort();
  assert.deepEqual(steps,feed,i0.id);
  const last=tm.timeMachineSteps(i0).at(-1),entryR=i0.entries.map(e=>m.execution(e,i0.followUps).resultR);
  if(i0.entries.length&&entryR.every(r=>r!==null))assert.equal(Math.round(entryR.reduce((a,b)=>a+b,0)*1e9),Math.round(last.resultR*1e9),i0.id);}
});

test('trade map plots dated executions linearly and freezes its time at the last close',()=>{
 const completed=m.completeObservation(idea,'complete','2026-12-06T10:00:00Z');
 const steps=tm.timeMachineSteps(completed), all=tm.tradeMap(completed,steps);
 const plot=i=>tm.tradeMapTime(steps,tm.knownMap(all,i),i);
 assert.equal(plot(1).width,.32);
 assert.equal(plot(1).at(1),0);
 assert.ok(plot(4).width>plot(3).width && plot(3).width>plot(1).width);
 const full=plot(6);
 const start=Date.parse(steps[1].at), end=Date.parse(steps[6].at);
 assert.equal(full.at(3),(Date.parse(steps[3].at)-start)/(end-start));
 assert.ok(full.at(3)<full.at(4) && full.at(4)<full.at(5));
 assert.equal(full.at(6),1);
 assert.equal(plot(7).last,6);
 assert.equal(plot(7).width,full.width);
 const longHold=steps.map((s,i)=>i===3?{...s,at:'2026-12-30T12:00:00Z'}:s);
 assert.equal(tm.tradeMapTime(longHold,tm.knownMap(all,3),3).width,1);
});

test('trade map status: open, partial, breakeven, stopped, target and manual closes',()=>{
 const e={n:1,step:1,price:1.085,stop:1.08,targets:[1.095],firstTargets:[1.095],stops:[],targetMoves:[],closes:[]};
 const close=(percent,price,reason)=>({step:2,percent,price,reason,resultR:null});
 const st=(x,dir='LONG')=>{const r=tm.mapStatus({...e,...x},dir);return [r.outcome,r.remaining,r.guard];};
 assert.deepEqual(st({}),['open',100,-1]);
 assert.deepEqual(st({stops:[{step:2,value:1.085}],closes:[close(50,1.095,'target')]}),['partial',50,0]);
 assert.deepEqual(st({stops:[{step:2,value:1.09}]}),['open',100,1]);
 assert.deepEqual(st({closes:[close(100,1.095,'target')]}),['target',0,-1]);
 assert.deepEqual(st({closes:[close(100,1.08,'stop-loss')]}),['stopped',0,-1]);
 assert.deepEqual(st({closes:[close(50,1.095,'target'),close(50,1.085,'stop-loss')]}),['breakeven',0,-1]);
 assert.deepEqual(st({closes:[close(100,1.09,'manual')]}),['closed',0,-1]);
 assert.equal(tm.mapStatus({...e,stops:[{step:2,value:1.08}]},'SHORT').guard,1);
 assert.deepEqual(tm.mapStatus({...e,targetMoves:[{step:2,values:[1.1,1.11]}]},'LONG').targets,[1.1,1.11]);
});
