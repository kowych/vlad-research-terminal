import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {forwardRate,calculateRateExpectations,rateExpectationsMethod:m}=await import(moduleUrl(new URL('../../lib/research/rate-expectations.ts',import.meta.url)));
const cutoff='2026-10-20T10:00:00Z';
function data(){
 const rows=[];for(let i=0;i<30;i++){const d=new Date('2026-09-21T00:00:00Z');d.setUTCDate(d.getUTCDate()+i);const date=d.toISOString().slice(0,10);
  for(const month of m.tenorMonths)rows.push({id:`${date}-${month}`,seriesId:`s${month}`,economy:'gb',currency:'GBP',source:'bank-of-england',external:`BOE:OIS:SPOT:${month}M`,date,value:String(3+month*.1+i*.01),unit:m.inputUnit,knownAt:'2026-10-20T09:00:00Z',vintage:'2026-10-20',publishedAt:null,snapshotIds:['original'],metadata:{method:m.sourceContract,marketDate:date,benchmark:'SONIA',curve:'OIS zero',tenorMonths:month,compounding:'continuous',dayCount:'ACT/365F',curveContentHash:i.toString(16).padStart(64,'0')}});
 }return rows;
}
const checks=m.tenorMonths.map(month=>({seriesId:`s${month}`,status:'updated',checkedAt:'2026-10-20T09:00:00Z'}));
const current=rows=>rows.filter(p=>p.date==='2026-10-20');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('zero yields produce the forward period rate, not a zero yield or target',()=>{
 const rows=current(data()).map(p=>({...p,value:'4'}));const f=forwardRate(rows);
 close(f.percent,400*Math.expm1(.01));assert.deepEqual(f.evidenceIds,['2026-10-20-6','2026-10-20-9']);
 assert.notEqual(f.percent,4);assert.throws(()=>forwardRate(rows,200),/unsupported-forward-window/);
});
test('fixed-window repricing plus roll-down equals rolling change with full lineage',()=>{
 const b=calculateRateExpectations(data(),checks,cutoff);assert.equal(b.gbp.status,'calculated');assert.equal(b.scoreUse,true);assert.deepEqual(b.coverage.supported,['GBP','USD','EUR','JPY']);assert.equal(b.coverage.missing.length,3);
 for(const c of b.gbp.changes){assert.deepEqual(c.issues,[]);close(c.rollingBp,c.sameWindowBp+c.rollDownBp);assert.ok(c.rollDownBp>0);assert.ok(c.evidenceIds.includes(c.referenceDate+'-10'));}
});
test('log-discount interpolation agrees with geometric discount-factor interpolation',()=>{
 const rows=current(data()),lag=7,t0=.5+lag/365,t1=.75+lag/365;
 const df=t=>{const lo=rows.filter(p=>p.metadata.tenorMonths/12<=t).at(-1),hi=rows.find(p=>p.metadata.tenorMonths/12>=t),a=lo.metadata.tenorMonths/12,b=hi.metadata.tenorMonths/12,w=(t-a)/(b-a);return Math.exp(-Number(lo.value)/100*a)**(1-w)*Math.exp(-Number(hi.value)/100*b)**w;};
 close(forwardRate(rows,lag).percent,100*(df(t0)/df(t1)-1)/.25);
});
test('missing and mixed curve revisions block without changing any rating',()=>{
 for(const mutate of [rows=>rows.filter(p=>p.id!=='2026-10-20-9'),rows=>rows.map(p=>p.id==='2026-10-20-7'?{...p,metadata:{...p.metadata,curveContentHash:'f'.repeat(64)}}:p)]){
  const b=calculateRateExpectations(mutate(data()),checks,cutoff);assert.equal(b.gbp.status,'blocked');assert.equal(b.gbp.forwardPercent,null);
 }
});
test('bad source, unit, benchmark, numeric value or date binding cannot produce an output',()=>{
 for(const change of [{source:'other'},{unit:'percent'},{value:'NaN'},{value:''},{snapshotIds:[]},{metadata:{} }]){
  const rows=data().map(p=>p.id==='2026-10-20-6'?{...p,...change}:p);assert.equal(calculateRateExpectations(rows,checks,cutoff).gbp.status,'blocked');
 }
});
test('future acquisitions, vintages and publications never enter a cutoff',()=>{
 for(const change of [{knownAt:'2026-10-21'},{vintage:'2026-10-21'},{publishedAt:'2026-10-21'}]){
  const rows=data().map(p=>p.date==='2026-10-20'?{...p,...change}:p),b=calculateRateExpectations(rows,checks,cutoff);assert.equal(b.gbp.date,'2026-10-19');assert.ok(b.gbp.evidenceIds.every(id=>!id.startsWith('2026-10-20')));
 }
});
test('failed, future or expired source checks and old references block only expectations',()=>{
 for(const change of [{status:'failed'},{checkedAt:'2026-10-21'},{checkedAt:'2026-10-18'}])assert.equal(calculateRateExpectations(data(),checks.map(c=>({...c,...change})),cutoff).gbp.status,'blocked');
 const old=data().filter(p=>p.date<'2026-10-15');assert.ok(calculateRateExpectations(old,checks,cutoff).gbp.issues.includes('stale-curve'));
});
test('short or sparse history leaves deltas absent while retaining the supported current value',()=>{
 const b=calculateRateExpectations(current(data()),checks,cutoff);assert.equal(b.gbp.status,'calculated');assert.ok(b.gbp.changes.every(c=>c.issues.includes('insufficient-history')&&c.sameWindowBp===null));
});

const {forwardDiscountRate,rateExpectationsDiscountMethod:dm}=await import(moduleUrl(new URL('../../lib/research/rate-expectations.ts',import.meta.url)));
function discounts(currency='USD'){
 const def=dm.curves[currency],out=[];
 for(let i=0;i<30;i++){const d=new Date('2026-09-21T00:00:00Z');d.setUTCDate(d.getUTCDate()+i);const date=d.toISOString().slice(0,10);
  for(const n of dm.offsetDays)out.push({id:`${currency}-${date}-${n}`,seriesId:`${currency}-${n}`,economy:def.economy,currency,source:'eurex-clearing',external:`EUREX:${def.curve}:S:${n}D`,date,value:String(Math.exp(-(.04+i*.0001)*n/365)),unit:'discount factor',knownAt:'2026-10-20T09:00:00Z',vintage:'2026-10-20',publishedAt:null,snapshotIds:['original'],metadata:{method:dm.sourceContract,marketDate:date,benchmark:def.benchmark,curve:def.curve,offsetDays:n,valueType:'S',curveContentHash:i.toString(16).padStart(64,'0'),fileSha256:'a'.repeat(64),valuationTimestamp:date+' 23:59:00'}});
 }return out;
}
const dfChecks=rows=>rows.map(p=>({seriesId:p.seriesId,status:'updated',checkedAt:'2026-10-20T09:00:00Z'}));
test('overnight discount factors produce standardized forwards independently per currency',()=>{
 const rows=['USD','EUR','JPY'].flatMap(c=>discounts(c));const b=calculateRateExpectations([...data(),...rows],[...checks,...dfChecks(rows)],cutoff);
 assert.deepEqual(b.gbp,calculateRateExpectations(data(),checks,cutoff).gbp);
 for(const currency of ['USD','EUR','JPY']){const g=b.currencies[currency];assert.equal(g.status,'calculated');close(g.forwardPercent,400*Math.expm1(.0429*.25));for(const c of g.changes)close(c.rollingBp,c.sameWindowBp+c.rollDownBp);}
 assert.equal(b.scoreUse,true);
});
test('a missing, stale, misidentified or mixed revision blocks that currency only',()=>{
 const rows=discounts(),last=p=>p.date==='2026-10-20';
 for(const edit of [r=>r.filter(p=>!(last(p)&&p.metadata.offsetDays===182)),r=>r.map(p=>last(p)&&p.metadata.offsetDays===182?{...p,metadata:{...p.metadata,curveContentHash:'f'.repeat(64)}}:p),r=>r.map(p=>last(p)?{...p,unit:'percent'}:p),r=>r.filter(p=>p.date<'2026-10-15')])assert.equal(calculateRateExpectations(edit(rows),dfChecks(rows),cutoff).currencies.USD.status,'blocked');
 assert.equal(calculateRateExpectations(rows,dfChecks(rows).map(c=>({...c,status:'failed'})),cutoff).currencies.USD.status,'blocked');
});
test('future-known discount curves are excluded; sparse histories never invent deltas',()=>{
 const rows=discounts(),future=rows.map(p=>p.date==='2026-10-20'?{...p,knownAt:'2026-10-21'}:p);
 assert.equal(calculateRateExpectations(future,dfChecks(rows),cutoff).currencies.USD.date,'2026-10-19');
 const g=calculateRateExpectations(current(rows),dfChecks(rows),cutoff).currencies.USD;assert.equal(g.status,'calculated');assert.ok(g.changes.every(c=>c.sameWindowBp===null));
 assert.throws(()=>forwardDiscountRate(current(rows),'USD',200),/unsupported-forward-window/);
});
