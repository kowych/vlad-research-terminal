import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {annualIndexPoints,inflationValueKind,formatMacroValue,macroPeriodLabel}=await import(moduleUrl(new URL('../../lib/market/macro-series.ts',import.meta.url)));
test('Inflation chart uses exact yearly dates, excluding missing and invalid bases',()=>{
 const p=annualIndexPoints([{date:'2025-01-01',value:100},{date:'2025-03-01',value:0},{date:'2026-01-01',value:110},{date:'2026-02-01',value:120},{date:'2026-03-01',value:123}]);
 assert.equal(p.length,1);assert.equal(p[0].date,'2026-01-01');assert(Math.abs(p[0].value-10)<1e-10);
});

test('native annual inflation rates remain levels and monthly/quarterly changes cannot masquerade as annual rates',()=>{
 for(const unit of ['percent','percent y/y, NSA','percent y/y, CPI-trim'])assert.equal(inflationValueKind('core-cpi',unit),'yearly-rate');
 for(const unit of ['percent m/m, SA','percent q/q, SA','unknown'])assert.equal(inflationValueKind('cpi',unit),null);
 assert.equal(inflationValueKind('cpi','index'),'index');assert.equal(inflationValueKind('cpi','index, 2025=100, NSA'),'index');
 assert.equal(inflationValueKind('unemployment-rate','percent'),null);
});
test('native percentage units preserve decimals on existing country cards',()=>{
 assert.equal(formatMacroValue(5.6,'percent, age 15+, SA','en'),'5.60%');
 assert.equal(formatMacroValue(0.2,'percent q/q, SA','en'),'0.20%');
 assert.equal(formatMacroValue(4.9,'percent, SA, rolling three months','ru'),'4,90%');
 assert.equal(formatMacroValue(2.25,'percent per annum','en'),'2.25%');
 assert.equal(formatMacroValue(102.2,'index, 2025=100, NSA','en'),'102.2');
});
test('rolling labour periods display the full native window while ordinary months stay monthly',()=>{
 const value={frequency:'monthly',latest:{date:'2026-05-01',value:4.9},periodEnd:'2026-07-31'};
 assert.equal(macroPeriodLabel(value),'MAY 2026 – JUL 2026');
 assert.equal(macroPeriodLabel({...value,periodEnd:'2026-05-31'}),'MAY 2026');
 assert.equal(macroPeriodLabel({frequency:'quarterly',latest:{date:'2026-04-01',value:0.2}}),'Q2 2026');
});
