import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {mergeRows,snapshotBars,previousSessions,warsawInstant,nextSession} from '../../lib/research/bias-data.mjs';
import {signalsForDate,outcome,biasDirection,savedAvailability,periodFor} from '../../lib/research/bias-replay.mjs';
import {blockInterval,summarize} from '../../lib/research/bias-summary.mjs';
import {csv,renderReport} from '../../lib/research/bias-report.mjs';
import {calculateTracker} from '../../lib/fx-tracker/calculations.js';
import {runNativeD1} from '../../lib/research/bias-native.mjs';
const config=JSON.parse(readFileSync(new URL('../../data/bias-study-v1.json',import.meta.url)));
function history(date='2024-04-16'){
 const out={};for(const [i,pair] of config.instruments.entries()){
  const rows=[];for(const [d,day] of [...previousSessions(date,24).reverse(),date,nextSession(date),nextSession(date,2),nextSession(date,3),nextSession(date,4),nextSession(date,5)].entries())for(let h=0;h<24;h++){
   const inverse=pair==='EUR/USD'||pair==='GBP/USD',price=(i+1)*100*Math.pow(inverse?.997:1.003,d+h/24);rows.push([day+` ${String(h).padStart(2,'0')}:00:00`,price,price*1.001,price*.999,price*1.0005]);
  }out[pair]=mergeRows([rows]);
 }return out;
}
test('reject conflicting overlap, preserve invalid-bar evidence and drop weekends',()=>{
 const r=['2024-04-16 00:00:00',10,11,9,10];assert.throws(()=>mergeRows([[r],[[r[0],10,12,9,10]]]),/Conflicting/);
 const x=mergeRows([[r,r,['2024-04-16 01:00:00',10,9,8,10],['2024-04-20 00:00:00',10,11,9,10]]]);assert.equal(x.stats.duplicates,1);assert.equal(x.stats.invalid,1);assert.equal(x.stats.weekend,1);assert.ok(x.errors.has('2024-04-16 01:00:00'));
});
test('Warsaw decision clock crosses DST correctly; horizons skip weekends',()=>{
 assert.equal(warsawInstant('2024-01-15'),'2024-01-15T13:02:00.000Z');assert.equal(warsawInstant('2024-07-15'),'2024-07-15T12:02:00.000Z');assert.equal(nextSession('2024-04-19'),'2024-04-22');
});
test('partial D1 uses exactly ended hours and cannot see future OHLC or future validity',()=>{
 const h=history(),before=signalsForDate(h,'2024-04-16',config);assert.ok(before.length>0);
 for(const s of Object.values(h)){const day=s.days.get('2024-04-16');for(let hour=14;hour<24;hour++)day.set(hour,[`2024-04-16 ${hour}:00:00`,1,1e9,.01,8e8]);s.errors.add('2024-04-16 18:00:00');}
 assert.deepEqual(signalsForDate(h,'2024-04-16',config),before);
 const bars=snapshotBars(h['XAU/USD'],'2024-04-16',20,config);assert.equal(bars.length,21);assert.equal(bars[0].close,h['XAU/USD'].days.get('2024-04-16').get(13)[4]);
});
test('missing historical or current hour prevents fallback and forward-fill',()=>{
 const h=history(),s=h['XAU/USD'];s.days.get('2024-04-16').delete(8);assert.equal(snapshotBars(s,'2024-04-16',20,config),null);
 const other=history()['XAU/USD'];other.days.delete('2024-04-15');assert.equal(snapshotBars(other,'2024-04-16',20,config),null);
});
test('gold with a missing DXY dependency is withheld; independent two-candle remains available',()=>{
 const h=history();h['USD/CHF'].days.delete('2024-04-15');const sig=signalsForDate(h,'2024-04-16',config);assert.ok(!sig.some(s=>s.pair==='XAU/USD'));assert.ok(sig.some(s=>s.pair==='EUR/USD'));assert.equal(sig.find(s=>s.pair==='EUR/USD').bias,null);
});
test('research ablation changes only scoring and does not mutate production inputs',()=>{
 const h=history(),pairs=Object.fromEntries(config.instruments.map(p=>[p,snapshotBars(h[p],'2024-04-16',20,config)])),input={pairs},before=structuredClone(input),now=warsawInstant('2024-04-16');
 const normal=calculateTracker(input,now),explicit=calculateTracker(input,now,{}),noTwo=calculateTracker(input,now,{excludeTwoCandle:true});assert.deepEqual(normal,explicit);assert.deepEqual(input,before);
 assert.ok(normal.cards.some((c,i)=>c.verdict!==noTwo.cards[i].verdict));for(const c of normal.cards){const a=noTwo.cards.find(x=>x.pair===c.pair);assert.deepEqual(c.closeBias,a.closeBias);assert.deepEqual(c.metrics,a.metrics);assert.equal(c.score,a.score);assert.equal(c.state,a.state);assert.ok([-1,0,1].includes(biasDirection(c)));}
});
test('outcome uses future opening, excludes exit-bar extremes and rejects invalid windows',()=>{
 const s=history()['XAU/USD'],before=outcome(s,'2024-04-16',1,10,config),exit=s.days.get('2024-04-17').get(15);assert.ok(!before.skip);
 s.days.get('2024-04-17').set(15,[exit[0],exit[1],1e8,.01,exit[1]]);assert.deepEqual(outcome(s,'2024-04-16',1,10,config),before);
 s.days.get('2024-04-17').delete(15);assert.equal(outcome(s,'2024-04-16',1,10,config).skip,'missing-entry-or-exit');assert.equal(outcome(s,'2024-04-16',1,0,config).skip,'invalid-atr');
});
test('availability includes publication and input acquisition; split boundaries purge outcomes',()=>{
 assert.equal(savedAvailability({asOf:'2024-01-01T10:00:00Z',publishedAt:'2024-01-01T10:00:01Z',inputs:[{availableAt:'2024-01-01T10:00:02Z'}]}),'2024-01-01T10:00:02.000Z');
 assert.equal(periodFor('2024-12-30','2025-01-02',config),'boundary-purged');assert.equal(periodFor('2026-01-02','2026-01-05',config),'chronological-test');
});
test('costs apply only to active signals; paired benchmark keeps neutral dates',()=>{
 const common={pair:'XAU/USD',horizon:1,period:'development',maeAtr:.5,mfeAtr:1};const rows=[];for(const [i,date] of ['2024-04-15','2024-04-16'].entries())for(const method of ['two-candle','ma20']){const direction=method==='ma20'?1:i;rows.push({...common,date,method,direction,grossAtr:direction*.2});}
 const result=summarize(rows,rows.map(r=>r.date),config).find(r=>r.method==='two-candle'&&r.period==='all');assert.equal(result.active,1);assert.equal(result.eligible,2);const c=result.costs.find(c=>c.costAtr===.05);assert.ok(Math.abs(c.allMeanAtr-.075)<1e-12);assert.ok(Math.abs(c.deltaVsMa20Atr+.075)<1e-12);
});
test('calendar-block intervals are deterministic and preserve sparse dates',()=>{
 const grid=Array.from({length:100},(_,i)=>String(i)),values=new Map(grid.filter((_,i)=>i%3!==0).map(k=>[k,.2]));const a=blockInterval(values,grid);assert.deepEqual(a,blockInterval(values,grid));assert.ok(a.every(v=>Math.abs(v-.2)<1e-12));assert.equal(blockInterval(new Map([['a',1]]),grid),null);
});
test('report escapes external metadata and CSV quotes; no remote scripts',()=>{
 const html=renderReport({manifest:{config:{...config,limitations:['<script>alert(1)</script>']},engineSha256:'abc',sessionPolicy:'test'},summary:[],ablation:[],saved:null});assert.ok(!html.includes('<script>alert(1)</script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('src="http'));assert.equal(csv([{a:'x"y',b:1}]),'"a","b"\n"x""y","1"\n');
});
test('native D1 study enters the next opening; it never reports general Bias',()=>{
 const vault=mkdtempSync(path.join(os.tmpdir(),'bias-native-test-')),dir=path.join(vault,'morning-digest/backtest_data');mkdirSync(dir,{recursive:true});
 const dates=[...previousSessions('2024-04-16',30).reverse(),'2024-04-16',nextSession('2024-04-16'),nextSession('2024-04-16',2),nextSession('2024-04-16',3),nextSession('2024-04-16',4),nextSession('2024-04-16',5)];
 const rows=dates.map((date,i)=>({date,o:100+i,h:101+i,l:99+i,c:100.5+i}));
 for(const sym of ['XAUUSD','GBPUSD','AUDUSD'])writeFileSync(path.join(dir,sym+'.json'),JSON.stringify(rows));
 const result=runNativeD1(vault,config),row=result.rows.find(r=>r.pair==='XAU/USD'&&r.date==='2024-04-16'&&r.horizon===1&&r.method==='two-candle');
 assert.equal(row.entry,131);assert.equal(row.exit,131.5);assert.equal(row.grossAtr,.25);assert.equal(row.direction,1);assert.ok(!result.rows.some(r=>r.method==='price-bias'));assert.equal(result.sources.length,3);
});
