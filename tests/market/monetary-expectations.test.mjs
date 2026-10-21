import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {combineMonetaryExpectations:combine}=await import(moduleUrl(new URL('../../lib/research/monetary-expectations.ts',import.meta.url)));
const currencies=['USD','EUR','GBP','NZD','JPY','AUD','CAD','CHF','PLN'],cutoff='2026-10-20T12:00:00.000Z';
const packet=()=>({version:'monetary-evidence-v1',cutoff,method:{version:'monetary-support-v4'},rows:currencies.map((currency,i)=>({currency,rate:1+i*.5,change:i*.1,score:5,unroundedScore:5,scoreChange:0,evidence:[]})),issues:[],calculations:{baseline:'policy'}});
const expectations=()=>({cutoff,method:{startYears:.5,endYears:.75},discountMethod:{startYears:.5,endYears:.75},currencies:Object.fromEntries(['USD','EUR','GBP','JPY'].map((currency,i)=>[currency,{status:'calculated',date:'2026-10-19',forwardPercent:2+i*.5,evidenceIds:[currency+'-forward'],source:'native',benchmark:currency,methodVersion:'v1'}]))});
test('forward evidence never changes the nine-currency policy baseline, score or historical delta',()=>{
 const before=packet(),g=combine(before,expectations());assert.equal(g.version,'monetary-evidence-v1');assert.deepEqual(g.issues,[]);
 for(let i=0;i<currencies.length;i++){const {expectation,...row}=g.rows[i];assert.deepEqual(row,before.rows[i]);if(['USD','EUR','GBP','JPY'].includes(row.currency))assert(expectation.evidenceIds.includes(row.currency+'-forward'));else assert.equal(expectation,undefined);}
 assert.deepEqual(g.calculations,before.calculations);assert(before.rows.every(r=>!r.expectation));
});
test('failed, missing, future or invalid forwards stay absent without blocking policy scores',()=>{
 for(const edit of [f=>({...f,status:'blocked'}),f=>({...f,forwardPercent:null}),f=>({...f,forwardPercent:NaN}),f=>({...f,evidenceIds:[]}),f=>({...f,date:'invalid'}),f=>({...f,date:'2026-10-22'})]){const f=expectations();f.currencies.JPY=edit(f.currencies.JPY);const g=combine(packet(),f);assert.equal(g.rows.find(r=>r.currency==='JPY').expectation,undefined);assert(g.expectationIssues.includes('JPY: forward evidence unavailable'));assert.deepEqual(g.issues,[]);assert.deepEqual(g.calculations,packet().calculations);}
});
test('required policy blockers and exact cutoff remain binding',()=>{const p=packet();assert.equal(combine(p,{cutoff,currencies:{}}),p);assert.throws(()=>combine(p,{...expectations(),cutoff:'2026-10-21'}),/cutoff/);const g=combine({...p,issues:['NZD: reference gap']},expectations());assert.deepEqual(g.issues,['NZD: reference gap']);});

test('each forward retains its own source horizon rather than inheriting another currency contract',()=>{const e=expectations();e.discountMethod={startYears:.75,endYears:1};const r=combine(packet(),e).rows;assert.equal(r.find(r=>r.currency==='GBP').expectation.startYears,.5);assert.equal(r.find(r=>r.currency==='JPY').expectation.startYears,.75);assert.equal(r.find(r=>r.currency==='JPY').expectation.endYears,1);});
