import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {dailySnapshot}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-snapshot.ts',import.meta.url)));
const {dailyMarkets}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-markets.ts',import.meta.url)));
const {screeningPoint}=await import(moduleUrl(new URL('../../lib/market/price-location.ts',import.meta.url)));
test('lean Daily keeps displayed state, screening lifecycle and source gaps without full evidence',()=>{
 const at='2026-10-22T08:05:00Z',point={id:'visible',kind:'fvg-up',timeframe:'H4',location:'near',retired:false,lifecycleCoverage:'complete',touchAt:null,fill:0};
 const row={instrumentId:'eur-usd',symbol:'EUR/USD',state:'current',price:1,priceAt:at,nextCheckAt:'2026-10-22T12:02:00Z',marketState:'calm',points:[point,...Array.from({length:100},()=>({...point,retired:true}))],nearest:point,news:{title:'not a Daily feed'}};
 const s={observedAt:at,markets:[{instrument:'EUR/USD',gap:true,expectedClosedDate:'2026-10-21',bars:Array(100).fill({close:1})}],assessment:{cards:[{instrumentId:'eur-usd',pair:'EUR/USD',state:'calm',verdict:'Bias - Long'}],strength:{ranking:[]}},contextVersion:{id:'ctx'},dailyRisk:{'eur-usd':{state:'skip'}},pairResearch:{'eur-usd':{current:false}},priceLocation:{rules:'r',asOf:at,rows:[row],structures:{large:'archive'}},newsVersion:{payload:'large'},dailyBias:{large:'archive'}};
 const slim=dailySnapshot(s);assert.deepEqual(slim.assessment,s.assessment);assert.deepEqual(slim.dailyRisk,s.dailyRisk);assert.deepEqual(slim.pairResearch,s.pairResearch);assert(slim.markets[0].gap);assert.deepEqual(slim.markets[0].bars,[]);
 assert(!('newsVersion' in slim));assert(!('dailyBias' in slim));assert(!('structures' in slim.priceLocation));assert.equal(slim.priceLocation.rows[0].points.length,1);
 assert.deepEqual(dailyMarkets(s.assessment.cards,s.priceLocation,at).map(r=>[r.instrumentId,r.state,r.screening,r.point]),dailyMarkets(slim.assessment.cards,slim.priceLocation,at).map(r=>[r.instrumentId,r.state,r.screening,r.point]));
 assert.equal(screeningPoint(slim.priceLocation.rows[0],'2026-10-23T08:05:00Z'),null);assert.equal(s.priceLocation.rows[0].points.length,101);
});
