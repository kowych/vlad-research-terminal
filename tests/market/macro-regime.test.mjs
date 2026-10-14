import assert from 'node:assert/strict';import {test} from 'node:test';
import {loadModule} from '../fx-tracker/module-loader.mjs';
const {assessUsMacro,MACRO_RULES}=await loadModule('../../lib/market/macro-regime.ts');
const at='2026-10-06T12:00:00Z';
const row=(indicator,externalId,unit,frequency,period,value,id=period+externalId)=>({id,seriesId:externalId,indicator,externalId,source:'fred',sourceType:'official',unit,frequency,periodStart:period,periodEnd:null,vintage:'2026-09-15',availableAt:'2026-09-15T12:00:00Z',publishedAt:null,value});
export const observations=[row('core-cpi','CPILFESL','index','monthly','2026-08-01',120),row('core-cpi','CPILFESL','index','monthly','2025-08-01',100),row('core-cpi','CPILFESL','index','monthly','2026-05-01',117),row('core-cpi','CPILFESL','index','monthly','2025-05-01',100),row('unemployment-rate','UNRATE','percent','monthly','2026-08-01',5),row('unemployment-rate','UNRATE','percent','monthly','2026-05-01',4.6),row('policy-rate','DFF','percent','daily','2026-09-14',4),row('policy-rate','DFF','percent','daily','2026-06-16',4.5)];
test('explicit mixed dimensions, unit-safe YoY/3M and pinned observations',()=>{const out=assessUsMacro(observations,at);assert.equal(out.rules,MACRO_RULES);assert.equal(out.status,'available');assert.deepEqual(out.dimensions.map(d=>d.state),['Rising','Weakening','Falling']);assert.deepEqual(out.dimensions.map(d=>d.change),[3,0.4,-0.5]);assert.equal(out.inputs.length,8);assert.match(out.dimensions[2].reason,/not the FOMC target/);assert.equal('direction' in out,false);});
test('future availability/vintage/publication, annual/wrong unit/provider cannot enter current context',()=>{
 for(const changed of [{availableAt:'2026-10-07T00:00:00Z'},{vintage:'2026-10-07'},{publishedAt:'2026-10-07T00:00:00Z'},{sourceType:'bootstrap'},{frequency:'annual'},{unit:'percent'},{externalId:'UNREVIEWED'}]){const out=assessUsMacro([{...observations[0],...changed},...observations.slice(1)],at);assert.notEqual(out.dimensions[0].status,'available');}
 assert.equal(assessUsMacro([],at).status,'missing');assert.throws(()=>assessUsMacro([],'invalid'),/asOf/);
});
test('freshness, exact reference-month bases and descriptive threshold boundaries',()=>{
 assert.equal(assessUsMacro(observations,'2027-02-01T00:00:00Z').status,'missing');
 const gap=observations.map(r=>r.periodStart==='2025-08-01'?{...r,periodStart:'2025-07-01'}:r);assert.equal(assessUsMacro(gap,at).dimensions[0].status,'insufficient');
 const shifted=observations.map(r=>r.externalId==='UNRATE'&&r.periodStart==='2026-08-01'?{...r,value:4.8}:r);assert.equal(assessUsMacro(shifted,at).dimensions[1].state,'Weakening');
 const stable=observations.map(r=>r.externalId==='DFF'?{...r,value:4}:r);assert.equal(assessUsMacro(stable,at).dimensions[2].state,'Broadly stable');
});
test('latest known vintage selected; historical context excludes revised observation',()=>{const revised={...observations[0],id:'revision-2',value:119,vintage:'2026-10-06',availableAt:'2026-10-06T11:00:00Z'};const history=assessUsMacro([...observations,revised],'2026-10-06T10:00:00Z'),current=assessUsMacro([...observations,revised],at);assert.equal(history.dimensions[0].change,3);assert.equal(current.dimensions[0].change,2);assert.ok(current.inputs.some(r=>r.id==='revision-2'));});
