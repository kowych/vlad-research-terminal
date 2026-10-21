import assert from 'node:assert/strict';
import {test} from 'node:test';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {assessDailyBias:assess,assessSetupStructure:structure,visibleDailyBias,supportsDailyBias}=await import(moduleUrl(new URL('../../lib/market/daily-bias.ts',import.meta.url)));
const at='2026-10-20T04:00:00.000Z',hour=3600000,day=24*hour;
const pair={status:'available',gap:2,publicationId:'reviewed',evidenceIds:['score']};
const leg={zoneId:'prior-zone',kind:'fvg-up',low:100,high:101,trigger:true,invalidation:99,target:106,rewardRisk:2};
const technical={status:'current',trend:'long',priceSide:'long',efficiency:.7,candle:{pattern:'Hammer',direction:'long',end:at,id:'closed'},legs:{long:leg},evidenceIds:['bar']};
const risk={state:'review',calendarStatus:'current',assessedAt:at};
const poi={state:'current'};
const review={id:'review',cutoff:at,validUntil:'2026-10-20T05:00:00.000Z',evidenceIds:['bar','score'],status:'clear'};
const reviews={geopolitical:review,execution:{...review,id:'entry-review'}};
const run=(p=pair,s=technical,r=risk,v=reviews,q=poi)=>assess(p,s,q,r,at,v);
test('score orientation works for either side of any supported cross',()=>{
 assert.equal(run().direction,'long');assert.equal(run({...pair,gap:-2},{...technical,trend:'short',priceSide:'short',candle:{...technical.candle,direction:'short'},legs:{short:leg}}).direction,'short');
 assert.equal(run({...pair,gap:0}).direction,'neutral');assert.equal(run({...pair,gap:0}).grade,null);
 for(const p of [undefined,{...pair,status:'unavailable'},{...pair,gap:null},{...pair,gap:NaN}])assert.equal(assess(p,technical,poi,risk,at).direction,null);
 assert.equal(run({...pair,status:'not-applicable'}).state,'not-applicable');
});
test('a pullback or opposing candle waits without reversing fundamental direction',()=>{
 const pull=run(pair,{...technical,priceSide:'short'});assert.equal(pull.layers.technical,'pullback');assert.equal(pull.direction,'long');assert.equal(pull.state,'wait');
 const candle=run(pair,{...technical,candle:{...technical.candle,direction:'short'}});assert.equal(candle.direction,'long');assert.equal(candle.reason,'Wait for candle');assert.equal(candle.grade,null);
 const conflict=run(pair,{...technical,trend:'short'});assert.equal(conflict.reason,'Structure against bias');assert.equal(conflict.direction,'long');
});
test('no single layer can compensate for missing or invalid evidence',()=>{
 for(const state of ['missing','gap','stale'])assert.equal(run(pair,{...technical,status:state}).grade,null);
 for(const state of ['partial','missing','stale'])assert.equal(run(pair,technical,risk,reviews,{state}).reason,state==='partial'?'Price coverage incomplete':'Update market data');
 assert.equal(run(pair,{...technical,efficiency:.2}).reason,'Range');assert.equal(run(pair,{...technical,trend:null}).layers.technical,'unknown');
 assert.equal(run(pair,{...technical,legs:{}}).reason,'Wait for zone');assert.equal(run(pair,{...technical,legs:{long:{...leg,trigger:false}}}).reason,'Wait for candle');
});
test('calendar, independent risk review, reviewed scores and entry conditions are mandatory',()=>{
 assert.equal(run(pair,technical,{...risk,calendarStatus:'stale'}).reason,'Check calendar');
 assert.equal(run(pair,technical,{...risk,assessedAt:'invalid'}).reason,'Check calendar');
 assert.equal(run(pair,technical,{...risk,assessedAt:'2026-10-20T05:00Z'}).reason,'Check calendar');
 assert.equal(run(pair,technical,{...risk,assessedAt:'2026-10-20T03:58:29Z'}).reason,'Check calendar');
 assert.equal(run(pair,technical,{...risk,state:'skip'}).state,'avoid');
 assert.equal(run(pair,technical,risk,{}).reason,'Risk review pending');
 for(const change of [{validUntil:at},{cutoff:'2026-10-20T05:00Z'},{evidenceIds:['score']},{evidenceIds:['bar','score','future']}])assert.equal(run(pair,technical,risk,{...reviews,geopolitical:{...review,...change}}).reason,'Risk review pending');
 assert.equal(run(pair,technical,risk,{...reviews,geopolitical:{...review,status:'blocked'}}).state,'avoid');
 assert.equal(run({...pair,status:'calculated',publicationId:null}).reason,'Fundamental review pending');
 assert.equal(run(pair,technical,risk,{geopolitical:review}).reason,'Check entry conditions');
 assert.equal(run(pair,{...technical,legs:{long:{...leg,target:null}}}).reason,'Check entry conditions');
 assert.equal(run().grade,'A++');assert.equal(run().state,'ready');
});
test('a ready result expires on screen; direction survives',()=>{
 const ready=run();assert.equal(visibleDailyBias(ready,risk,'2026-10-20T04:01:31Z').state,'wait');assert.equal(visibleDailyBias(ready,risk,'2026-10-20T04:01:31Z').grade,null);assert.equal(visibleDailyBias(ready,risk,'2026-10-20T04:01:31Z').direction,'long');assert.equal(visibleDailyBias(ready,risk,at).state,'ready');
});
function bar(start,width,open,high,low,close){return {id:'bar-'+start,inputId:'input-'+start,start:new Date(start).toISOString(),end:new Date(start+width).toISOString(),availableAt:new Date(start+width).toISOString(),open,high,low,close};}
function series(){
 const D1=[];for(let time=Date.parse('2026-08-24T00:00Z');time<Date.parse('2026-10-20T00:00Z');time+=day){if([0,6].includes(new Date(time).getUTCDay()))continue;const c=90+D1.length*.2;D1.push(bar(time,day,c-.1,c+1,c-1,c));}
 const t=Date.parse('2026-10-19T12:00Z');const H4=[bar(t,4*hour,103,105,102,104),bar(t+4*hour,4*hour,104,108,103,107),bar(t+8*hour,4*hour,108,110,107,109),bar(t+12*hour,4*hour,107,111,106,110)];return {D1,H4,h4CheckedAt:at,d1CheckedAt:at};
}
test('closed native bars produce exact MA20, five-bar slope and nondirectional ER10',()=>{
 const s=series(),a=structure(s,at),closes=s.D1.map(b=>b.close),avg=a=>a.reduce((n,x)=>n+x,0)/a.length;
 assert.equal(a.status,'current');assert.equal(a.ma20,avg(closes.slice(-20)));assert.equal(a.maSlope,avg(closes.slice(-20))-avg(closes.slice(-25,-5)));assert.equal(a.efficiency,1);assert.equal(a.trend,null,'No confirmed swings is unknown, not an aligned trend');
 const mirror=b=>({...b,open:300-b.open,high:300-b.low,low:300-b.high,close:300-b.close});const m=structure({...s,D1:s.D1.map(mirror),H4:s.H4.map(mirror)},at);assert.equal(m.efficiency,a.efficiency);assert(Math.abs(m.maSlope+a.maSlope)<1e-10);
});
test('a trigger must touch a previously known FVG and close through its boundary',()=>{
 const s=series(),a=structure(s,at);assert(a.legs.long);assert.equal(a.legs.long.trigger,true);assert.equal(a.legs.long.low,105);assert.equal(a.legs.long.high,107);assert.equal(a.legs.long.invalidation,105);
 const future=bar(Date.parse(at),4*hour,110,120,100,119);assert.deepEqual(structure({...s,H4:[...s.H4,future]},at),a,'Forming bar cannot replace the closed trigger');
 s.H4[2].availableAt='2026-10-20T02:00Z';assert.equal(structure(s,at).legs.long,undefined,'Zone acquired after trigger start is not a known entry zone');
});
test('missing business bars, stale series and future acquisitions cannot create readiness',()=>{
 const s=series();s.D1.splice(-3,1);assert.equal(structure(s,at).status,'gap');
 assert.equal(structure(series(),'2026-10-20T20:00Z').status,'stale');
 const missing=series();missing.D1.forEach(b=>b.availableAt='2026-10-21T00:00Z');assert.equal(structure(missing,at).status,'missing');
 const absent=series();absent.H4.splice(-2,1);assert.equal(structure(absent,at).status,'gap');
});

test('new calendar or news evidence invalidates prior clearance',()=>{
 const changed=assess(pair,technical,poi,risk,at,reviews,['new-news-revision']);
 assert.equal(changed.reason,'Risk review pending');assert(changed.evidenceIds.includes('new-news-revision'));
});

test('supported FX keeps its layered screen when scores are missing; unsupported assets stay outside',()=>{
 assert(supportsDailyBias('AUD/NZD'));assert(supportsDailyBias('EUR/JPY'));
 for(const symbol of ['USD/CHF','USD/PLN'])assert.equal(supportsDailyBias(symbol),true);
 for(const symbol of ['XAU/USD','DXY'])assert.equal(supportsDailyBias(symbol),false);
 assert.equal(assess({...pair,status:'unavailable',gap:null},technical,poi,risk,at).reason,'Score unavailable');
});

test('small gaps are neutral, including gaps rounded to one point in presentation',()=>{
 for(const rawGap of [-.11540863,.086,.504,.9996,-.9996]){
  const b=run({...pair,gap:Math.round(rawGap*1000)/1000,rawGap});assert.equal(b.direction,'neutral');assert.equal(b.reason,'No score advantage');assert.equal(b.grade,null);assert(!['aligned','conflict'].includes(b.layers.technical));
 }
 assert.equal(run({...pair,gap:1,rawGap:1}).direction,'long');assert.equal(run({...pair,gap:-1,rawGap:-1}).direction,'short');
 assert.equal(run({...pair,rawGap:NaN}).direction,null);assert.equal(run({...pair,rawGap:null}).direction,null);
});
test('a gap in an unrelated POI cannot veto an explicitly covered selected zone',()=>{
 assert.equal(run(pair,technical,risk,reviews,{state:'partial',issues:['poi-lifecycle-gap']}).grade,'A++');
 for(const issues of [[],['source-quarantine'],['partial-history'],['poi-lifecycle-gap','daily-check-old']])assert.equal(run(pair,technical,risk,reviews,{state:'partial',issues}).grade,null);
 assert.equal(run(pair,technical,risk,reviews,{state:'stale',issues:['poi-lifecycle-gap']}).grade,null);
 assert.equal(run(pair,{...technical,legs:{}},risk,reviews,{state:'partial',issues:['poi-lifecycle-gap']}).reason,'Wait for zone');
});
test('mixed structure and pullback have their own waiting reasons',()=>{
 const m=run(pair,{...technical,trend:'neutral',efficiency:.7});assert.equal(m.layers.technical,'mixed');assert.equal(m.reason,'Mixed structure');
 assert.equal(run(pair,{...technical,priceSide:'short'}).reason,'Pullback');
 assert.equal(run(pair,{...technical,trend:'neutral',efficiency:.1}).reason,'Range');
});


test('MA20 window is exactly twenty D1 closes; forming D1 and H4 cannot change it',()=>{
 const s=series(),a=structure(s,at);
 assert.equal(a.ma20Window.type,'SMA');assert.equal(a.ma20Window.timeframe,'D1');assert.equal(a.ma20Window.period,20);
 assert.deepEqual(a.ma20Window.barIds,s.D1.slice(-20).map(b=>b.id));assert.equal(a.ma20Window.lastClose,s.D1.at(-1).close);
 const forming=bar(Date.parse(at.slice(0,10)+'T00:00Z'),day,100,10000,1,9999);forming.availableAt=at;forming.collectedAt=at;
 const h=structuredClone(s.H4);h.at(-1).close=108;
 assert.equal(structure({...s,D1:[...s.D1,forming],H4:h},at).ma20,a.ma20);
});
test('elapsed time cannot promote an intraday snapshot into a confirmed D1 close',()=>{
 const s=series();s.D1.at(-2).collectedAt=new Date(Date.parse(s.D1.at(-2).end)-hour).toISOString();
 s.D1.at(-2).availableAt=at;assert.equal(structure(s,at).status,'gap');assert.equal(structure(s,at).ma20,null);
 const expected=s.D1.at(-2).end;s.D1.at(-2).collectedAt=expected;
 assert.equal(structure(s,at).status,'current');
});
test('a forming H4 snapshot never becomes a candle trigger merely because its interval elapsed',()=>{
 const s=series();s.H4.at(-1).collectedAt=new Date(Date.parse(s.H4.at(-1).end)-hour).toISOString();
 const a=structure(s,at);assert.notEqual(a.candle?.id,s.H4.at(-1).id);assert.equal(a.candle.end,s.H4.at(-2).end);
 s.H4.at(-1).collectedAt=s.H4.at(-1).end;assert.equal(structure(s,at).candle.id,s.H4.at(-1).id);
});
