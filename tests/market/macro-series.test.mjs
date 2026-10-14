import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {annualIndexPoints}=await import(moduleUrl(new URL('../../lib/market/macro-series.ts',import.meta.url)));
test('Inflation chart uses exact yearly dates, excluding missing and invalid bases',()=>{
 const p=annualIndexPoints([{date:'2025-01-01',value:100},{date:'2025-03-01',value:0},{date:'2026-01-01',value:110},{date:'2026-02-01',value:120},{date:'2026-03-01',value:123}]);
 assert.equal(p.length,1);assert.equal(p[0].date,'2026-01-01');assert(Math.abs(p[0].value-10)<1e-10);
});
