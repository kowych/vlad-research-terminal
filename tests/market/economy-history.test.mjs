import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {historyWindow}=await import(moduleUrl(new URL('../../lib/research/economy-history.ts',import.meta.url)));
test('calendar reference windows support one to three years across leap years',()=>{
 assert.deepEqual(historyWindow(36,new Date('2026-10-16T00:00:00Z')),{months:36,start:'2023-10-01'});
 assert.deepEqual(historyWindow(12,new Date('2024-02-29T12:00:00Z')),{months:12,start:'2023-02-01'});
 assert.equal(historyWindow(24,new Date('2026-01-31T23:00:00Z')).start,'2024-01-01');
});
test('unsupported windows and invalid cutoffs fail rather than expanding acquisition',()=>{
 for(const months of [0,1,13,48,Infinity,NaN])assert.throws(()=>historyWindow(months,new Date()));
 assert.throws(()=>historyWindow(36,new Date('invalid')));
});
