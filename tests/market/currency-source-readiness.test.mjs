import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {economySourceReadiness}=await import(moduleUrl(new URL('../../lib/research/currency-source-readiness.ts',import.meta.url)));
const {rubric,hash}=await import(moduleUrl(new URL('../../lib/research/currency-ranking.ts',import.meta.url)));
const registry=JSON.parse(await readFile(new URL('../../data/currency-economies.json',import.meta.url),'utf8'));
const old=JSON.parse(await readFile(new URL('../../data/currency-support-rubric-v1.json',import.meta.url),'utf8'));
const cutoff='2026-10-15T12:00:00Z';
const fact=(externalId,indicator,frequency='monthly')=>({seriesId:externalId,sourceSlug:'fred',externalId,indicator,frequency,name:externalId,period:'2026-09-01',checkedAt:'2026-10-15T10:00:00Z',errorCode:null});
const usFacts=()=>[
 fact('CPIAUCSL','cpi'),fact('CPILFESL','core-cpi'),fact('PCEPI','pce-index'),fact('PCEPILFE','core-pce-index'),fact('UNRATE','unemployment-rate'),fact('PAYEMS','nonfarm-payrolls'),fact('A191RL1Q225SBEA','real-gdp-growth','quarterly'),fact('DFEDTARL','policy-target-lower','daily'),fact('DFEDTARU','policy-target-upper','daily'),fact('GDP','nominal-gdp-level','quarterly'),fact('IEABC','current-account-balance','quarterly'),fact('IIPUSNETIQ','net-international-investment-position','quarterly'),
];
test('seven requested currencies share one identity registry and a new rubric version',()=>{
 assert.deepEqual(registry.economies.map(e=>e.currency),['USD','EUR','GBP','NZD','JPY','AUD','CAD']);
 assert.deepEqual(rubric.universe,registry.economies.map(e=>e.slug));assert.equal(new Set(rubric.universe).size,7);
 assert.equal(rubric.version,'currency-support-v2');assert.notEqual(hash(old),hash(rubric));
 assert.equal(old.version,'currency-support-v1');assert.deepEqual(old.universe,['us','euro-area']);
 assert.deepEqual(rubric.factors,old.factors);assert.deepEqual(rubric.anchors,old.anchors);assert.equal(rubric.horizon,old.horizon);
});
test('new currencies never inherit euro-area source requirements or readiness',()=>{
 const misleading=[{...fact('FM.B.U2.EUR.4F.KR.DFR.LEV','deposit-facility-rate','daily'),sourceSlug:'ecb-data-portal'}];
 for(const e of registry.economies.slice(2)){
  for(const facts of [[],misleading,usFacts()]){const issues=economySourceReadiness(e.slug,e.currency,facts,cutoff,[]);assert.ok(issues.some(i=>i.code==='source-contract-gap'));assert.ok(issues.every(i=>i.code==='source-contract-gap'||i.code==='missing-series'));assert.ok(issues.every(i=>!i.detail.includes('EA21')));}
 }
});
test('annual backdrop, FX and effective overnight rates cannot complete a new policy contract',()=>{
 for(const [slug,currency,facts] of [
  ['nz','NZD',[{...fact('FP.CPI.TOTL.ZG','inflation-cpi-annual','annual'),sourceSlug:'world-bank-wdi'}]],
  ['jp','JPY',[{...fact('FM01:STRDCLUCON','policy-rate','daily'),sourceSlug:'boj'}]],
  ['au','AUD',[{...fact('FIRMMCRT','policy-rate','monthly'),sourceSlug:'reserve-bank-australia-data'}]],
  ['ca','CAD',[{...fact('FXUSDCAD:CAD-RECIPROCAL','fx-usd','daily'),sourceSlug:'bank-of-canada-valet-fx'}]],
 ])assert.ok(economySourceReadiness(slug,currency,facts,cutoff,[]).some(i=>i.code==='source-contract-gap'));
});
test('US critical checks include payrolls and exact source/indicator/frequency identity',()=>{
 const base=usFacts();assert.equal(economySourceReadiness('us','USD',base,cutoff,[]).length,12);
 assert.ok(economySourceReadiness('us','USD',base,cutoff,[]).every(i=>i.code==='official-release-unverified'));
 const missing=economySourceReadiness('us','USD',base.filter(f=>f.externalId!=='PAYEMS'),cutoff,[]);assert.ok(missing.some(i=>i.code==='missing-series'&&i.detail==='fred:PAYEMS'));
 for(const change of [{sourceSlug:'other'},{indicator:'inflation-cpi-annual'},{frequency:'annual'}]){
  const facts=usFacts();Object.assign(facts[0],change);assert.ok(economySourceReadiness('us','USD',facts,cutoff,[]).some(i=>['missing-series','series-definition-gap'].includes(i.code)));
 }
 const optional={...fact('FP.CPI.TOTL.ZG','cpi','annual'),sourceSlug:'world-bank-wdi',errorCode:'synthetic-optional'};
 assert.deepEqual(economySourceReadiness('us','USD',[...base,optional],cutoff,[]),economySourceReadiness('us','USD',base,cutoff,[]));
});
test('a due US release is matched by currency without using a GBP event',()=>{
 const facts=usFacts();facts[0].checkedAt='2026-10-15T08:00:00Z';
 const event={revisionId:'known',currency:'GBP',title:'CPI y/y',scheduledAt:'2026-10-15T09:00:00Z',knownAt:'2026-10-14T09:00:00Z',period:'2026-09-01'};
 assert.equal(economySourceReadiness('us','USD',facts,cutoff,[event]).find(i=>i.seriesId==='CPIAUCSL').code,'official-release-unverified');
 assert.equal(economySourceReadiness('us','USD',facts,cutoff,[{...event,currency:'USD'}]).find(i=>i.seriesId==='CPIAUCSL').code,'release-due');
});

test('native release proof passes only with the exact value, period, ID and validity window',async()=>{
 const {releaseState}=await import(moduleUrl(new URL('../../lib/research/release-readiness.ts',import.meta.url)));
 const fact={...usFacts()[0],externalId:'D7G7:MM23',sourceSlug:'ons',observationId:'obs',value:'3.1',period:'2026-08-01',periodEnd:'2026-08-31'};
 const check={id:'check',observationId:'obs',checkedAt:'2026-10-15T10:00:00Z',validUntil:'2026-10-16T10:00:00Z',snapshotIds:['native'],proof:{method:'ons-latest-edition-v1',identity:'D7G7:MM23',latestPeriod:'2026-08-01',latestPeriodEnd:'2026-08-31',latestValue:'3.1',publicationPrecision:'date',publicationDate:'2026-09-16',sourceUrl:'https://www.ons.gov.uk'}};
 const input={...fact,officialRelease:check,cutoff,events:[]};assert.equal(releaseState(input).status,'verified');
 for(const change of [{observationId:'wrong'},{value:'3.2'},{period:'2026-07-01'},{periodEnd:'2026-08-30'},{externalId:'OTHER'},{errorCode:'failed'},{checkedAt:null}])assert.notEqual(releaseState({...input,...change}).status,'verified');
 for(const change of [{validUntil:cutoff},{checkedAt:'2026-10-16T12:00:00Z'},{checkedAt:'2026-10-14T10:00:00Z'},{snapshotIds:[]}])assert.notEqual(releaseState({...input,officialRelease:{...check,...change}}).status,'verified');
 const due={revisionId:'due',currency:'GBP',title:'CPI y/y',scheduledAt:'2026-10-15T11:00:00Z',knownAt:'2026-10-14T09:00:00Z',period:'2026-08-01'};
 assert.equal(releaseState({...input,events:[due]}).status,'release-due');
 assert.equal(releaseState({...input,checkedAt:'2026-10-15T11:30:00Z',events:[{...due,period:'2026-09-01'}]}).status,'acquisition-delayed');
});

test('a release during acquisition and an unchanged prior vintage after a same-period release remain blocked',async()=>{
 const {releaseState}=await import(moduleUrl(new URL('../../lib/research/release-readiness.ts',import.meta.url)));
 const due={revisionId:'revision',currency:'CAD',title:'GDP q/q',scheduledAt:'2026-10-15T11:00:00Z',knownAt:'2026-10-14T09:00:00Z',period:'2026-04-01'};
 const proof={method:'statcan-latest-cube-v1',identity:'series',latestPeriod:'2026-04-01',latestPeriodEnd:'2026-06-30',latestValue:'100',publicationPrecision:'minute',publishedAt:'2026-10-15T11:00:00Z',sourceUrl:'https://www150.statcan.gc.ca',acquisitionStartedAt:'2026-10-15T11:01:00Z'};
 const check={id:'check',observationId:'obs',checkedAt:'2026-10-15T11:30:00Z',validUntil:'2026-10-16T11:00:00Z',snapshotIds:['native'],proof};
 const input={cutoff,checkedAt:check.checkedAt,period:proof.latestPeriod,periodEnd:proof.latestPeriodEnd,value:'100',observationId:'obs',externalId:'series',errorCode:null,events:[due],officialRelease:check};
 assert.equal(releaseState(input).status,'verified');
 const withProof=change=>({...input,officialRelease:{...check,proof:{...proof,...change}}});
 assert.equal(releaseState(withProof({acquisitionStartedAt:'2026-10-15T10:59:00Z'})).status,'release-due');
 assert.equal(releaseState(withProof({acquisitionStartedAt:undefined})).status,'release-due');
 assert.equal(releaseState(withProof({publishedAt:'2026-10-14T11:00:00Z'})).status,'acquisition-delayed');
});

test('date-only editions use the publisher timezone and retain the original release date across a revision',async()=>{
 const {releaseState}=await import(moduleUrl(new URL('../../lib/research/release-readiness.ts',import.meta.url)));
 const proof={method:'sbj-estat-monthly-file-v1',identity:'national-cpi',latestPeriod:'2026-08-01',latestPeriodEnd:'2026-08-31',latestValue:'1.9',publicationPrecision:'date',publicationDate:'2026-09-18',editionDate:'2026-10-15',publisherTimezone:'Asia/Tokyo',sourceUrl:'https://www.stat.go.jp',acquisitionStartedAt:'2026-10-16T01:00:00Z'};
 const check={id:'check',observationId:'obs',checkedAt:'2026-10-16T02:00:00Z',validUntil:'2026-10-17T01:00:00Z',snapshotIds:['source'],proof};
 const due={revisionId:'revision',currency:'JPY',title:'National Core CPI y/y',scheduledAt:'2026-10-15T16:30:00Z',knownAt:'2026-10-14T09:00:00Z',period:'2026-08-01'};
 const input={cutoff:'2026-10-16T03:00:00Z',checkedAt:check.checkedAt,period:proof.latestPeriod,periodEnd:proof.latestPeriodEnd,value:'1.9',observationId:'obs',externalId:'national-cpi',errorCode:null,events:[due],officialRelease:check};
 assert.equal(releaseState(input).status,'acquisition-delayed');
 assert.equal(releaseState({...input,officialRelease:{...check,proof:{...proof,editionDate:'2026-10-16'}}}).status,'verified');
});
