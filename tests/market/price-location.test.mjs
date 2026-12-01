import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {detectPoi,weeklyBars,assessPoi,poiAtr,POI_SCOPE,POI_NEAR_ATR}=await import(moduleUrl(new URL('../../lib/market/price-location.ts',import.meta.url)));
const day=86400000,hour=3600000,t=Date.parse('2026-10-12T00:00Z');
const bar=(start,width,h=12,l=8,c=10)=>({id:String(start),inputId:'input-'+start,start:new Date(start).toISOString(),end:new Date(start+width).toISOString(),open:10,high:h,low:l,close:c,availableAt:new Date(start+width).toISOString()});
const at=new Date(t+6*day).toISOString();
test('scope includes USD/PLN with the shared native source; near threshold frozen',()=>{assert.equal(POI_SCOPE.length,15);assert(POI_SCOPE.some(i=>i.symbol==='USD/PLN'));assert(POI_SCOPE.some(i=>i.symbol==='EUR/NZD'));assert.equal(POI_NEAR_ATR,.25);});
test('D1 swing is strict1left/1right and needs the following CLOSED day',()=>{
 const d=[bar(t,day,12,8),bar(t+day,day,15,5),bar(t+2*day,day,13,7)];assert.equal(detectPoi([],d,new Date(t+3*day-1).toISOString()).length,0);
 const p=detectPoi([],d,new Date(t+3*day).toISOString());assert.deepEqual(p.map(p=>p.kind),['swing-high','swing-low']);assert(p.every(p=>p.confirmedAt===d[2].end));
 d[0].high=15;assert(!detectPoi([],d,at).some(p=>p.kind==='swing-high'));
});
test('future acquisition and future OHLC cannot confirm historical points',()=>{
 const d=[bar(t,day,12,8),bar(t+day,day,15,5),bar(t+2*day,day,13,7)];const original=detectPoi([],d,new Date(t+3*day).toISOString());
 const future=bar(t+3*day,day,100,1);assert.deepEqual(detectPoi([],[...d,future],new Date(t+3*day).toISOString()),original);
 d[2].availableAt=new Date(t+4*day).toISOString();assert.equal(detectPoi([],d,new Date(t+3*day).toISOString()).length,0);
});
test('weekend adjacency works, a missing business day blocks swing/FVG formation',()=>{
 const fri=Date.parse('2026-10-09T00:00Z');const d=[bar(fri,day,12,8),bar(fri+3*day,day,15,5),bar(fri+4*day,day,13,7)];assert.equal(detectPoi([],d,at).filter(p=>p.kind.startsWith('swing')).length,2);
 d[2]=bar(fri+5*day,day,13,7);assert.equal(detectPoi([],d,at).filter(p=>p.kind.startsWith('swing')).length,0);
});
test('H4 FVG bounds, first-touch retirement and full fill preserve causal source references',()=>{
 const h=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+8*hour,4*hour,18,14,16),open:15}];
 const p=detectPoi(h,[],new Date(t+12*hour).toISOString()).find(p=>p.kind==='fvg-up');assert(p);assert.equal(p.low,12);assert.equal(p.high,14);assert.equal(p.touchAt,null);assert.equal(p.inputIds.length,3);
 const touch={...bar(t+12*hour,4*hour,17,13,14),open:14,availableAt:new Date(t+13*hour).toISOString()};
 const half=detectPoi([...h,touch],[],new Date(t+13*hour).toISOString()).find(q=>q.id===p.id);assert.equal(half.fill,.5);assert(half.retired);assert.equal(half.touchAt,touch.start);
 touch.low=11;const full=detectPoi([...h,touch],[],new Date(t+13*hour).toISOString()).find(p=>p.kind==='fvg-up');assert(full.retired);assert.equal(full.fill,1);
});
test('FVG cannot form from a forming third candle or across an H4 gap',()=>{
 const h=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+12*hour,4*hour,18,14,16),open:15}];assert.equal(detectPoi(h,[],new Date(t+13*hour).toISOString()).length,0);assert.equal(detectPoi(h,[],at).length,0);
});
test('taken D1 swing leaves active points, untouched levels remain',()=>{
 const d=[bar(t,day,12,8),bar(t+day,day,15,5),bar(t+2*day,day,13,7)];const h=[bar(t+3*day,4*hour,16,8,12)];const p=detectPoi(h,d,new Date(t+4*day).toISOString());assert(p.find(p=>p.kind==='swing-high').retired);assert(!p.find(p=>p.kind==='swing-low').retired);
});
test('W1 needs five source days and a closed week; missing days never interpolate',()=>{
 const d=Array.from({length:5},(_,i)=>bar(t+i*day,day,12+i,8,10));assert.equal(weeklyBars(d,new Date(t+6*day).toISOString()).length,0);assert.equal(weeklyBars(d,new Date(t+7*day).toISOString()).length,1);assert.equal(weeklyBars(d.slice(0,4),new Date(t+7*day).toISOString()).length,0);
});
test('W1 FVG uses completed provider weeks only',()=>{
 const d=[];for(let week=0;week<3;week++)for(let i=0;i<5;i++){const shift=week*5;d.push({...bar(t+(week*7+i)*day,day,12+shift,8+shift,10+shift),open:10+shift});}
 const p=detectPoi([],d,new Date(t+21*day).toISOString()).find(p=>p.timeframe==='W1');assert(p);assert.equal(p.low,12);assert.equal(p.high,18);assert.equal(p.confirmedAt,new Date(t+21*day).toISOString());
});
test('price snapshot can be forming H4 but cannot create FVG; stale price is explicit',()=>{
 const h=Array.from({length:20},(_,i)=>bar(t+i*4*hour,4*hour));const a=new Date(t+79*hour).toISOString();h.at(-1).availableAt=a;
 const s={H4:h,D1:[],h4CheckedAt:a,d1CheckedAt:a},r=assessPoi('eur-usd','EUR/USD',s,a);assert.equal(r.price,10);assert.equal(r.state,'missing');assert.equal(r.coverage.h4Bars,20);assert.equal(poiAtr(h,a),4);
 assert(assessPoi('eur-usd','EUR/USD',s,new Date(Date.parse(a)+8*hour).toISOString()).issues.includes('price-old'));
});
test('old archived weekend rows cannot re-enter the current normalization policy',()=>{
 const sat=Date.parse('2026-10-17T00:00Z'),h=[bar(sat,4*hour),bar(sat+4*hour,4*hour,15,9,14),{...bar(sat+8*hour,4*hour,18,14,16),open:15}];assert.equal(detectPoi(h,[],new Date(sat+day).toISOString()).length,0);
});

test('a boundary touch retires an FVG even with zero fill and a forming H4',()=>{
 const h=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+8*hour,4*hour,18,14,16),open:15}];
 const touch={...bar(t+12*hour,4*hour,17,14,16),open:16,availableAt:new Date(t+13*hour).toISOString()};
 const p=detectPoi([...h,touch],[],new Date(t+13*hour).toISOString()).find(p=>p.kind==='fvg-up'&&p.formedAt===h[1].start);
 assert(p.retired);assert.equal(p.fill,0);assert.equal(p.touchAt,touch.start);
 const future={...touch,availableAt:new Date(t+14*hour).toISOString()};assert(!detectPoi([...h,future],[],new Date(t+13*hour).toISOString()).find(p=>p.formedAt===h[1].start).retired);
});
test('D1 history rejects a touched weekly zone before H4 history starts',()=>{
 const d=[];for(let week=0;week<3;week++)for(let i=0;i<5;i++){const shift=week*5;d.push({...bar(t+(week*7+i)*day,day,12+shift,8+shift,10+shift),open:10+shift});}
 const asOf=new Date(t+22*day).toISOString(),fresh=detectPoi([],d,asOf).find(p=>p.timeframe==='W1');assert(fresh&&!fresh.retired);
 const olderTouch={...bar(t+21*day,day,22,17,20),open:20};
 const p=detectPoi([bar(t+22*day,4*hour,25,21,23)], [...d,olderTouch],new Date(t+22*day+hour).toISOString()).find(p=>p.id===fresh.id);
 assert(p.retired);assert.equal(p.touchAt,olderTouch.start);assert(p.fill>0&&p.fill<1);
});

test('bearish FVG mirrors bullish bounds; equality is a touch, not a new gap',()=>{
 const mirror=b=>({...b,open:30-b.open,high:30-b.low,low:30-b.high,close:30-b.close});
 const up=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+8*hour,4*hour,18,14,16),open:15}];
 const down=up.map(mirror),p=detectPoi(down,[],new Date(t+12*hour).toISOString()).find(p=>p.kind==='fvg-down');
 assert.deepEqual([p.low,p.high],[16,18]);
 const touch=mirror({...bar(t+12*hour,4*hour,17,14,16),open:16,availableAt:new Date(t+13*hour).toISOString()});
 const touched=detectPoi([...down,touch],[],new Date(t+13*hour).toISOString()).find(q=>q.id===p.id);assert(touched.retired);assert.equal(touched.fill,0);
 up[2].low=12;assert(!detectPoi(up,[],new Date(t+12*hour).toISOString()).some(p=>p.kind==='fvg-up'));
});
test('a missing lifecycle interval makes an otherwise untaken point ineligible',()=>{
 const d=[bar(t,day,12,8),bar(t+day,day,15,5),bar(t+2*day,day,13,7)];
 const h=[bar(t+3*day+4*hour,4*hour,13,8,10)];
 const points=detectPoi(h,d,new Date(t+3*day+8*hour).toISOString());
 assert(points.filter(p=>!p.retired).every(p=>p.lifecycleCoverage==='gap'));
 const restored=detectPoi([bar(t+3*day,4*hour,13,8,10),...h],d,new Date(t+3*day+8*hour).toISOString());
 assert(restored.filter(p=>!p.retired).every(p=>p.lifecycleCoverage==='complete'));
});
test('closed D1 bridges old H4 gaps but cannot disambiguate an intraday formation day',()=>{
 const h=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+8*hour,4*hour,18,14,16),open:15}];
 const d=[{...bar(t,day,18,8,16),open:10},{...bar(t+day,day,19,15,17),open:16}];
 const p=detectPoi(h,d,new Date(t+2*day).toISOString()).find(p=>p.kind==='fvg-up'&&p.formedAt===h[1].start);
 assert(!p.retired);assert.equal(p.lifecycleCoverage,'gap');
 const complete=[...h,...[12,16,20].map(i=>({...bar(t+i*hour,4*hour,19,15,17),open:16}))];
 const covered=detectPoi(complete,d,new Date(t+2*day).toISOString()).find(q=>q.id===p.id);
 assert.equal(covered.lifecycleCoverage,'complete');
});
test('weekend closure is not a missing weekday and weekly helpers reject future-known/invalid days',()=>{
 const fri=Date.parse('2026-10-09T00:00Z'),d=[bar(fri-2*day,day,12,8),bar(fri-day,day,15,5),bar(fri,day,13,7)];
 const mon=bar(fri+3*day,4*hour,13,8,10);const p=detectPoi([mon],d,new Date(fri+3*day+4*hour).toISOString());assert(p.every(p=>p.lifecycleCoverage==='complete'));
 const week=Array.from({length:5},(_,i)=>bar(t+i*day,day));week[4].availableAt=new Date(t+8*day).toISOString();assert.equal(weeklyBars(week,new Date(t+7*day).toISOString()).length,0);
 week[4].availableAt=week[4].end;week[4].end=new Date(t+6*day).toISOString();assert.equal(weeklyBars(week,new Date(t+7*day).toISOString()).length,0);
});
test('ATR and observed lifecycle reject malformed duration/clock rows',()=>{
 const h=Array.from({length:16},(_,i)=>bar(t+i*4*hour,4*hour));const clean=poiAtr(h,at);
 assert.equal(poiAtr([...h,{...h.at(-1),end:h.at(-1).start,high:100}],at),clean);
});


test('post-close source acquisition is required for H4/D1 points and ATR',()=>{
 const h=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+8*hour,4*hour,18,14,16),open:15}];
 h[2].collectedAt=new Date(t+11*hour).toISOString();h[2].availableAt=at;
 assert.equal(detectPoi(h,[],at).length,0);h[2].collectedAt=h[2].end;assert(detectPoi(h,[],at).some(p=>p.kind==='fvg-up'));
 const d=[bar(t,day,12,8),bar(t+day,day,15,5),bar(t+2*day,day,13,7)];d[2].collectedAt=d[2].start;d[2].availableAt=at;
 assert.equal(detectPoi([],d,at).length,0);
});

test('UTC-midnight H4 confirmation still needs intraday coverage inside a Sydney research day',()=>{
 const start=Date.parse('2026-10-12T12:00:00Z'),h=[bar(start,4*hour,12,8),bar(start+4*hour,4*hour,15,9,14),{...bar(start+8*hour,4*hour,18,14,16),open:15}];
 const d=[{...bar(Date.parse('2026-10-12T20:00:00Z'),day,20,9,17),sessionId:'fx-h4-sydney07-v1',sessionDate:'2026-10-13'}];
 const at=new Date(Date.parse(d[0].end)).toISOString();
 const p=detectPoi(h,d,at).find(p=>p.kind==='fvg-up'&&p.formedAt===h[1].start);
 assert(p&&!p.retired);assert.equal(p.confirmedAt,'2026-10-13T00:00:00.000Z');assert.equal(p.lifecycleCoverage,'gap','The same session D1 range cannot prove post-formation H4 untouched');
});
test('delayed availability cannot extend the observed range of a forming acquisition',()=>{
 const h=[bar(t,4*hour,12,8),bar(t+4*hour,4*hour,15,9,14),{...bar(t+8*hour,4*hour,18,14,16),open:15}];
 const forming={...bar(t+12*hour,4*hour,19,15,17),open:16,collectedAt:new Date(t+14*hour).toISOString(),availableAt:new Date(t+17*hour).toISOString()};
 const after={...bar(t+16*hour,4*hour,20,15,18),open:17};
 const p=detectPoi([...h,forming,after],[],new Date(t+20*hour).toISOString()).find(p=>p.kind==='fvg-up'&&p.formedAt===h[1].start);
 assert(p&&!p.retired);assert.equal(p.lifecycleCoverage,'gap','OHLC acquired at14 cannot cover14–16 merely because imported at17');
});

test('a swing leaves untouched zones at its first boundary touch without requiring a break',()=>{
 const d=[bar(t,day,12,8),bar(t+day,day,15,5),bar(t+2*day,day,13,7)];
 const touch={...bar(t+3*day,4*hour,15,8,12),availableAt:new Date(t+3*day+hour).toISOString()};
 const points=detectPoi([touch],d,touch.availableAt),high=points.find(p=>p.kind==='swing-high');
 assert.equal(high.touchAt,touch.start);assert(high.retired,'Equality consumes the untouched level; the owner evaluates the reaction');
 assert(!points.find(p=>p.kind==='swing-low').retired);
});
