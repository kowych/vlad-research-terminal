import {test} from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {journalIdeaSelection:select,journalIdeasForView:view,journalIdeaHref:href}=await import(moduleUrl(new URL('../../lib/journal/idea-navigation.ts',import.meta.url)));
const first='11111111-1111-4111-8111-111111111111',second='22222222-2222-4222-8222-222222222222';
const ideas=[{id:first,months:['2026-11']},{id:second,months:['2026-10']}];
test('query and historical hash select exactly one current-month idea',()=>{
 assert.deepEqual(view(ideas,'2026-11',select(first,'')),[ideas[0]]);
 assert.deepEqual(view(ideas,'2026-11',select(null,'#idea-'+first)),[ideas[0]]);
 assert.equal(select(first,'#idea-'+second).id,first);
 assert.equal(select('aaaaaaaa-aaaa-7aaa-aaaa-aaaaaaaaaaaa','').id,'aaaaaaaa-aaaa-7aaa-aaaa-aaaaaaaaaaaa');
 assert.deepEqual(view(ideas,'2026-11',select(null,'')),[ideas[0]]);
});
test('missing, invalid or foreign-month selection never falls back to another idea',()=>{
 for(const id of [second,'bad','', '33333333-3333-4333-8333-333333333333'])assert.deepEqual(view(ideas,'2026-11',select(id,'')),[]);
 assert.deepEqual(view(ideas,'2026-11',select(null,'#idea-malformed')),[]);
 // A guest receives only its existing allowlisted dataset; selection cannot fetch hidden IDs.
 assert.deepEqual(view([],'2026-11',select(first,'')),[]);
});
test('selected idea links retain exact monthly overview state and reject foreign return destinations',()=>{
 const origin='/journal?month=2026-11&filter=eur-usd&q='+encodeURIComponent('Текст & %')+'&after=opaque';
 const target=new URL(href('eur-usd','2026-11',first,origin),'http://fixture');
 assert.equal(target.searchParams.get('idea'),first);assert.equal(target.hash,'#idea-'+first);assert.deepEqual([...new URL(target.searchParams.get('overview'),'http://fixture').searchParams],[['month','2026-11']]);
 assert.equal(new URL(href('eur-usd','2026-11',first,'//foreign.example'),'http://fixture').searchParams.get('overview'),'/journal?month=2026-11');
});
