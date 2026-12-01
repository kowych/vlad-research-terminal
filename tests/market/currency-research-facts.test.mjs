import assert from 'node:assert/strict';import {test} from 'node:test';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {CURRENCY_MACRO,currencyMacroFacts}=await import(moduleUrl(new URL('../../lib/research/currency-research-facts.ts',import.meta.url)));
const cutoff='2026-10-20T12:00:00Z';
const fact=(sourceSlug,externalId,value,extra={})=>({seriesId:'series',observationId:'latest',source:'Official',sourceSlug,sourceUrl:'https://example.com',externalId,value,period:'2026-07-01',periodEnd:'2026-09-30',frequency:'quarterly',availableAt:'2026-10-19T12:00:00Z',publishedAt:null,unit:'index',definition:{},name:'Native definition',...extra});
const history=(period,value,extra={})=>({series:[{seriesId:'series',points:[{id:'previous',period,value,unit:'index',knownAt:'2026-10-18T12:00:00Z',publishedAt:null,...extra}]}]});
const find=(currency,f,h)=>currencyMacroFacts(currency,{facts:[f]},h,cutoff).facts[0];
test('all nine currencies share all five categories, with missing observations explicit',()=>{
 assert.equal(Object.keys(CURRENCY_MACRO).length,9);
 for(const c of Object.values(CURRENCY_MACRO))for(const field of ['policy-rate','inflation-yoy','core-inflation-yoy','gdp-qoq','unemployment-rate'])assert.equal(c.contracts.filter(s=>s.field===field).length,1);
 assert(currencyMacroFacts('NZD',{facts:[]},null,cutoff).missing.includes('core-inflation-yoy'));
});
test('US annualized growth converts to quarterly growth; never relabel the raw value',()=>{
 const f=find('USD',fact('fred','A191RL1Q225SBEA','4'),null);
 assert(Math.abs(f.value-((1.04**.25-1)*100))<1e-10);assert.equal(f.unit,'percent q/q');assert.equal(f.inputs[0].value,'4');
});
test('Canadian CPI and GDP use exact same-series denominators with both evidence IDs',()=>{
 const cpi=find('CAD',fact('statcan','18100004:2.2.0.0.0.0.0.0.0.0','104'),history('2025-07-01','100'));
 assert(Math.abs(cpi.value-4)<1e-10);assert.deepEqual(cpi.sourceIds,['latest','previous']);assert.equal(cpi.unit,'percent y/y');
 const gdp=find('CAD',fact('statcan','36100104:1.1.1.30.0.0.0.0.0.0','102'),history('2026-04-01','100'));
 assert(Math.abs(gdp.value-2)<1e-10);assert.equal(gdp.unit,'percent q/q');
});
test('wrong period, rebased units, future denominator and unavailable history abstain',()=>{
 const f=fact('statcan','18100004:2.2.0.0.0.0.0.0.0.0','104');
 for(const h of [null,history('2025-06-01','100'),history('2025-07-01','100',{unit:'rebased index'}),history('2025-07-01','100',{knownAt:'2026-10-21T00:00:00Z'}),history('2025-07-01','0')])assert.equal(find('CAD',f,h),undefined);
 assert.equal(find('CAD',{...f,availableAt:'2026-10-21T00:00:00Z'},history('2025-07-01','100')),undefined);
});
test('native trimmed means and Japan labour survive exact-source selection',()=>{
 assert.equal(find('AUD',fact('abs','A130400382R','3.6'),null).field,'core-inflation-yoy');
 assert.equal(find('CAD',fact('bank-of-canada','CPI_TRIM','1.8'),null).field,'core-inflation-yoy');
 assert.equal(find('JPY',fact('fred','LRUNTTTTJPM156S','2.5'),null).field,'unemployment-rate');
 assert.equal(find('JPY',fact('fred','JPNCPIALLMINMEI','100'),null),undefined);
});
test('fresh collection does not disguise an old macro period; policy effective dates are different',()=>{
 assert.equal(find('AUD',fact('abs','A84423050A','4.7',{period:'2025-01-01',periodEnd:'2025-01-31',frequency:'monthly',checkedAt:cutoff}),null).freshness,'stale');
 assert.equal(find('EUR',fact('ecb-data-portal','FM.B.U2.EUR.4F.KR.DFR.LEV','2.5',{period:'2026-01-01',periodEnd:'2026-01-01',frequency:'daily',checkedAt:'2026-10-19T00:00:00Z'}),null).freshness,'current');
});

test('release proof binds the exact observation, known check and unexpired verification window',()=>{
 const base=fact('abs','A84423050A','4.7',{frequency:'monthly'}),proof={id:'check',observationId:'latest',checkedAt:'2026-10-20T10:00:00Z',validUntil:'2026-10-21T00:00:00Z',snapshotIds:['official-snapshot'],proof:{method:'abs-current-workbook-v1',identity:base.externalId,latestPeriod:base.period,latestPeriodEnd:base.periodEnd,latestValue:base.value,sourceUrl:'https://www.abs.gov.au/statistics/labour',publicationPrecision:'date',publicationDate:'2026-10-19',acquisitionStartedAt:'2026-10-20T09:59:00Z'}};
 assert.equal(find('AUD',base,null).releaseStatus,'verification-missing');
 assert.equal(find('AUD',{...base,officialRelease:proof},null).releaseStatus,'verified-latest');
 assert.equal(find('AUD',{...base,officialRelease:proof},null).validUntil,proof.validUntil.replace('Z','.000Z'));
 for(const validUntil of [cutoff,'2026-10-19T00:00:00Z','invalid']){const f=find('AUD',{...base,officialRelease:{...proof,validUntil}},null);assert.equal(f.releaseStatus,'overdue');assert.equal(f.freshness,'stale');assert.equal(f.latestReleaseVerified,false);}
 for(const change of [{observationId:'other'},{checkedAt:'2026-10-21T00:00:00Z'},{checkedAt:'invalid'}]){const f=find('AUD',{...base,officialRelease:{...proof,...change}},null);assert.equal(f.latestReleaseVerified,false);assert.equal(f.releaseStatus,'verification-missing');}
});

test('an unexpired check cannot certify a different series, period, value or unsupported proof',()=>{
 const base=fact('abs','A84423050A','4.7',{frequency:'monthly'});
 const check={id:'check',observationId:'latest',checkedAt:'2026-10-20T10:00:00Z',validUntil:'2026-10-21T00:00:00Z',snapshotIds:['snapshot'],proof:{method:'abs-current-workbook-v1',identity:base.externalId,latestPeriod:base.period,latestPeriodEnd:base.periodEnd,latestValue:base.value,sourceUrl:'https://www.abs.gov.au/statistics/labour',publicationPrecision:'date'}};
 for(const change of [{identity:'other'},{latestPeriod:'2026-06-01'},{latestPeriodEnd:'2026-06-30'},{latestValue:'4.8'},{method:'unverified-api-check'},{publishedAt:'2026-10-21T00:00:00Z'},{publicationDate:'2026-10-21'},{acquisitionStartedAt:'2026-10-21T00:00:00Z'}]){
  assert.equal(find('AUD',{...base,officialRelease:{...check,proof:{...check.proof,...change}}},null).latestReleaseVerified,false);
 }
 for(const change of [{snapshotIds:[]},{proof:undefined},{checkedAt:'2026-10-19T00:00:00Z'}])assert.equal(find('AUD',{...base,officialRelease:{...check,...change}},null).latestReleaseVerified,false);
});
test('transformed CPI proof binds the native index, never the calculated y/y number',()=>{
 const base=fact('statcan','18100004:2.2.0.0.0.0.0.0.0.0','104');
 const check={id:'check',observationId:'latest',checkedAt:'2026-10-20T10:00:00Z',validUntil:'2026-10-21T00:00:00Z',snapshotIds:['snapshot'],proof:{method:'statcan-latest-cube-v1',identity:base.externalId,latestPeriod:base.period,latestPeriodEnd:base.periodEnd,latestValue:'104',sourceUrl:'https://www150.statcan.gc.ca',publicationPrecision:'date'}};
 const f=find('CAD',{...base,officialRelease:check},history('2025-07-01','100'));assert(f.latestReleaseVerified);assert(Math.abs(f.value-4)<1e-10);
 check.proof.latestValue='4';assert.equal(find('CAD',{...base,officialRelease:check},history('2025-07-01','100')).latestReleaseVerified,false);
});
