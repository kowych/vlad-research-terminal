import {test} from 'node:test';import assert from 'node:assert/strict';
import {moduleUrl,sourceUrl} from './runtime.mjs';
const {dailyAiClientView}=await import(moduleUrl(sourceUrl('lib/research/daily-ai-client-view.ts')));
const fact=(id,data='x')=>({id,type:'price',data,publisher:'p',status:'ok'});
test('API view keeps every fact referenced elsewhere and drops facts the card does not cite (snapshot-only ones included) and candle evidence',()=>{
 const selected={id:'run',day:'2026-12-04',status:'completed',unknownCalls:0,
  result:{instruments:[{instrumentId:'eur-usd',factIds:['f1'],change:{previousFactIds:['p1']}}]},
  snapshot:{asOf:{localFacts:'2026-12-04T08:00:00Z'},instruments:{'eur-usd':{levels:[{id:'z',factId:'f2'}],priceContext:{factId:'f3',fibonacci:{},evidence:{H4:[1,2,3]}}},'usd-jpy':{levels:[],relativeRates:{factId:'rate'}}},news:[{factId:'news'}]},
  packet:{facts:[fact('f1'),fact('f2'),fact('f3'),fact('unused','big'),fact('rate'),fact('news')],omissions:[]},
  previous:{day:'2026-12-03',runId:'prev',facts:[fact('p1'),fact('p2')]},translation:{verified:true}};
 const view={latest:null,history:[],unknownAttempts:[],selected},out=dailyAiClientView(view);
 assert.deepEqual(out.selected.packet.facts.map(f=>f.id),['f1','f2','f3']);assert.deepEqual(out.selected.previous.facts.map(f=>f.id),['p1']);
 assert.deepEqual(out.selected.packet.facts[0],fact('f1'));assert.equal(out.selected.previous.day,'2026-12-03');assert.deepEqual(out.selected.packet.omissions,[]);
 assert.equal('evidence' in out.selected.snapshot.instruments['eur-usd'].priceContext,false);assert.equal(out.selected.snapshot.instruments['eur-usd'].priceContext.factId,'f3');
 assert.deepEqual(out.selected.result,selected.result);assert.deepEqual(out.selected.translation,selected.translation);assert.deepEqual(out.selected.snapshot.instruments['usd-jpy'],selected.snapshot.instruments['usd-jpy']);assert.deepEqual(out.selected.snapshot.news,selected.snapshot.news);
 assert.ok(selected.snapshot.instruments['eur-usd'].priceContext.evidence&&selected.packet.facts.length===6,'input is not mutated');
 assert.deepEqual(dailyAiClientView({...view,selected:null}),{...view,selected:null});
});
