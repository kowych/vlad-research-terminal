import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
import{moduleUrl}from'../../scripts/server-module-loader.mjs';
const api=await import(moduleUrl(new URL('../../lib/research/daily-scenario-review.ts',import.meta.url))),values=await import(moduleUrl(new URL('../../lib/research/daily-scenario-values.ts',import.meta.url))),view=await import(moduleUrl(new URL('../../lib/research/daily-scenario-presentation.ts',import.meta.url)));
const fixture=JSON.parse(readFileSync(new URL('./fixtures/daily-scenario-refresh-2026-10-29.json',import.meta.url),'utf8'));
const eur=fixture.rows.find(r=>r.packet.pair==='eur-usd');
test('actual control: original EUR date-range response passes host only, no fabricated verdict; verified JPY/GBP remain valid',()=>{
 for(const r of fixture.rows){assert.deepEqual(JSON.parse(r.attempt.rawText),r.attempt.rawCandidate);assert.deepEqual(api.scenarioCandidateIssues(r.packet,r.attempt.rawCandidate,r.input),[]);if(r===eur){assert.equal(r.attempt.status,'rejected');assert.equal(r.attempt.verdict,undefined);assert.equal(view.visibleScenario({attempt:r.attempt}),null);}else assert.equal(r.attempt.verdict.decision,'accept');}
});
test('shared-month ranges resolve as dates of the cited zone comparisons; prices, invalid dates and unrelated evidence stay blocked',()=>{
 const check=(text,ids=[],zones=['D1:z0'],input=eur.input)=>values.scenarioValueIssues(text,input,ids,zones);
 for(const text of ['28–29 октября','28-29 October','October 28–29, 2026','28–29 октября 2026','2026-10-28','1.12308','close:D1 на 28 октября'])assert.deepEqual(check(text),[],text);
 for(const text of ['27–30 октября','28–29 November','October 28–29, 2025','2026-02-30','2026-10-31','28','9.87654','D1:z999','H4:s999','b9999'])assert(check(text).length,text);
 assert(check('28–29 October',['coverage:news'],[]).length,'unrelated coverage cannot authorize price dates');
 const wrong=structuredClone(eur.attempt.rawCandidate);wrong.zones[0].en+=' Price 9.87654';wrong.zones[0].ru+=' Цена 9.87654';const errors=api.scenarioCandidateIssues(eur.packet,wrong,eur.input);assert.equal(errors.filter(e=>e.includes('unsupported number 9.87654')).length,1,'one zone/issue, not two differently prefixed validation paths');
 const direction=structuredClone(eur.attempt.rawCandidate);direction.D1='up';assert(api.scenarioCandidateIssues(eur.packet,direction,eur.input).length);
});
test('numeric date ranges do not bypass exact source linkage or rounding on other configured scales',()=>{
 for(const decimals of [0,2,3,5,8]){const input=structuredClone(eur.input),z=input.zones[0];input.priceDecimals=decimals;z.data.low=z.data.high=123.45678;assert.deepEqual(values.scenarioValueIssues('123.45678',input,[],[z.id]),[]);assert(values.scenarioValueIssues('987.65432',input,[],[z.id]).length);assert(values.scenarioValueIssues('28–31 October',input,[],[z.id]).length);}
});
test('real visible prose resolves swing IDs to their exact levels in either language without changing stored text',()=>{
 for(const r of fixture.rows)for(const ru of [false,true]){const c=r.attempt.rawCandidate,lang=ru?'ru':'en',raw=JSON.stringify(c);for(const paragraph of [c.scenario,c.factor,...c.zones]){const result=view.scenarioProse(paragraph[lang],r.input,ru);assert(!/(?:H4|D1):s\d+|(?:H4|D1):z\d+|structure:|coverage:|calendar:|\bb\d+\b/.test(result),result);}
  if(r.packet.pair==='usd-jpy'){const s=r.input.timeframes.H4.swings.find(s=>s.id==='H4:s15');assert(view.scenarioProse(c.scenario[lang],r.input,ru).includes(view.scenarioNumber(s.price)));assert(!view.scenarioProse('h4:S15',r.input,ru).includes('h4:S15'));}
  if(r.packet.pair==='gbp-usd'){const result=view.scenarioProse(c.scenario[lang],r.input,ru);assert.equal((result.match(/1\.3303/g)??[]).length,1,result);assert(result.includes('1.34198'));}
  assert.equal(JSON.stringify(c),raw,'display must not edit model history');}
});
test('new verified scenario or Skip supersedes legacy display; a later failed attempt keeps the accepted result, independently of monetary',()=>{
 for(const r of fixture.rows.filter(r=>r.attempt.verdict)){const accepted=structuredClone(r.attempt),state={accepted,attempt:{...r.attempt,status:'error',requestId:'later',reason:['Macro unavailable']}};assert.equal(view.visibleScenario(state),accepted);assert.equal(view.visibleScenario({...state,accepted:{...accepted,status:'verified-skip',candidate:{...accepted.candidate,outcome:'skip',skipBasis:'zones',zones:[]}}}).candidate.outcome,'skip');assert.equal(view.visibleScenario({attempt:r.attempt}),null);
  assert.equal(r.input.facts.find(f=>f.id==='coverage:monetary').data.review,'inputs-changed');}
});
