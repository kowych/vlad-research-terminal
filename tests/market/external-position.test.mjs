import test from 'node:test';import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {calculateExternalPosition,externalContracts}=await import(moduleUrl(new URL('../../lib/research/external-position.ts',import.meta.url)));
const cutoff='2026-10-16T12:00:00Z',periods=['2025-07-01','2025-10-01','2026-01-01','2026-04-01'],ends=['2025-09-30','2025-12-31','2026-03-31','2026-06-30'];
const fixture=economy=>{
 const c=externalContracts[economy],make=(d,values)=>({seriesId:d.external,externalId:d.external,sourceSlug:d.source,indicator:d.indicator,unit:d.unit,frequency:'quarterly',points:values.map((value,i)=>({id:d.external+':'+i,period:periods[i],periodEnd:ends[i],value:String(value),unit:d.unit,unitBasis:'observation-payload',publishedAt:'2026-09-01T00:00:00Z',knownAt:'2026-10-16T08:00:00Z',vintage:'2026-09-01'}))});
 const all=[make(c.gdp,Array(4).fill(c.gdpDivisor*200/(c.gdpScale??1))),make(c.account,[-1,-2,-3,-4]),make(c.position,Array(4).fill(-400))];
 if(c.publishedRatios)all.push(make(c.publishedRatios.account,Array(4).fill('-1.3')),make(c.publishedRatios.position,Array(4).fill('-50.0')));
 return all;
};
test('quarterly flows use four complete quarters and one quarter-end stock, with exact lineage',()=>{
 for(const economy of ['gb','nz']){
  const history=fixture(economy),before=structuredClone(history),r=calculateExternalPosition(economy,history,cutoff);
  assert.equal(r.status,'calculated');assert.equal(r.result.nominalGdpTtm,'800');assert.equal(r.result.currentAccountTtm,'-10');assert.equal(r.result.netInternationalInvestmentPosition,'-400');
  assert.equal(r.result.currentAccountGdpPercent,'-1.25');assert.equal(r.result.niipGdpPercent,'-50');assert.equal(r.result.windowStart,'2025-07-01');assert.equal(r.result.windowEnd,'2026-06-30');
  assert.equal(r.inputs.filter(p=>p.role==='position').length,1);assert.equal(r.inputs.find(p=>p.role==='position').observationId,history[2].points[3].id);assert.deepEqual(history,before);
 }
});
test('CAD SAAR GDP is divided by four before aggregation; liabilities are inverted only for AUD',()=>{
 const ca=calculateExternalPosition('ca',fixture('ca'),cutoff);assert.equal(ca.result.nominalGdpTtm,'800');assert.equal(ca.result.currentAccountGdpPercent,'-1.25');assert.ok(ca.inputs.filter(p=>p.role==='gdp').every(p=>p.value==='800'&&p.multiplier==='1/4'));
 const au=fixture('au');au[2].points.forEach(p=>p.value='400');const r=calculateExternalPosition('au',au,cutoff);assert.equal(r.result.niipGdpPercent,'-50');assert.equal(r.inputs.find(p=>p.role==='position').value,'400');assert.equal(r.inputs.find(p=>p.role==='position').multiplier,'-1');
 assert.equal(ca.inputs.find(p=>p.role==='position').multiplier,'1');
});
test('native units, source, indicator, frequency, history gaps and duplicate references fail closed',()=>{
 for(const mutate of [h=>h[0].sourceSlug='other',h=>h[0].unit='million CAD, quarterly flow',h=>h[0].indicator='real-gdp-level',h=>h[0].frequency='annual',h=>h[0].points[0].unit='CAD',h=>h[0].points[0].unitBasis='current-series-definition',h=>h[0].points.shift(),h=>h[0].points.push({...h[0].points[0]}),h=>h[1].points.pop()]){
  const h=fixture('ca');mutate(h);const r=calculateExternalPosition('ca',h,cutoff);assert.equal(r.status,'blocked');assert.equal(r.result,null);assert.ok(r.issues.length);
 }
});
test('future knowledge, publication, vintage, partial quarters and nonpositive GDP cannot enter a calculation',()=>{
 for(const mutate of [p=>p.knownAt='2026-10-17T00:00:00Z',p=>p.publishedAt='2026-10-17T00:00:00Z',p=>p.publishedAt='2026-10-16T09:00:00Z',p=>p.vintage='2026-10-17',p=>p.periodEnd='2026-12-31',p=>p.period='2025-08-01',p=>p.value='NaN',p=>p.value='Infinity',p=>p.value='0',p=>p.value='-1']){
  const h=fixture('ca');mutate(h[0].points[0]);assert.equal(calculateExternalPosition('ca',h,cutoff).status,'blocked');
 }
});
test('NZ published ratios must reconcile with the same reference and explicit published precision',()=>{
 const history=fixture('nz'),r=calculateExternalPosition('nz',history,cutoff);assert.equal(r.result.publishedChecks.length,2);
 history[3].points[3].value='-1.4';assert.equal(calculateExternalPosition('nz',history,cutoff).status,'blocked');
 const precision=fixture('nz');precision[3].points[3].value='-1.31';assert.equal(calculateExternalPosition('nz',precision,cutoff).status,'blocked');
 const old=fixture('nz');old[3].points.pop();assert.equal(calculateExternalPosition('nz',old,cutoff).status,'blocked');
});
test('unsupported economies return a specific refusal; exact decimal sums avoid binary float drift',()=>{
 for(const slug of ['unsupported']){const r=calculateExternalPosition(slug,[],cutoff);assert.equal(r.status,'blocked');assert.equal(r.result,null);assert.match(r.issues[0],/not verified/);}
 const h=fixture('gb');h[0].points.forEach(p=>p.value='0.3');h[1].points.forEach(p=>p.value='0.1');h[2].points[3].value='-0.4';const r=calculateExternalPosition('gb',h,cutoff);
 assert.equal(r.result.nominalGdpTtm,'1.2');assert.equal(r.result.currentAccountTtm,'0.4');assert.equal(r.result.currentAccountGdpPercent,'33.333333');assert.equal(r.result.niipGdpPercent,'-33.333333');
});

test('USD preserves billion-unit SAAR GDP and converts scale and frequency explicitly',()=>{
 const h=fixture('us'),r=calculateExternalPosition('us',h,cutoff);assert.equal(r.status,'calculated');assert.equal(r.result.nominalGdpTtm,'800');
 assert.equal(r.result.currentAccountGdpPercent,'-1.25');assert.ok(r.inputs.filter(p=>p.role==='gdp').every(p=>p.value==='0.8'&&p.multiplier==='1000/4'));
});

test('JPY sums twelve native months to the GDP quarter, preserving later available months and every scale',()=>{
 const h=fixture('jp'),account=h[1];account.frequency='monthly';
 account.points=Array.from({length:14},(_,i)=>{
  const at=new Date(Date.UTC(2025,6+i,1)),end=new Date(Date.UTC(2025,7+i,0));
  return {...h[0].points[0],id:'monthly-'+i,period:at.toISOString().slice(0,10),periodEnd:end.toISOString().slice(0,10),unit:account.unit,value:i<12?'0.01':'999'};
 });h[2].points.forEach(p=>p.value='-0.4');
 const result=calculateExternalPosition('jp',h,cutoff);assert.equal(result.status,'calculated');assert.equal(result.result.currentAccountTtm,'12');assert.equal(result.result.nominalGdpTtm,'800');assert.equal(result.result.netInternationalInvestmentPosition,'-400');assert.equal(result.result.currentAccountGdpPercent,'1.5');
 assert.equal(result.result.sourceCoverage.accountLatestPeriod,'2026-08-01');assert.equal(result.result.windowEnd,'2026-06-30');
 const inputs=result.inputs.filter(p=>p.role==='current-account');assert.equal(inputs.length,12);assert.ok(inputs.every(p=>p.multiplier==='100'));assert.equal(inputs.at(-1).period,'2026-06-01');
 const broken=structuredClone(h);broken[1].points.splice(5,1);assert.equal(calculateExternalPosition('jp',broken,cutoff).status,'blocked');
 const old=structuredClone(h);old[1].points=old[1].points.slice(0,11);assert.equal(calculateExternalPosition('jp',old,cutoff).status,'blocked');
});
test('EA21 refuses mismatched latest quarters and other membership or partner series',()=>{
 const h=fixture('euro-area');assert.equal(calculateExternalPosition('euro-area',h,cutoff).status,'calculated');
 h[2].points.pop();assert.match(calculateExternalPosition('euro-area',h,cutoff).issues[0],/quarters differ/);
 for(const change of [s=>s.externalId=s.externalId.replaceAll('EA21','EA20'),s=>s.externalId=s.externalId.replaceAll('EXT_EA21','WRL_REST')]){
  const other=fixture('euro-area');change(other[1]);assert.equal(calculateExternalPosition('euro-area',other,cutoff).status,'blocked');
 }
});
