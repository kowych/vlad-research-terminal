import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pairsOf,asOf,features,direction,pairPrice,runStudy,summary,monetaryScores,calendarMonthShift,dayShift} from '../../lib/research/fundamental-pair-study.mjs';
const config=JSON.parse(readFileSync(new URL('../../data/fundamental-pair-study-v1.json',import.meta.url)));
function fixture(){
 const input={rates:{},fx:{}};
 for(const [i,c] of config.currencies.entries()){
  input.rates[c]=[];input.fx[c]=[];
  for(let d='2022-01-01';d<='2026-05-01';d=dayShift(d,1)){
   input.rates[c].push({date:d,value:i*.7+Number(d.slice(0,4))*.01,id:c+'r'+d});
   if(![0,6].includes(new Date(d+'T12:00:00Z').getUTCDay()))input.fx[c].push({date:d,value:c==='USD'?1:Math.exp(i*.0001*input.fx[c].length),id:c+'f'+d});
  }
 }
 return input;
}
test('seven currencies generate exactly 21 unique unordered pairs including AUD/NZD',()=>{
 const p=pairsOf(config.currencies);assert.equal(p.length,21);assert.equal(new Set(p.map(x=>[x.base,x.quote].sort().join(''))).size,21);assert.ok(p.some(x=>x.pair==='AUD/NZD'));
});
test('as-of cannot select future policy; stale or absent regimes have no value',()=>{
 const p=[{date:'2024-01-01',value:1},{date:'2024-02-01',value:99}];assert.equal(asOf(p,'2024-01-15'),null);assert.equal(asOf(p,'2024-01-05').value,1);assert.equal(asOf(p,'2023-12-31'),null);
 assert.equal(calendarMonthShift('2024-08-31',-6),'2024-02-29');
});
test('signals are unchanged by future policy and price outcomes; policy lag is enforced',()=>{
 const input=fixture(),before=features(input,config,'2024-06-03');
 for(const c of config.currencies){for(const p of input.rates[c])if(p.date>'2024-05-20')p.value=99;for(const p of input.fx[c])if(p.date>='2024-06-03')p.value=999;}
 assert.deepEqual(features(input,config,'2024-06-03'),before);assert.equal(before.cutoff,'2024-05-20');
});
test('level, change and agreement remain distinct and neutral below fixed thresholds',()=>{
 assert.equal(direction('level',2,-1,1,config),1);assert.equal(direction('change',2,-1,1,config),-1);assert.equal(direction('agreement',2,-1,1,config),0);
 assert.equal(direction('agreement',1,.5,1,config),1);assert.equal(direction('level',.99,1,1,config),0);assert.equal(direction('change',2,.49,1,config),0);
});
test('pair orientation uses quote units per base and reciprocal log returns cancel',()=>{
 const i=fixture(),date='2024-06-03',a=pairPrice(i,'AUD','NZD',date),b=pairPrice(i,'NZD','AUD',date);assert.ok(Math.abs(a.value*b.value-1)<1e-12);
 const later='2024-07-01';assert.ok(Math.abs(Math.log(pairPrice(i,'AUD','NZD',later).value/a.value)+Math.log(pairPrice(i,'NZD','AUD',later).value/b.value))<1e-12);
});
test('monthly/quarterly windows do not overlap; all pairs have matched signal dates',()=>{
 const result=runStudy(fixture(),config),rows=result.rows.filter(r=>r.period==='primary'&&r.rule==='level'&&r.pair==='AUD/NZD');
 for(const h of ['month','quarter']){const a=rows.filter(r=>r.horizon===h);assert.equal(a.length,h==='month'?36:12);for(let n=1;n<a.length;n++)assert.ok(a[n].entry>=a[n-1].exit);}
 assert.equal(new Set(result.rows.filter(r=>r.period==='primary').map(r=>r.pair)).size,21);
});
test('duplicating dependent pairs does not manufacture narrower time-block intervals',()=>{
 const rows=Array.from({length:36},(_,i)=>({month:`202${3+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`,horizon:'month',pair:'AUD/NZD',direction:i%5?1:0,hit:i%3?1:0,signedLogReturnPct:i%3?1:-2,momentumHit:0,deltaMomentumSignedPct:i%3?1:-2}));
 const a=summary(rows,config),b=summary([...rows,...rows.map(r=>({...r,pair:'duplicate'}))],config);assert.deepEqual(a.intervals,b.intervals);assert.equal(a.decisionMonths,36);assert.equal(b.active,a.active*2);
});

test('monetary score is bounded, peer-relative and preserves raw gaps before clipping',()=>{
 const rates=Object.fromEntries(config.currencies.map((c,i)=>[c,i-3])),changes=Object.fromEntries(config.currencies.map(c=>[c,0]));
 const scores=monetaryScores(rates,changes,config.monetaryMethod);assert.equal(scores.NZD,5);assert.equal(scores.USD,.5);assert.equal(scores.CAD,9.5);
 const shifted=monetaryScores(Object.fromEntries(Object.entries(rates).map(([c,v])=>[c,v+10])),changes,config.monetaryMethod);assert.deepEqual(scores,shifted);
 assert.throws(()=>monetaryScores({USD:1},{USD:0},config.monetaryMethod),/Incomplete/);
});
