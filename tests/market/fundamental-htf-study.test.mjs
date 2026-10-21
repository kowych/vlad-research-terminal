import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dayShift} from '../../lib/research/fundamental-pair-study.mjs';
import {basket,decisionAt,runHtfStudy,htfSummary,zeroReturn} from '../../lib/research/fundamental-htf-study.mjs';
const config=JSON.parse(readFileSync(new URL('../../data/fundamental-htf-study-v1.json',import.meta.url)));
const method=JSON.parse(readFileSync(new URL('../../data/monetary-support-v1.json',import.meta.url)));
function fixture(){
 const input={rates:{},fx:{}};
 for(const [i,c] of config.currencies.entries()){
  input.rates[c]=[];input.fx[c]=[];
  for(let d='2016-01-01';d<='2026-06-30';d=dayShift(d,1)){
   input.rates[c].push({date:d,value:i*.5+Number(d.slice(0,4)-2016)*i*.1,id:c+'r'+d});
   if(![0,6].includes(new Date(d+'T12:00:00Z').getUTCDay()))input.fx[c].push({date:d,value:c==='USD'?1:Math.exp(i*.00001*input.fx[c].length),id:c+'f'+d});
  }
 }
 return input;
}
test('six-month outcomes use July/January, never the three-month exit',()=>{
 const {rows}=runHtfStudy(fixture(),config,method);
 for(const h of [1,3,6]){
  const set=rows.filter(r=>r.period==='primary'&&r.unit==='AUD/NZD'&&r.rule==='level'&&r.horizon===h);
  assert.equal(set.length,36/h);
  for(let i=1;i<set.length;i++)assert.ok(set[i].entry>=set[i-1].exit);
  assert.equal(Number(set[0].exit.slice(5,7)),h+1);
 }
});
test('future policy/FX changes cannot change score signals or prior momentum',()=>{
 const input=fixture(),before=decisionAt(input,config,method,'2024-01-01');
 const old=runHtfStudy(input,config,method).rows.find(r=>r.entry==='2024-01-01'&&r.unit==='AUD/NZD'&&r.rule==='gap-change'&&r.horizon===6);
 for(const c of config.currencies){for(const p of input.rates[c])if(p.date>before.now.cutoff)p.value=99;for(const p of input.fx[c])if(p.date>='2024-01-01')p.value*=2;}
 assert.deepEqual(decisionAt(input,config,method,'2024-01-01'),before);
 const after=runHtfStudy(input,config,method).rows.find(r=>r.entry===old.entry&&r.unit===old.unit&&r.rule===old.rule&&r.horizon===6);
 assert.equal(after.feature,old.feature);assert.equal(after.momentumDirection,old.momentumDirection);
});
test('score gap change is the difference of score changes; weak levels can improve',()=>{
 const decision=decisionAt(fixture(),config,method,'2024-01-01');
 const [a,b]=['AUD','NZD'];
 assert.ok(Math.abs((decision.now.scores[a]-decision.now.scores[b])-(decision.prior.scores[a]-decision.prior.scores[b])-(decision.changes[a]-decision.changes[b]))<1e-12);
 const i=fixture();for(const p of i.rates.USD)if(p.date>'2023-08-01')p.value=1;
 const d=decisionAt(i,config,method,'2024-02-01');assert.ok(d.now.scores.USD<5);assert.ok(d.changes.USD>0);
});
test('a missing policy regime is withheld, not zero or a subset comparison',()=>{
 const i=fixture();i.rates.AUD=i.rates.AUD.filter(p=>p.date<'2023-12-01'||p.date>'2024-02-01');
 assert.equal(decisionAt(i,config,method,'2024-01-01'),null);
 const result=runHtfStudy(i,config,method);assert.ok(result.skips.some(r=>r.month==='2024-01'&&r.reason==='policy-history-gap'));
 assert.ok(!result.rows.some(r=>r.month==='2024-01'));
});
test('cross and currency baskets are invariant to a common time-varying numeraire',()=>{
 const i=fixture(),a=runHtfStudy(i,config,method);
 for(const c of config.currencies)for(const p of i.fx[c])p.value*=Math.exp(Number(p.date.slice(0,4)-2016)*.03);
 const b=runHtfStudy(i,config,method);assert.equal(a.rows.length,b.rows.length);
 for(let k=0;k<a.rows.length;k++)assert.ok(Math.abs(a.rows[k].logReturnPct-b.rows[k].logReturnPct)<1e-10);
 assert.equal(basket({USD:1,EUR:3,JPY:5},'USD'),-3);
});
test('missing common exit is skipped and cannot create a synthetic price',()=>{
 const i=fixture();i.fx.AUD=i.fx.AUD.filter(p=>!p.date.startsWith('2024-07'));
 const r=runHtfStudy(i,config,method);assert.ok(r.skips.some(r=>r.month==='2024-01'&&r.horizon===6&&r.reason==='missing-forward-price'));
 assert.ok(!r.rows.some(r=>r.entry==='2024-01-01'&&r.horizon===6));
});
test('cluster intervals do not tighten with duplicate pairs; six-date intervals are withheld',()=>{
 const rows=Array.from({length:36},(_,i)=>({entry:`202${3+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}-01`,unit:'AUD/NZD',horizon:1,direction:i%5?1:0,hit:i%3?1:0,logReturnPct:i%3?1:-2,signedLogReturnPct:i%3?1:-2,momentumDirection:1,policyDirection:-1}));
 const a=htfSummary(rows,config),b=htfSummary([...rows,...rows.map(r=>({...r,unit:'duplicate'}))],config);
 assert.deepEqual(a.intervals,b.intervals);
 const few=htfSummary(rows.slice(0,6).map(r=>({...r,horizon:6})),config);assert.equal(few.intervalStatus,'too-few-decision-dates');assert.equal(few.intervals.hitRate,null);
});
test('neutral controls are excluded from matched comparisons; neutral signals stay in coverage',()=>{
 const rows=[{entry:'2024-01-01',horizon:1,unit:'AUD/NZD',direction:1,hit:1,logReturnPct:2,signedLogReturnPct:2,policyDirection:0,momentumDirection:-1},{entry:'2024-02-01',horizon:1,unit:'AUD/NZD',direction:0,hit:null,logReturnPct:1,signedLogReturnPct:0,policyDirection:1,momentumDirection:1}];
 const s=htfSummary(rows,config);assert.equal(s.observations,2);assert.equal(s.active,1);assert.equal(s.policyMatched,0);assert.equal(s.policyHitRate,null);assert.equal(s.momentumMatched,1);assert.equal(s.momentumExcessLogPct,4);
});


test('floating-point zero returns are neutral outcomes, never a directional success',()=>{
 assert.equal(zeroReturn(2.1760371282653068e-14,config),0);assert.equal(zeroReturn(-2.1760371282653068e-14,config),0);
 assert.equal(zeroReturn(.000001,config),.000001);
 const i=fixture();for(const c of config.currencies)for(const p of i.fx[c])p.value=1;
 const r=runHtfStudy(i,config,method);assert.ok(r.rows.every(r=>r.logReturnPct===0&&r.momentumDirection===0));
 assert.ok(r.rows.filter(r=>r.direction!==0).every(r=>r.hit===0));
});
