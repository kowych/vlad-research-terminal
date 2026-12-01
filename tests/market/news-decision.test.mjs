import test from 'node:test';import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {readFileSync} from 'node:fs';
const {decisionNews,matchesInstrument,riskTapeEvent}=await import(moduleUrl(new URL('../../lib/news/decision.ts',import.meta.url)));
const event=(extra={})=>({title:'US employment',relevance:'MARKET_MOVING',verification:'OFFICIAL',countryIso2:['US','FR'],countryScopes:{US:'direct',FR:'spillover'},instrumentIds:[],indicators:['nonfarm-payrolls'],editorial:{disposition:'essential',channel:'monetary-policy',phase:'report',reviewId:'review',brief:'September payrolls rise by 29,000; two earlier months are revised down by 60,000.',release:{currency:'USD',kind:'employment'}},...extra});
test('Labour evidence gets USD and conditional gold exposure without a directional forecast',()=>{
 const e=event(),copy=structuredClone(e),d=decisionNews(e);assert.deepEqual(d.assets.map(a=>a.id),['USD','xau-usd']);assert.equal(matchesInstrument(d,'eur-usd'),true);assert.equal(matchesInstrument(d,'dxy'),true);assert.equal(matchesInstrument(d,'xau-usd'),true);assert.equal(matchesInstrument(d,'ger40'),false);assert.match(d.review,/prior-period change alone is not a surprise/i);assert.deepEqual(e,copy);
});
test('A place, stale legacy score or explicit impact link cannot promote unrest or narrow sanctions',()=>{
 for(const channel of ['security','trade-policy','energy-safety',null]){const e=event({countryIso2:['FR'],countryScopes:{FR:'direct'},instrumentIds:['eur-usd','xau-usd'],editorial:{...event().editorial,channel,release:null,brief:'Students protest in France; 3 schools are closed.'}});assert.equal(decisionNews(e),null);}
 assert.equal(decisionNews(event({editorial:undefined})),null);
});
test('Only supported policy geography or release currency produces a currency tag',()=>{
 const e=event({editorial:{...event().editorial,release:{currency:'EUR'},brief:'Flash HICP rises from 3.2 to 3.8 percent.'}});assert.deepEqual(decisionNews(e).assets.map(a=>a.id),['EUR']);assert.equal(matchesInstrument(decisionNews(e),'eur-usd'),true);assert.equal(matchesInstrument(decisionNews(e),'usd-jpy'),false);
 const spill=event({countryScopes:{US:'spillover',FR:'spillover'},editorial:{...event().editorial,release:null}});assert.equal(decisionNews(spill),null);
});
test('Quantified oil decisions and revised scenarios share WTI without fabricating execution or targets',()=>{
 for(const [phase,brief] of [['decision','G7 announces a release of 100 million barrels over four months.'],['report','EIA raises its Q4 Brent forecast to $105, $14 higher than its previous forecast.']]){
  const d=decisionNews(event({editorial:{...event().editorial,phase,channel:'energy-supply',release:null,brief}}));assert.deepEqual(d.assets.map(a=>a.id),['wti-crude']);assert.equal(matchesInstrument(d,'xau-usd'),false);assert.match(d.review,phase==='decision'?/not proof/:/not a price target/);
 }
});
test('Unchanged production, unquantified declarations, proposals, superseded and unverified reports stay outside Trading',()=>{
 const e=event();for(const extra of [{verification:'UNVERIFIED'},{relevance:'RESEARCH_SIGNAL'},{editorial:{...e.editorial,reviewId:null}},{editorial:{...e.editorial,supersededBy:'new'}},{editorial:{...e.editorial,phase:'proposal'}},{editorial:{...e.editorial,channel:'energy-supply',brief:'Seven producers maintain the production baseline. The level is unchanged.'}},{editorial:{...e.editorial,channel:'shipping',brief:'A government announces all-out war near the Red Sea.'}}])assert.equal(decisionNews(event(extra)),null);
});

test('An unchanged labour component does not hide changed payroll evidence',()=>{
 const e=event();e.editorial.brief='Payrolls rise by 200,000; unemployment is unchanged at 4.2 percent.';assert.ok(decisionNews(e));
});

test('Reviewed energy risks and enacted product access admit four dated reports without lost-barrel claims',()=>{
 const records=JSON.parse(readFileSync(new URL('../../data/news-energy-review-2026-10-13.json',import.meta.url)));
 for(const record of records){
  const e=event({verification:record.source==='reuters-reviewed-energy'?'REPORTED':'OFFICIAL',editorial:{...record.admission,reviewId:'review',brief:record.brief,assetExposure:record.assetExposure}}),copy=structuredClone(e);
  const decision=decisionNews(e);assert.deepEqual(decision.assets.map(a=>a.id),['wti-crude']);assert.ok(decision.energyLabel);assert.equal(matchesInstrument(decision,'xau-usd'),false);assert.equal(matchesInstrument(decision,'usd-cad'),false);assert.deepEqual(e,copy);
 }
});
test('Explicit energy exposure rejects twelve misleading or unsupported inputs',()=>{
 const records=JSON.parse(readFileSync(new URL('../../data/news-energy-review-2026-10-13.json',import.meta.url))),r=records[0];
 const e=event({editorial:{...r.admission,reviewId:'review',brief:r.brief,assetExposure:r.assetExposure}});
 const variants=[{verification:'UNVERIFIED'},{relevance:'RESEARCH_SIGNAL'},{editorial:{...e.editorial,reviewId:null}},{editorial:{...e.editorial,disposition:'watch'}},{editorial:{...e.editorial,supersededBy:'new'}},{editorial:{...e.editorial,channel:'security'}},{editorial:{...e.editorial,phase:'proposal'}},{editorial:{...e.editorial,assetExposure:{...r.assetExposure,scope:'direct'}}},{editorial:{...e.editorial,assetExposure:{...r.assetExposure,instrument:'xau-usd'}}},{editorial:{...e.editorial,assetExposure:{...r.assetExposure,mechanism:'war'}}},{editorial:{...e.editorial,assetExposure:{...r.assetExposure,reason:''}}},{editorial:{...e.editorial,assetExposure:{...r.assetExposure,targetPrice:100}}}];
 for(const patch of variants)assert.equal(decisionNews({...e,...patch}),null);
});
test('A casualty count cannot satisfy the legacy oil-volume gate',()=>{
 assert.equal(decisionNews(event({editorial:{...event().editorial,channel:'energy-supply',brief:'An oil-region airport attack kills 13 people; disruption risks persist.'}})),null);
});


test('Macro client projection preserves exposure, dates and period filters without archived payloads',async()=>{
 const {formatNewsDate,isNewsInPeriod}=await import(moduleUrl(new URL('../../lib/news/editorial.ts',import.meta.url)));
 const e=event({id:'fixture-event',eventType:'policy',impactScope:'direct',occurredAt:'2026-10-22T12:00:00Z',timeBasis:'publisher',materiality:4,score:4,sourceName:'Fixture official',sourceCount:2,originalUrl:'https://example.com/statement',inputs:[{privateCanary:'DO_NOT_TRANSFER_ARCHIVE'}],reactions:[{privateCanary:'DO_NOT_TRANSFER_ARCHIVE'}],clusterIds:['unused-cluster'],scoreReasons:['unused-score-reason'],unknown:'DO_NOT_TRANSFER_ARCHIVE'});
 const original=structuredClone(e),projected=riskTapeEvent(e);
 assert.deepEqual(e,original);assert.deepEqual(projected.decision,decisionNews(e));assert.deepEqual(projected.editorial,e.editorial);assert.equal(projected.originalUrl,e.originalUrl);assert.equal(projected.id,e.id);assert.equal(projected.sourceName,e.sourceName);assert.equal(projected.sourceCount,e.sourceCount);
 assert.equal(formatNewsDate(projected),formatNewsDate(e));
 for(const duration of [86400000,7*86400000,31*86400000])assert.equal(isNewsInPeriod(projected,Date.parse('2026-10-26T12:00:00Z'),duration),isNewsInPeriod(e,Date.parse('2026-10-26T12:00:00Z'),duration));
 assert(!JSON.stringify(projected).includes('DO_NOT_TRANSFER_ARCHIVE'));assert(!('inputs' in projected));assert(!('clusterIds' in projected));
 assert.equal(riskTapeEvent({...e,editorial:undefined}).decision,null);
});
