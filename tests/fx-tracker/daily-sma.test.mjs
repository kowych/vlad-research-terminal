import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';import {smaBars} from './sma-fixture.mjs';
const api=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-sma.ts',import.meta.url)));
const frame=(closes,cutoff)=>api.calculateSmaFrame(smaBars(closes,cutoff),'H4',cutoff??'2026-10-29T20:00:01Z');
const up=[100,...Array(18).fill(10),9,12],down=up.map(v=>200-v);
test('SMA20 exact window, includes last close, no slope/distance gate; independent D1 absence',()=>{
 const f=frame(up);assert.equal(f.sma,(18*10+9+12)/20);assert.equal(f.bias,'Long');assert.equal(f.bars.slice(-20).length,20);assert.deepEqual(f.cross,{direction:'up',closedAt:f.closeAt,previousClose:9,previousSma:(100+18*10+9)/20});assert.equal(frame(down).bias,'Short');assert.equal(frame(Array(20).fill(10)).bias,'Sideways');assert.equal(frame(Array(20).fill(1.001)).bias,'Sideways');
 const state=api.calculateDailySma('eur-usd',smaBars(up),[],true,'2026-10-29T20:00:01Z');assert.equal(state.accepted.H4.bias,'Long');assert.equal(state.attempt.D1.status,'unavailable');
});
test('cross down, neither one-current-SMA shortcut nor touching/equality creates a crossover',()=>{
 assert.equal(frame(down).cross.direction,'down');assert.equal(frame([.1,...Array(18).fill(1),2,100]).cross,null);assert.equal(frame([...Array(20).fill(10),12]).cross,null);assert.equal(frame([...Array(21).fill(10)]).cross,null);assert.equal(frame([100,...Array(20).fill(10)]).cross,null);
});
test('20 bars suffice for bias; missing 21st or gap before the bias window only suppresses cross',()=>{
 const bars=smaBars(up),cutoff='2026-10-29T20:00:01Z';assert.equal(api.calculateSmaFrame(bars.slice(1),'H4',cutoff).status,'available');assert.equal(api.calculateSmaFrame(bars.slice(1),'H4',cutoff).cross,null);const gap=[smaBars(Array(23).fill(10))[0],...bars.slice(1)];const gappedPrevious=api.calculateSmaFrame(gap,'H4',cutoff);assert.equal(gappedPrevious.status,'available');assert.equal(gappedPrevious.cross,null);
 for(const n of [0,1,19])assert.equal(frame(up.slice(0,n)).status,'unavailable');
});
test('forming snapshot, future revisions, missing expected close and gaps never supply current bias/cross',()=>{
 const bars=smaBars(up),cutoff='2026-10-29T20:00:01Z';let changed=structuredClone(bars);changed.at(-1).collectedAt=new Date(Date.parse(changed.at(-1).end)-1).toISOString();assert.equal(api.calculateSmaFrame(changed,'H4',cutoff).status,'unavailable');changed=structuredClone(bars);changed.at(-1).availableAt='2026-10-30T00:00:00Z';assert.equal(api.calculateSmaFrame(changed,'H4',cutoff).status,'unavailable');assert.equal(api.calculateSmaFrame(bars.filter((_,i)=>i!==10),'H4',cutoff).status,'unavailable');assert.equal(api.calculateSmaFrame(bars.slice(0,-1),'H4',cutoff).status,'unavailable');
 const future={...bars.at(-1),id:'future',start:bars.at(-1).end,end:'2026-10-30T00:00:00Z',availableAt:cutoff,collectedAt:cutoff,close:999,high:999};assert.equal(api.calculateSmaFrame([...bars,future],'H4',cutoff).sma,frame(up).sma);
});
test('original precision decides direction/cross, even when UI rounds both values to the same 3 digits',()=>{
 const f=frame(up.map(v=>1+v*1e-8));assert.equal(f.cross.direction,'up');assert.equal(api.smaNumber(f.close),'1');assert.equal(api.smaNumber(f.sma),'1');assert.equal(f.bias,'Long');
});
test('retained bias survives time/errors; current-event badge disappears at the following expected H4 close',()=>{
 const state=api.calculateDailySma('eur-usd',smaBars(up),[],true,'2026-10-29T20:00:01Z');assert(api.currentSmaCross(state,'2026-10-29T23:59:59Z'));assert.equal(api.currentSmaCross(state,'2026-10-30T00:00:00Z'),null);assert.equal(api.visibleSmaFrame(state,'H4').bias,'Long');const failed=api.calculateDailySma('eur-usd',[],[],true,'2026-10-30T00:00:01Z');const retained=api.retainDailySma(state,failed);assert.deepEqual(retained.accepted,state.accepted);assert.equal(retained.attempt.H4.status,'unavailable');const next=api.calculateDailySma('eur-usd',smaBars(down,'2026-10-30T00:00:01Z'),[],true,'2026-10-30T00:00:01Z');assert.equal(api.retainDailySma(retained,next).accepted.H4.bias,'Short');const corrupt=structuredClone(state);corrupt.accepted.H4.sma+=1;assert.equal(api.visibleSmaFrame(corrupt,'H4'),null);assert.equal(api.visibleSmaFrame({...state,version:'daily-scenario-v1'},'H4'),null);
});
const inputs=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-sma-inputs.ts',import.meta.url)));
function cryptoBars(closes,tf='H4',at='2026-11-01T12:00:01Z'){
 const width=tf==='H4'?14400000:86400000,end=Math.floor(Date.parse(at)/width)*width;
 return closes.map((close,i)=>{const t=end-(closes.length-i)*width;return {id:'crypto-'+tf+t,inputId:'crypto-source',start:new Date(t).toISOString(),end:new Date(t+width).toISOString(),availableAt:at,collectedAt:at,open:close,high:close+.1,low:close-.1,close};});
}
test('crypto UTC 24/7 windows include weekends, have independent D1/H4 clocks and expire at the next UTC H4 close',()=>{
 const at='2026-11-01T12:00:01Z',h4=cryptoBars(up),d1=cryptoBars(Array(20).fill(7),'D1');
 for(const id of ['eth-usd','btc-usd']){
  const state=api.calculateDailySma(id,h4,d1,false,at,at,true);assert.equal(state.accepted.H4.bias,'Long');assert.equal(state.accepted.D1.bias,'Sideways');assert.equal(state.accepted.D1.closeAt,'2026-11-01T00:00:00.000Z');assert.equal(api.currentSmaCross(state,'2026-11-01T15:59:59Z').direction,'up');assert.equal(api.currentSmaCross(state,'2026-11-01T16:00:00Z'),null);assert.equal(api.visibleSmaFrame(state,'H4').bias,'Long');
  assert.equal(api.calculateDailySma(id,cryptoBars(down),[],false,at,at,true).accepted.H4.cross.direction,'down');
 }
 assert.equal(api.calculateSmaFrame(h4.filter((_,i)=>i!==5),'H4',at,at,api.CRYPTO_SMA_SESSION).status,'unavailable');
 const forming={...h4.at(-1),id:'forming',start:h4.at(-1).end,end:'2026-11-01T16:00:00Z'};
 assert.equal(api.calculateSmaFrame([...h4,forming],'H4',at,at,api.CRYPTO_SMA_SESSION).sma,api.calculateSmaFrame(h4,'H4',at,at,api.CRYPTO_SMA_SESSION).sma);
 const future=structuredClone(h4);future.at(-1).availableAt='2026-11-02T00:00:00Z';assert.equal(api.calculateSmaFrame(future,'H4',at,at,api.CRYPTO_SMA_SESSION).status,'unavailable');
});
test('missing-input plan reuses current exact windows, shares FX H4/D1 and never schedules unsupported instruments or old D1',()=>{
 const at='2026-10-29T20:00:01Z',state=api.calculateDailySma('eur-usd',smaBars([...Array(159).fill(100),...up]),[],true,at);
 let plan=inputs.smaFetchInputs({'eur-usd':state});assert(!plan.includes('eur-usd:H4'));assert(!plan.some(k=>k==='eur-usd:D1'||k.startsWith('dxy:')));assert.equal(new Set(plan).size,plan.length);assert.equal(inputs.smaFetchInputs({}).length,23);
 const broken=structuredClone(state);broken.attempt.D1.status='unavailable';plan=inputs.smaFetchInputs({'eur-usd':broken});assert.equal(plan.filter(k=>k.startsWith('eur-usd:')).length,1);
 const only20=api.calculateDailySma('eur-usd',smaBars(up.slice(1)),[],true,at);assert.equal(only20.accepted.H4.bias,'Long');assert(inputs.smaFetchInputs({'eur-usd':only20}).includes('eur-usd:H4'));
});
