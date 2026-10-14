import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {associateRelease,markCaseUpdates,essentialNews,formatNewsDate,isNewsInPeriod}=await import(moduleUrl(new URL('../../lib/news/editorial.ts',import.meta.url)));
const {selectNewsReasons,NEWS_RULES}=await import(moduleUrl(new URL('../../lib/news/context.ts',import.meta.url)));
const editorial={disposition:'essential',reason:'Supply change',channel:'energy-supply',caseKey:'g7-energy-reserves',phase:'decision',occurrenceKey:null};
test('FF association requires unique reviewed currency/kind/day and never copies a result',()=>{
 const e={...editorial,release:{currency:'USD',kind:'services-pmi',period:'2026-09',releaseDate:'2026-10-05'}};
 const candidate={id:'ff',currency:'USD',title:'ISM Services PMI',day:'2026-10-05'};
 assert.equal(associateRelease(e,[candidate]).calendarOccurrenceId,'ff');assert.equal(associateRelease(e,[candidate,{...candidate,id:'ambiguous'}]).calendarOccurrenceId,undefined);
 assert.equal(associateRelease(e,[{...candidate,day:'2026-10-06'}]).calendarOccurrenceId,undefined);assert.equal(associateRelease(e,[{...candidate,currency:'CAD'}]).calendarOccurrenceId,undefined);
 assert.equal(associateRelease({...editorial,release:null},[candidate]).calendarOccurrenceId,undefined);
});
test('Default Essential shows one current case, preserves distinct threat/decision/history',()=>{
 const events=[{id:'threat',occurredAt:'2026-10-01T12:00:00Z',verification:'UNVERIFIED',relevance:'RESEARCH_SIGNAL',editorial:{...editorial,disposition:'watch',phase:'threat'}},{id:'reported',occurredAt:'2026-10-02T13:00:00Z',verification:'UNVERIFIED',relevance:'MARKET_MOVING',editorial},{id:'official',occurredAt:'2026-10-02T12:00:00Z',verification:'OFFICIAL',relevance:'MARKET_MOVING',editorial}];
 const out=markCaseUpdates(events);assert.equal(out.length,3);assert.deepEqual(essentialNews(out).map(e=>e.id),['official']);assert.equal(out[0].editorial.phase,'threat');assert.equal(events[1].editorial.supersededBy,undefined);
});
test('One dated fresh primary input can support Daily, unknown ancillary metadata does not renew or block it',()=>{
 const at='2026-10-07T12:00:00Z';const good={articleId:'primary',sourceType:'official',publishedAt:'2026-10-07T10:00:00Z',retrievedAt:'2026-10-07T11:00:00Z',normalizedAt:'2026-10-07T11:00:00Z'};
 const event={id:'e',occurredAt:'2026-10-07T10:00:00Z',assessmentAt:'2026-10-07T11:00:00Z',timeBasis:'publisher',relevance:'MARKET_MOVING',verification:'OFFICIAL',countryIso2:['US'],countryScopes:{US:'direct'},instrumentIds:[],indicators:['policy-rate'],inputs:[good,{...good,articleId:'secondary',sourceType:'news',publishedAt:null}],editorial:{...editorial,channel:'monetary-policy',reviewId:'review',brief:'US policy rate rises by 25 basis points.'}};
 const v={id:'v',asOf:'2026-10-07T11:30:00Z',publishedAt:'2026-10-07T11:30:00Z',payload:{rules:NEWS_RULES,health:[],truncated:false,events:[event]}};
 assert.equal(selectNewsReasons('dxy',v,at).items.length,1);
 assert.equal(selectNewsReasons('dxy',{...v,payload:{...v.payload,events:[{...event,inputs:event.inputs.slice(1)}]}},at).items.length,0);
 assert.equal(selectNewsReasons('dxy',{...v,payload:{...v.payload,events:[{...event,editorial:{...event.editorial,supersededBy:'new'}}]}},at).items.length,0);
});

test('Euro-area primary activity evidence reaches EUR without labelling PMI as GDP',()=>{
 const at='2026-10-07T12:00:00Z';const event={id:'activity',relevance:'MARKET_MOVING',verification:'OFFICIAL',occurredAt:'2026-10-07T10:00:00Z',assessmentAt:'2026-10-07T11:00:00Z',timeBasis:'publisher',countryIso2:['DE'],countryScopes:{DE:'direct'},instrumentIds:[],indicators:[],inputs:[{articleId:'primary',sourceType:'official',publishedAt:'2026-10-07T10:00:00Z',retrievedAt:'2026-10-07T11:00:00Z',normalizedAt:'2026-10-07T11:00:00Z'}],editorial:{...editorial,channel:'monetary-policy',caseKey:null,policyAreas:['EA'],reviewId:'review',brief:'Euro-area services PMI rises from 49 to 51.'}};
 const v={id:'v',asOf:'2026-10-07T11:30:00Z',publishedAt:'2026-10-07T11:30:00Z',payload:{rules:NEWS_RULES,health:[],truncated:false,events:[event]}};
 assert.equal(selectNewsReasons('eur-usd',v,at).items.length,1);assert.equal(selectNewsReasons('usd-jpy',v,at).items.length,0);assert.deepEqual(event.indicators,[]);
});

test('Reviewed action day survives republication and exact instants use Warsaw civil dates',()=>{
 assert.equal(formatNewsDate({occurredAt:'2026-10-03T14:00:00Z',timeBasis:'publisher',editorial:{...editorial,actionDate:'2026-10-02'}}),'02 OCT 2026');
 assert.equal(formatNewsDate({occurredAt:'2026-09-30T23:50:00Z',timeBasis:'publisher'}),'01 OCT 2026');
 assert.equal(formatNewsDate({occurredAt:'2026-10-07T10:00:00Z',timeBasis:'unknown',editorial:{...editorial,actionDate:'2026-10-02'}}),'02 OCT 2026 · TIME UNKNOWN');
 assert.equal(formatNewsDate({occurredAt:'2026-10-07T10:00:00Z',timeBasis:'unknown'}),'DATE UNKNOWN');
 const dateOnly={occurredAt:'2026-10-07T12:00:00Z',timeBasis:'unknown',editorial:{...editorial,actionDate:'2026-10-07',reviewId:'review'}};
 assert.equal(isNewsInPeriod(dateOnly,Date.parse('2026-10-07T06:00:00Z'),86400000),true);
 assert.equal(isNewsInPeriod(dateOnly,Date.parse('2026-10-06T22:30:00Z'),86400000),true);
 assert.equal(isNewsInPeriod(dateOnly,Date.parse('2026-10-06T18:00:00Z'),86400000),false);
 assert.equal(isNewsInPeriod({...dateOnly,timeBasis:'publisher',editorial:undefined},Date.parse('2026-10-07T06:00:00Z'),86400000),false);
});

test('Reviewed wire risk remains outside the primary-only Daily contract for v5 and v6',()=>{
 const at='2026-10-13T16:00:00Z',when='2026-10-13T14:00:00Z';
 const e={id:'wire',relevance:'MARKET_MOVING',verification:'REPORTED',occurredAt:when,assessmentAt:when,timeBasis:'publisher',countryIso2:['US'],countryScopes:{US:'spillover'},instrumentIds:['wti-crude'],indicators:[],inputs:[{articleId:'wire',sourceType:'news',publishedAt:when,retrievedAt:when,normalizedAt:when}],editorial:{...editorial,channel:'energy-supply',phase:'report',reviewId:'review',brief:'Reported regional oil risk.',assetExposure:{instrument:'wti-crude',mechanism:'supply-risk',scope:'indirect',reason:'Regional supply risk remains unquantified.'}}};
 for(const rules of ['shared-news-evidence-v5',NEWS_RULES]){
  const v={id:'v',asOf:when,publishedAt:when,payload:{rules,events:[e],health:[],truncated:false}};
  assert.equal(selectNewsReasons('wti-crude',v,at).items.length,0);
 }
});
