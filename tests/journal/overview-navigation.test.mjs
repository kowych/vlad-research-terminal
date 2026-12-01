import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {monthlyOverviewHref,monthlyOverviewReturn}=await import(moduleUrl(new URL('../../lib/journal/overview-navigation.ts',import.meta.url)));
test('exact monthly context survives encoding and excludes unsafe/foreign return paths',()=>{
 const target=monthlyOverviewHref('2026-10','eur-usd','Текст & %','cursor');assert.equal(monthlyOverviewReturn(target,'2026-10'),'/journal?month=2026-10');
 for(const path of ['//evil.test','/positions','/journal?month=2026-11','/journal?month=2026-10&instrument=eur-usd','/journal?month=2026-10\\bad'])assert.equal(monthlyOverviewReturn(path,'2026-10'),'/journal?month=2026-10');
});
test('form identity distinguishes the former concatenation collision and resets page scope',()=>{
 const month='2026-11',a={filter:'eur-usd',q:'Возврат'},b={filter:'',q:'eur-usdВозврат'};
 assert.equal(month+a.filter+a.q,month+b.filter+b.q);
 const first=monthlyOverviewHref(month,a.filter,a.q),second=monthlyOverviewHref(month,b.filter,b.q);
 assert.notEqual(first,second);
 for(const href of [first,second])assert.equal(new URL(href,'http://fixture').searchParams.has('after'),false);
});
