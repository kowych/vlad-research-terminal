import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {checkMonetaryAnalysis,checkMonetaryReview,verifierSchema}=await import(moduleUrl(new URL('../../lib/research/monetary-review.ts',import.meta.url)));
const codes=['USD','EUR','GBP','JPY','AUD','CAD','CHF','PLN'],packet={universe:['us','euro-area','gb','jp','au','ca','ch','pl'],rows:codes.map((currency,i)=>({currency,evidence:[{id:'now'+i},{id:'past'+i},{id:'old'+i}]}))};
const analysis={rows:packet.rows.map(r=>({currency:r.currency,summary:'Номинальная ставка даёт условную поддержку.',counterpoint:'Ожидания и риск не оценены.',evidenceIds:r.evidence.map(e=>e.id)}))};
const review={decision:'accept',arithmeticCorrect:true,scopeCorrect:true,issues:[],rows:packet.rows.map(r=>({currency:r.currency,accepted:true,reason:'Утверждение ограничено переданными данными.',evidenceIds:r.evidence.map(e=>e.id)}))};
test('analyst must cover the fixed eight currencies with exact original evidence and no prose numbers',()=>{
 assert.ok(checkMonetaryAnalysis(packet,analysis));for(const alter of [a=>a.rows.pop(),a=>a.rows[0].evidenceIds.push('invented'),a=>a.rows[0].summary='Рост на 10 процентов',a=>a.rows[0].summary='']){const a=structuredClone(analysis);alter(a);assert.equal(checkMonetaryAnalysis(packet,a),false);}
});
test('review requires independent context, all arithmetic/scope checks and every currency',()=>{
 assert.ok(checkMonetaryReview(packet,review,'analyst','verifier'));assert.equal(checkMonetaryReview(packet,review,'same','same'),false);
 for(const alter of [r=>r.rows.pop(),r=>r.rows[0].accepted=false,r=>r.issues.push('missing'),r=>r.scopeCorrect=false,r=>r.arithmeticCorrect=false,r=>r.rows[0].evidenceIds=['invented']]){const r=structuredClone(review);alter(r);assert.equal(checkMonetaryReview(packet,r,'a','v'),false);}
});

test('evidence enum cannot restrict unrelated review issue text',()=>{
 verifierSchema.properties.rows.items.properties.evidenceIds.items={type:'string',enum:['observation']};
 assert.deepEqual(verifierSchema.properties.issues.items,{type:'string'});
});

test('the declared eight-currency universe rejects partial, extra and empty input',()=>{
 assert(checkMonetaryAnalysis(packet,analysis));assert.equal(checkMonetaryAnalysis({...packet,rows:packet.rows.slice(1)},analysis),false);
 assert.equal(checkMonetaryAnalysis({...packet,rows:[]},{rows:[]}),false);
 const extra={...packet,rows:[...packet.rows,{currency:'NZD',evidence:[]}]};assert.equal(checkMonetaryAnalysis(extra,{rows:[...analysis.rows,{currency:'NZD',summary:'Условно.',counterpoint:'Риск.',evidenceIds:[]}]}),false);
});
