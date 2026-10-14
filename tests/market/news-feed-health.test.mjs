import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {feedCountryCoverage}=await import(moduleUrl(new URL('../../lib/news/feed-health.server.ts',import.meta.url)));
const {newsCoverage,selectNewsReasons,NEWS_RULES}=await import(moduleUrl(new URL('../../lib/news/context.ts',import.meta.url)));
const at='2026-10-07T12:00:00Z',health=(status,checkedAt='2026-10-07T11:50:00Z')=>({slug:'official',name:'Official',feedId:'feed',countries:['US'],status,checkedAt,cadenceSeconds:900});
const version=rows=>({id:'v',asOf:at,publishedAt:at,payload:{rules:NEWS_RULES,events:[],health:rows,truncated:false}});
test('Country checks describe configured scope; failed sibling and missing country remain visible',()=>{
 assert.deepEqual(feedCountryCoverage('US',[health('CURRENT'),health('ATTENTION')]),{status:'partial',checked:1,total:2});
 assert.deepEqual(feedCountryCoverage('CH',[health('CURRENT')]),{status:'gap',checked:0,total:0});
});
test('Fresh publication never renews stale source checks; a quiet current feed stays available',()=>{
 assert.equal(newsCoverage(version([health('CURRENT','2026-10-07T10:00:00Z')]),at),'stale');
 assert.equal(newsCoverage(version([health('CURRENT')]),at),'available');
 assert.equal(newsCoverage(version([health('CURRENT','2026-10-08T10:00:00Z')]),at),'stale');
});
test('Unknown publisher time and failed event feed cannot produce Daily Reasons',()=>{
 const event={id:'event',countryIso2:['US'],countryScopes:{US:'direct'},indicators:['policy-rate'],instrumentIds:[],score:4,materiality:4,verification:'OFFICIAL',relevance:'MARKET_MOVING',occurredAt:'2026-10-07T11:00:00Z',assessmentAt:'2026-10-07T11:10:00Z',inputs:[{feedId:'failed',publishedAt:'2026-10-07T11:00:00Z',retrievedAt:'2026-10-07T11:01:00Z',normalizedAt:'2026-10-07T11:02:00Z'}]};
 const v=version([health('CURRENT'),{...health('ATTENTION'),feedId:'failed'}]);v.payload.events=[event];
 assert.equal(selectNewsReasons('eur-usd',v,at).items.length,0);
 event.inputs[0].feedId='feed';event.inputs[0].publishedAt=null;event.timeBasis='unknown';
 assert.equal(selectNewsReasons('eur-usd',v,at).items.length,0);
});
