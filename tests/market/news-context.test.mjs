import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {selectNewsReasons,countryNews,safeNewsUrl}=await import(moduleUrl(new URL('../../lib/news/context.ts',import.meta.url)));
const at='2026-10-06T12:00:00Z';
const event=(id,extra={})=>({id,title:'Official policy communication',eventType:'policy',materiality:4,score:4,countryIso2:['US','GB'],countryScopes:{US:'direct',GB:'spillover'},sourceName:'Official',sourceCount:1,originalUrl:'https://example.com/a',verification:'OFFICIAL',relevance:'MARKET_MOVING',occurredAt:'2026-10-06T10:00:00Z',assessmentAt:'2026-10-06T11:00:00Z',inputs:[{articleId:'article',rawId:'raw',sourceId:'source',source:'Official',sourceType:'official',url:'https://example.com/a',publishedAt:'2026-10-06T10:00:00Z',retrievedAt:'2026-10-06T10:10:00Z',normalizedAt:'2026-10-06T10:11:00Z'}],indicators:['policy-rate'],instrumentIds:[],clusterIds:['cluster'],scoreReasons:['Classifier evidence'],reactions:[],...extra});
const version=events=>({id:'version',asOf:'2026-10-06T11:30:00Z',publishedAt:'2026-10-06T11:31:00Z',payload:{events,health:[],truncated:false}});
test('News selects direct country/instrument evidence, keeps per-country scope and caps two',()=>{
 const v=version([event('a'),event('b'),event('c'),event('de',{countryIso2:['DE'],countryScopes:{DE:'direct'}})]);
 assert.equal(selectNewsReasons('eur-usd',v,at).items.length,2);assert.equal(selectNewsReasons('dxy',v,at).truncated,true);
 assert.equal(selectNewsReasons('ger40',version([event('spill')]),at).items.length,0);
 assert.equal(countryNews(v,'GB')[0].impactScope,'spillover');
 const explicit=event('gold',{countryIso2:['CN'],countryScopes:{CN:'direct'},instrumentIds:['xau-usd']});assert.equal(selectNewsReasons('xau-usd',version([explicit]),at).items[0].id,'gold');
});
test('Unknown, stale, truncated or future publications never supply current reasons',()=>{
 assert.equal(selectNewsReasons('eur-usd',null,at).coverage,'missing');const v=version([event('a')]);
 assert.equal(selectNewsReasons('eur-usd',{...v,publishedAt:'2026-10-07T12:00:00Z'},at).coverage,'missing');
 assert.equal(selectNewsReasons('eur-usd',{...v,asOf:'2026-10-01T12:00:00Z'},at).items.length,0);
 assert.equal(selectNewsReasons('eur-usd',{...v,payload:{...v.payload,truncated:true}},at).coverage,'truncated');
});
test('Unverified/research-only/old/future facts are excluded and originals remain unchanged',()=>{
 const v=version([event('unverified',{verification:'UNVERIFIED'}),event('research',{relevance:'RESEARCH_SIGNAL'}),event('old',{occurredAt:'2026-10-01T12:00:00Z'}),event('future',{assessmentAt:'2026-10-07T12:00:00Z'}),event('good')]);
 assert.deepEqual(selectNewsReasons('eur-usd',v,at).items.map(e=>e.id),['good']);assert.equal(v.payload.events.length,5);assert.equal(safeNewsUrl('javascript:alert(1)'),null);
});

test('Direct country alone cannot make an unrelated story an FX catalyst',()=>{const v=version([event('unrelated',{indicators:[]})]);assert.equal(selectNewsReasons('eur-usd',v,at).items.length,0);});

test('source gaps explicitly survive empty news selection without claiming absence of events',async()=>{
 const {newsSourceCoverage}=await import(moduleUrl(new URL('../../lib/news/context.ts',import.meta.url)));
 const v=version([]);v.payload.rules='shared-news-evidence-v6';v.payload.health=[{slug:'official',name:'Official',status:'CURRENT',checkedAt:at},{slug:'council',name:'Council of the EU',feedName:'Council RSS',status:'ATTENTION',checkedAt:'2026-10-06T07:00:00Z',httpStatus:403,error:'PRIVATE_NOT_EXPORTED'}];
 const gap=newsSourceCoverage(v,at);assert.equal(gap.status,'limited');assert.equal(gap.coverage,'available');assert.equal(gap.absenceOfImportantEventsConfirmed,false);assert.equal(gap.sources[0].name,'Council RSS');assert.equal(gap.sources[0].httpStatus,403);assert(!JSON.stringify(gap).includes('PRIVATE_NOT_EXPORTED'));
 assert.deepEqual(selectNewsReasons('eur-usd',v,at).items,[]);
 const {evidencePacket}=await import(moduleUrl(new URL('../../lib/market/evidence.ts',import.meta.url)));
 const exported=evidencePacket({asOf:at,payload:{},manifest:{newsVersion:v,calendar:{coverage:{}},limitations:[]}},{instrumentId:'eur-usd'});assert.deepEqual(exported.newsSourceCoverage,gap);
 v.payload.health.pop();assert.equal(newsSourceCoverage(v,at).status,'available');assert.equal(newsSourceCoverage(v,'2026-10-07T12:00:00Z').status,'limited');assert.equal(newsSourceCoverage(null,at).status,'missing');
});
