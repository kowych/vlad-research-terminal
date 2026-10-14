import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {macroHealth}=await import(moduleUrl(new URL('../../lib/market/macro-freshness.ts',import.meta.url)));
const now=new Date('2026-10-10T12:00:00Z'),checkedAt='2026-10-10T10:00:00Z',nextCheckAt='2026-10-11T10:00:00Z';
test('latest monthly and quarterly periods remain usable between releases',()=>{
 assert.equal(macroHealth({frequency:'monthly',periodStart:'2026-08-01',checkedAt,nextCheckAt},now).status,'CURRENT');
 assert.equal(macroHealth({frequency:'quarterly',periodStart:'2026-04-01',checkedAt,nextCheckAt},now).status,'CURRENT');
});
test('old quarterly data become delayed without claiming an exact release day',()=>{
 assert.equal(macroHealth({frequency:'quarterly',periodStart:'2026-01-01',checkedAt,nextCheckAt},now).status,'DELAYED');
});
test('a fresh check cannot conceal missing releases or a daily series gap',()=>{
 assert.equal(macroHealth({frequency:'monthly',periodStart:'2026-06-01',checkedAt,nextCheckAt},now).status,'DELAYED');
 assert.equal(macroHealth({frequency:'daily',periodStart:'2026-09-01',checkedAt,nextCheckAt},now).status,'DELAYED');
});
test('weekend daily reference, unknown checks and failed collection remain distinct',()=>{
 assert.equal(macroHealth({frequency:'daily',periodStart:'2026-10-08',checkedAt,nextCheckAt},now).status,'CURRENT');
 assert.equal(macroHealth({frequency:'monthly',periodStart:'2026-09-01'},now).status,'UNCHECKED');
 assert.equal(macroHealth({frequency:'monthly',periodStart:'2026-09-01',checkedAt,collectionStatus:'failed',errorCode:'missing-fred-key'},now).status,'CHECK FAILED');
 assert.equal(macroHealth({frequency:'monthly',periodStart:'2026-09-01',checkedAt,nextCheckAt:'2026-10-08T10:00:00Z'},now).status,'UNCHECKED');
});
test('annual references retain their structural label, invalid dates fail closed',()=>{
 assert.equal(macroHealth({frequency:'annual',periodStart:'2025-01-01'},now).status,'ANNUAL BASELINE');
 assert.equal(macroHealth({frequency:'monthly',periodStart:'invalid',checkedAt},now).status,'DELAYED');
});

test("unchanged ECB effective-date series stays current after an actual source check",()=>{
 assert.equal(macroHealth({frequency:"daily",referenceBasis:"effective-date",periodStart:"2025-06-11",checkedAt,nextCheckAt},now).status,"CURRENT");
 assert.equal(macroHealth({frequency:"daily",referenceBasis:"effective-date",periodStart:"2025-06-11"},now).status,"UNCHECKED");
 assert.equal(macroHealth({frequency:"daily",periodStart:"2025-06-11",checkedAt,nextCheckAt},now).status,"DELAYED");
});

test("H.10 weekly publication does not falsely age daily reference points on Saturday",()=>{
 assert.equal(macroHealth({frequency:"daily",maximumReferenceAgeDays:14,periodStart:"2026-10-02",checkedAt,nextCheckAt},now).status,"CURRENT");
 assert.equal(macroHealth({frequency:"daily",periodStart:"2026-10-02",checkedAt,nextCheckAt},now).status,"DELAYED");
 assert.equal(macroHealth({frequency:"daily",maximumReferenceAgeDays:14,periodStart:"2026-09-18",checkedAt,nextCheckAt},now).status,"DELAYED");
});
