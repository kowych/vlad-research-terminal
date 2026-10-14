import assert from 'node:assert/strict';import {test} from 'node:test';
import {loadModule} from '../fx-tracker/module-loader.mjs';
import {readFixture,scenarioInput} from '../fx-tracker/replay.mjs';
const {priceBook,quotesOnly}=await loadModule('../../lib/market/prices.ts');
const {buildSnapshot,sourceRecords}=await loadModule('../../lib/fx-tracker/core.ts');
const {analyseTracker,snapshotInput}=await loadModule('../../lib/fx-tracker/analysis.ts');
for(const scenario of readFixture('scenarios.json'))test('shared price parity without assessment: '+scenario.id,()=>{
 const now=new Date(scenario.now),input=scenarioInput(scenario);
 const records=sourceRecords('LEVELS_DATA',{generated_epoch:now.getTime()/1000-1,pairs:input.pairs},'vault-json',now);
 const snapshot=buildSnapshot(records,[],now),quotes=priceBook(snapshot),cards=analyseTracker(snapshotInput(snapshot),scenario.now).cards;
 assert.equal(Object.keys(quotes.prices).length,cards.length);
 for(const card of cards){const price=quotes.prices[card.instrumentId];assert.equal(price.price,card.latest.c);assert.equal(price.date,card.latest.date);assert.ok(price.seriesId);}
 assert.equal('contextVersion' in quotes,false);assert.equal('assessment' in quotes,false);
});
test('bad identities/numeric prices excluded; stale quality and source IDs retained',()=>{
 const now=new Date('2026-10-06T10:00:00Z');const records=sourceRecords('LEVELS_DATA',{generated_epoch:now.getTime()/1000-86400,pairs:readFixture('input.json').pairs},'vault-json',now);
 const snapshot=buildSnapshot(records,[],now),market=snapshot.markets.find(m=>m.instrumentId==='eur-usd');
 const book=priceBook(snapshot,[{key:'market:EUR/USD',id:'revision-1'}]);assert.equal(book.prices['eur-usd'].inputRevisionId,'revision-1');assert.equal(book.prices['eur-usd'].quality,'stale');assert.equal(book.prices['eur-usd'].freshness.state,'stale');
 market.identityValid=false;assert.equal(priceBook(snapshot).prices['eur-usd'],undefined);assert.equal(priceBook(snapshot).prices.dxy,undefined);
 market.identityValid=true;market.bars[0].close=NaN;assert.equal(priceBook(snapshot).prices['eur-usd'],undefined);
});

test('compact quote contract omits OHLC and retains all synthetic input references',()=>{
 const now=new Date('2026-10-06T10:00:00Z'),records=sourceRecords('LEVELS_DATA',{generated_epoch:now.getTime()/1000-1,pairs:readFixture('input.json').pairs},'vault-json',now);
 const refs=records.map((r,i)=>({key:r.key,id:'revision-'+i}));
 const full=priceBook(buildSnapshot(records,[],now),refs),compact=quotesOnly(full);
 assert.equal(compact.asOf,full.asOf);assert.equal(compact.prices.dxy.inputRevisionIds.length,5);
 for(const [id,p] of Object.entries(compact.prices)){assert.equal('bars' in p,false);assert.equal(p.price,full.prices[id].price);assert.deepEqual(p.inputRevisionIds,full.prices[id].inputRevisionIds);}
});
