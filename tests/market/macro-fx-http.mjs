import assert from 'node:assert/strict';
const origin=process.env.MACRO_TEST_ORIGIN;
if(!origin||!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))throw Error('MACRO_TEST_ORIGIN must be a local preview');
async function read(path){const response=await fetch(origin+path);assert.equal(response.status,200,path);return response.json();}
const snapshot=await read('/api/fx-tracker');
for(const [country,id] of [['de','eur-usd'],['fr','eur-usd'],['gb','gbp-usd'],['au','aud-usd'],['nz','nzd-usd'],['ca','usd-cad'],['ch','usd-chf'],['jp','usd-jpy'],['pl','usd-pln']]){
 const desk=await read('/api/macro/'+country),fx=desk.series.find(s=>s.slug==='fx-usd');
 const card=snapshot.assessment.cards.find(c=>c.instrumentId===id);
 assert.equal(fx.fxQuote.instrumentId,id,country);assert.equal(fx.latest.value,card.latest.c,country);assert.equal(fx.latest.date,card.latest.date);
 assert.equal(fx.points.at(-1).value,card.latest.c);assert.ok(fx.points.every(p=>Number.isFinite(p.value)&&p.value>0));
 assert.ok(fx.points.every((p,i)=>!i||p.date>fx.points[i-1].date));
 assert.ok(fx.fxQuote.historySource,country+' preserves official history');
}
const us=await read('/api/macro/us');assert.equal(us.series.find(s=>s.slug==='fx-usd').fxQuote,undefined);
console.log('Macro FX HTTP acceptance: nine country desks match exact Daily prices/date, historical sources retained, US broad index preserved.');
