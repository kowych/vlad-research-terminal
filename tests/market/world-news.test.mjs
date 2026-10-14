import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {worldTopics}=await import(moduleUrl(new URL('../../lib/news/world.ts',import.meta.url)));
const article=(id,title)=>({id,title,summary:null,url:'https://example.com/'+id,source:'Publisher',publishedAt:'2026-10-07T12:00:00Z',knownAt:'2026-10-07T12:01:00Z',countryMentions:['FR']});
test('French school reporting becomes one navigable topic while all distinct reports survive',()=>{
 const a=article('1','France halts stun grenades after student protests'),b=article('2','Riot police clash with school protesters in France'),c=article('3','French financing stress raises bond yields');const input=[a,b,c];const topics=worldTopics(input);
 assert.equal(topics.length,2);assert.equal(topics[0].title,'France · School protests');assert.deepEqual(topics[0].articles.map(a=>a.id),['1','2']);assert.equal(topics[1].title,c.title);assert.equal(input.length,3);assert.equal(topics[0].articles[0].id,a.id);
});
test('Distinct geography/topics stay separate and duplicated identities do not multiply evidence',()=>{
 const a=article('a','Students protest in France'),b=article('b','Students protest in London');const topics=worldTopics([a,a,b]);assert.equal(topics.length,2);assert.equal(topics[0].articles.length,1);assert.equal(topics[1].id,'b');assert.equal('assets' in topics[0],false);
});
