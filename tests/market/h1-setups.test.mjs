import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {generateSetups,qualityBars,scanH1,planStatus,auctionState,technicalPass,localParts,H1_SCOPE} from '../../lib/market/h1-setups.mjs';
import {executeH1Plan,entryWindow} from '../../lib/research/h1-execution.mjs';
const {assessH1Records,visibleH1Watch}=await import(moduleUrl(new URL('../../lib/market/h1-watch.ts',import.meta.url)));
const fixture=JSON.parse(readFileSync(new URL('./fixtures/h1-causal.json',import.meta.url)));
const t=Date.parse('2026-10-14T15:00:00Z'),bar=(at,o=105,h=110,l=101,c=106)=>({t:at,o,h,l,c});
const setup={id:'fixture',dir:1,entry:100,stop:90,target:120,spread:1,confirmedAt:t,decisionAt:t+120000,expiresAt:t+48*3600000};
test('H1 confirmation is bar END plus assumed publication lag; future prices cannot change old setups',()=>{
 const rows=fixture.bars,before=generateSetups(rows,fixture.spread);assert(before.some(s=>s.id===fixture.expectedId));
 for(const s of before){assert.equal(s.confirmedAt,rows[s.barIndex].t+3600000);assert.equal(s.decisionAt,s.confirmedAt+120000);if(s.sweepBeforeBlock)assert(s.sweepAt<s.blockAt);}
 const future=[...rows,bar(rows.at(-1).t+3600000,106,1000,1,500)];assert.deepEqual(generateSetups(future,fixture.spread).filter(s=>s.confirmedAt<=rows.at(-1).t+3600000),before);
});
test('consumed and target-first zones are never advertised as pending',()=>{
 assert.equal(planStatus(setup,[bar(t,105,110,99,105)],t+300000),'touched');
 assert.equal(planStatus(setup,[bar(t,105,121,101,120)],t+300000),'target-first');
 assert.equal(planStatus(setup,[],setup.expiresAt),'expired');
});
test('missing history, current closed hour and quality are explicit failures',()=>{
 assert.equal(scanH1([],1,t).state,'check-data');
 const rows=Array.from({length:650},(_,i)=>bar(t-(650-i)*3600000));
 assert.equal(scanH1(rows,1,t+7200000).reason,'H1 bar is missing');
 const broken=rows.map(b=>({...b}));broken[649].h=10000;assert.equal(scanH1(broken,1,t+120000).reason,'H1 history needs a check');
});
test('gap quarantine covers the H1 lookback; spikes remain distinct and raw rows are untouched',()=>{
 const rows=Array.from({length:150},(_,i)=>bar(t+i*3600000));rows[60]={...rows[60],t:rows[59].t+4*3600000};for(let i=61;i<150;i++)rows[i].t=rows[i-1].t+3600000;
 const before=JSON.stringify(rows),q=qualityBars(rows);assert.equal(q[60].qualityIssue,'weekday-gap');assert(q[120].quarantined);assert(!q[121].quarantined);assert.equal(JSON.stringify(rows),before);
});
test('filters cannot replace a missing auction or accept the opposing trend',()=>{
 const f={historyReady:true,sweep:true,riskSpreads:10,maAligned:true,fraction:.5,auction:{state:'TREND',direction:1},auctionAligned:true};assert(technicalPass(f));assert(!technicalPass({...f,auction:null}));assert(!technicalPass({...f,auctionAligned:false}));assert(!technicalPass({...f,fraction:.8}));assert(!technicalPass({...f,auction:{state:'COIL'}}));assert.equal(auctionState([],[]),null);
});
test('arrival-overlap touch is missed; no same-hour backdated fill',()=>{
 const result=executeH1Plan(setup,[bar(t,105,110,99,105),bar(t+300000,105,110,99,105)]);assert.equal(result.outcome,'missed-before-available');assert.equal(result.netR,null);
});
test('target before fill is not a winning trade; fill-target ambiguity is withheld',()=>{
 assert.equal(executeH1Plan(setup,[bar(t,105,121,101,120)]).outcome,'target-first');
 assert.equal(executeH1Plan(setup,[bar(t),bar(t+300000,105,121,99,110)]).outcome,'withheld-fill-target-order');
});
test('post-fill SL+TP is stop-first; stop gaps use the worse open; costs use identical risk',()=>{
 const rows=[bar(t),bar(t+300000,105,110,99,105),bar(t+600000,85,125,80,110)];
 const r=executeH1Plan(setup,rows,{slippage:1});assert.equal(r.outcome,'stop');assert.equal(r.grossR,-1.5);assert.equal(r.netR,-1.7);assert.equal(r.leadMinutes,3);assert(r.ambiguousStopTarget);
});
test('missing execution intervals never become synthetic fills',()=>{
 assert.equal(executeH1Plan(setup,[bar(t),bar(t+600000,105,110,99,105)]).outcome,'withheld-data-gap-or-mismatch');
 assert.equal(executeH1Plan(setup,[bar(t)],{checkHour:()=>false}).netR,null);
});
test('Warsaw windows respect DST, Monday/Wednesday evening and hard no-entry interval',()=>{
 assert.equal(localParts(Date.parse('2026-10-14T15:00Z')).hour,17);
 assert(entryWindow(Date.parse('2026-10-14T15:05Z')));assert(!entryWindow(Date.parse('2026-10-14T12:05Z')));assert(!entryWindow(Date.parse('2026-10-15T14:00Z')));
 assert(entryWindow(Date.parse('2026-12-17T13:05Z')));
});
test('Friday flat exits at21:00 OPEN, before that bar can influence the outcome',()=>{
 const f=Date.parse('2026-10-16T18:50Z'),s={...setup,confirmedAt:f,decisionAt:f+120000,expiresAt:f+172800000};
 const r=executeH1Plan(s,[bar(f),bar(f+300000,105,110,99,105),bar(f+600000,108,1000,1,500)]);assert.equal(r.outcome,'time-flat');assert.equal(r.exitAt,Date.parse('2026-10-16T19:00Z'));assert.equal(r.grossR,.8);
});
test('missing/future/malformed H1 records do not pass; known news veto survives',()=>{
 const asOf=new Date(t).toISOString();assert.equal(assessH1Records([],asOf,{})['xau-usd'].state,'check-data');
 assert.equal(assessH1Records([],asOf,{'xau-usd':{state:'skip'}})['xau-usd'].state,'skip');
 const r={key:'h1:xau-usd',generatedAt:asOf,importedAt:asOf,payload:{instrumentId:'xau-usd',interval:'1h',timezone:'Europe/Warsaw',bars:[{t:NaN}]}};assert.equal(assessH1Records([r],asOf,{})['xau-usd'].state,'check-data');
 const current={state:'watch',assessedAt:asOf,acquiredAt:asOf};assert.equal(visibleH1Watch(current,new Date(t+91000).toISOString()).state,'check-data');assert.equal(visibleH1Watch(undefined,asOf),undefined);
});
test('study scope/cost definitions match live constants',()=>{
 const c=JSON.parse(readFileSync(new URL('../../data/h1-study-v1.json',import.meta.url)));assert.deepEqual(Object.values(H1_SCOPE).map(s=>s.pair),c.instruments);for(const x of Object.values(H1_SCOPE))assert.equal(c.spread[x.pair],x.spread);
});
