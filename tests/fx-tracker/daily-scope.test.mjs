import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const load=name=>import(moduleUrl(new URL('../../lib/'+name+'.ts',import.meta.url))),scope=await load('fx-tracker/daily-scope'),{MARKET_CATALOG}=await load('market/catalog'),{smaFetchInputs,SMA_SOURCES}=await load('fx-tracker/daily-sma-inputs'),{ASSET_FILTERS,matchesAssetFilter,availableMarketFilters}=await load('fx-tracker/presentation');
const journalOnly=['eur-gbp','eur-aud','gbp-aud','gbp-jpy'];
const removed=['sp500','nas100','ger40','eu50','wti-crude','xag-usd','dxy'];
test('Daily21 membership is independent of the expanded28-instrument catalog and source readiness',()=>{
 assert.equal(scope.DAILY_INSTRUMENT_IDS.length,21);assert.equal(new Set(scope.DAILY_INSTRUMENT_IDS).size,21);assert.equal(MARKET_CATALOG.instruments.length,28);for(const id of removed){assert(MARKET_CATALOG.instruments.some(i=>i.id===id));assert(!scope.inDailyScope(id));}
 for(const id of journalOnly)assert(scope.inDailyScope(id));const rows=scope.dailyScopeMarkets([]);assert.equal(rows.length,21);assert(rows.find(r=>r.instrumentId==='btc-usd'));assert(rows.find(r=>r.instrumentId==='eth-usd'));assert(rows.every(r=>r.state==='unavailable'),'membership cannot imply a valid SMA result');
});
test('all Daily asset/state filters and counters operate on21 rows:18 FX,1 XAU,2 crypto,0 indices',()=>{
 const old=MARKET_CATALOG.instruments.map(i=>({instrumentId:i.id,symbol:i.label,card:null,poi:null,point:null,state:'unavailable',screening:false})),rows=scope.dailyScopeMarkets(old);
 const filters=ASSET_FILTERS.filter(f=>f.value==='all'||rows.some(r=>matchesAssetFilter(r.instrumentId,f.value)));
 assert(!filters.some(f=>f.value==='equity'||f.label==='Indices'));const counts=Object.fromEntries(ASSET_FILTERS.map(f=>[f.label,rows.filter(r=>matchesAssetFilter(r.instrumentId,f.value)).length]));assert.equal(counts['All assets'],21);assert.equal(counts.Forex,18);assert.equal(counts.Crypto,2);assert.equal(counts.Commodities,1);assert.equal(counts.Indices,0);assert.equal(availableMarketFilters(rows).find(f=>f.value==='all').count,21);assert.equal(scope.dailyScopeMarkets(old).length,21);assert.equal(old.length,28);
});
test('Daily read projection and acquisition plan exclude7, preserving source/candidate configurations and archived input objects',()=>{
 const archive=Object.fromEntries(MARKET_CATALOG.instruments.map(i=>[i.id,{id:i.id,original:true}])),before=JSON.stringify(archive);assert.equal(Object.keys(scope.dailyScopeBoard(archive)).length,21);assert.equal(JSON.stringify(archive),before);
 const requests=smaFetchInputs({});assert.equal(requests.length,23);assert.equal(new Set(requests).size,23);assert(!requests.includes('xau-usd:D1'));assert(SMA_SOURCES.every(s=>scope.inDailyScope(s.id)));assert(requests.every(k=>scope.inDailyScope(k.split(':')[0])));
 const config=JSON.parse(readFileSync(new URL('../../data/daily-sma-sources.json',import.meta.url),'utf8'));assert.equal(config.preparedSources.length,7);assert(config.preparedSources.every(s=>removed.includes(s.id)&&s.enabled===false));
});
