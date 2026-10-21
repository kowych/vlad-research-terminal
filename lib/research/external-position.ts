import type {HistorySeries,HistoryPoint} from './economy-history';

type Native={source:string;external:string;indicator:string;unit:string};
type Contract={currency:string;adjustment:'SA'|'NSA';gdpDivisor:1|4;gdpScale?:1000;accountFrequency?:'monthly';accountScale?:100;positionScale?:1000;positionSign:1|-1;gdp:Native;account:Native;position:Native;publishedRatios?:{account:Native;position:Native}};
const native=(source:string,external:string,indicator:string,unit:string):Native=>({source,external,indicator,unit});
export const externalContracts:Record<string,Contract>={
 'euro-area':{currency:'EUR',adjustment:'NSA',gdpDivisor:1,positionSign:1,
  gdp:native('eurostat-data','namq_10_gdp:CP_MEUR:NSA:B1GQ:EA21','nominal-gdp-level','million EUR, NSA, quarterly flow'),
  account:native('eurostat-data','bop_eu6_q:MIO_EUR:NSA:CA:BAL:S1:S1:EXT_EA21:EA21','current-account-balance','million EUR, NSA, quarterly flow'),
  position:native('eurostat-data','bop_iip6_q:MIO_EUR:FA:N_LE:S1:S1:EXT_EA21:EA21','net-international-investment-position','million EUR, NSA, quarter-end stock')},
 jp:{currency:'JPY',adjustment:'NSA',gdpDivisor:1,gdpScale:1000,accountFrequency:'monthly',accountScale:100,positionScale:1000,positionSign:1,
  gdp:native('cabinet-office-japan','SNA:nominal-original:GDP','nominal-gdp-level','billion JPY, NSA, quarterly flow'),
  account:native('boj','BPBP6JYNCB','current-account-balance','100 million JPY, NSA, monthly flow'),
  position:native('boj','BPBP6PN9','net-international-investment-position','billion JPY, NSA, quarter-end stock')},

 us:{currency:'USD',adjustment:'SA',gdpDivisor:4,gdpScale:1000,positionSign:1,
  gdp:native('fred','GDP','nominal-gdp-level','billion USD, SAAR'),
  account:native('fred','IEABC','current-account-balance','million USD, SA, quarterly flow'),
  position:native('fred','IIPUSNETIQ','net-international-investment-position','million USD, NSA, quarter-end stock')},
 gb:{currency:'GBP',adjustment:'SA',gdpDivisor:1,positionSign:1,
  gdp:native('ons','YBHA:QNA','nominal-gdp-level','million GBP, SA, quarterly flow'),
  account:native('ons','HBOP:PNBP','current-account-balance','million GBP, SA, quarterly flow'),
  position:native('ons','HBQC:PNBP','net-international-investment-position','million GBP, NSA, quarter-end stock')},
 nz:{currency:'NZD',adjustment:'NSA',gdpDivisor:1,positionSign:1,
  gdp:native('stats-nz','SNEQ.SG03AB01GE00S900','nominal-gdp-level','million NZD, NSA, quarterly flow'),
  account:native('stats-nz','BOPQ.S06AC100000000D','current-account-balance','million NZD, NSA, quarterly flow'),
  position:native('stats-nz','IIPQ.S06AA100000000Q','net-international-investment-position','million NZD, quarter-end stock'),
  publishedRatios:{account:native('stats-nz','BOPQ.S06AR00CABTOGDP','current-account-gdp-ttm','percent, trailing-four-quarter flows, NSA'),
   position:native('stats-nz','BOPQ.S06AR0NIIPTOGDP','niip-gdp-ttm','percent, quarter-end stock / trailing-year nominal GDP')}},
 au:{currency:'AUD',adjustment:'SA',gdpDivisor:1,positionSign:-1,
  gdp:native('abs','A2304418T','nominal-gdp-level','million AUD, current prices, SA, quarterly flow'),
  account:native('abs','A3535187L','current-account-balance','million AUD, SA, quarterly flow'),
  position:native('abs','A3484240C','net-international-liability-position','million AUD, liabilities minus assets, NSA, quarter end')},
 ca:{currency:'CAD',adjustment:'SA',gdpDivisor:4,positionSign:1,
  gdp:native('statcan','36100104:1.2.1.30.0.0.0.0.0.0','nominal-gdp-level','million CAD, SAAR'),
  account:native('statcan','36100018:1.3.1.0.0.0.0.0.0.0','current-account-balance','million CAD, SA, quarterly flow'),
  position:native('statcan','36100485:1.25.1.1.0.0.0.0.0.0','net-international-investment-position','million CAD, market value, quarter-end stock')},
};
type Fraction={n:bigint;d:bigint};
const ZERO=BigInt(0),ONE=BigInt(1),TWO=BigInt(2),TEN=BigInt(10),HUNDRED=BigInt(100);
const decimal=(s:string):Fraction=>{
 if(!/^-?\d{1,24}(?:\.\d{1,12})?$/.test(s))throw Error('Unsupported numeric value');
 const places=s.split('.')[1]?.length??0;return {n:BigInt(s.replace('.','')),d:TEN**BigInt(places)};
};
const sum=(values:Fraction[]):Fraction=>values.reduce((a,b)=>({n:a.n*b.d+b.n*a.d,d:a.d*b.d}),{n:ZERO,d:ONE});
// Rounded only at the named output precision; inputs and transforms remain exact.
function text(v:Fraction,places=6){
 const sign=v.n<ZERO?'-':'',n=v.n<ZERO?-v.n:v.n,scale=TEN**BigInt(places),rounded=(TWO*n*scale+v.d)/(TWO*v.d);
 const whole=rounded/scale,part=String(rounded%scale).padStart(places,'0').replace(/0+$/,'');
 return (rounded===ZERO?'':sign)+whole+(part?'.'+part:'');
}
const percent=(a:Fraction,b:Fraction):Fraction=>({n:HUNDRED*a.n*b.d,d:a.d*b.n});
const monthShift=(period:string,months:number)=>new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7))-1+months,1)).toISOString().slice(0,10);
const shift=(period:string,quarters:number)=>new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7))-1+3*quarters,1)).toISOString().slice(0,10);
function quarterEnd(period:string){const d=new Date(period+'T00:00:00Z');if(!/^\d{4}-(01|04|07|10)-01$/.test(period)||!Number.isFinite(d.getTime()))throw Error('Invalid quarter');return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+3,0)).toISOString().slice(0,10);}
function referenceEnd(period:string,frequency:string){
 if(frequency==='quarterly')return quarterEnd(period);
 if(!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(period))throw Error('Invalid month');
 return new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7)),0)).toISOString().slice(0,10);
}
export type ExternalInput={role:'gdp'|'current-account'|'position'|'published-account-ratio'|'published-position-ratio';seriesId:string;observationId:string;source:string;externalId:string;period:string;periodEnd:string;value:string;unit:string;knownAt:string;publishedAt:string|null;vintage:string|null;multiplier:string};
export type ExternalPosition={version:'external-position-v1';economy:string;status:'calculated'|'blocked';issues:string[];inputs:ExternalInput[];result:null|{
 currency:string;flowAdjustment:'SA'|'NSA';positionBasis:'quarter-end assets minus liabilities';windowStart:string;windowEnd:string;referenceQuarter:string;
 sourceCoverage:{gdpLatestPeriod:string;accountLatestPeriod:string;positionLatestPeriod:string;accountFrequency:'monthly'|'quarterly'};
 nominalGdpTtm:string;currentAccountTtm:string;netInternationalInvestmentPosition:string;amountUnit:string;
 currentAccountGdpPercent:string;niipGdpPercent:string;ratioDecimalPlaces:6;
 formulas:{gdp:string;currentAccount:string;position:string};publishedChecks:{role:string;observationId:string;reported:string;calculatedAtPublishedPrecision:string}[];
}};
export function calculateExternalPosition(economy:string,history:HistorySeries[],cutoff:string):ExternalPosition{
 const output:ExternalPosition={version:'external-position-v1',economy,status:'blocked',issues:[],inputs:[],result:null},c=externalContracts[economy];
 if(!c){output.issues.push('Native nominal GDP, current account and NIIP contracts are not verified.');return output;}
 const at=Date.parse(cutoff);if(!Number.isFinite(at)){output.issues.push('Invalid cutoff.');return output;}
 const pick=(d:Native,frequency='quarterly')=>{
  const matches=history.filter(s=>s.sourceSlug===d.source&&s.externalId===d.external);
  if(matches.length!==1)throw Error('Missing or ambiguous input: '+d.source+':'+d.external);
  const s=matches[0];if(s.indicator!==d.indicator||s.frequency!==frequency||s.unit!==d.unit)throw Error('Native definition mismatch: '+d.external);
  if(!s.points.length)throw Error('No saved observations: '+d.external);
  if(new Set(s.points.map(p=>p.period)).size!==s.points.length)throw Error('Duplicate reference periods: '+d.external);
  return {...s,points:[...s.points].sort((a,b)=>a.period.localeCompare(b.period))};
 };
 const bind=(s:HistorySeries,p:HistoryPoint,role:ExternalInput['role'],multiplier='1')=>{
  if(!p||p.unit!==s.unit||p.unitBasis!=='observation-payload')throw Error('Native observation units are not verified: '+s.externalId);
  if(p.periodEnd!==referenceEnd(p.period,s.frequency)||p.periodEnd>cutoff.slice(0,10))throw Error('Incomplete or invalid reference: '+s.externalId);
  const known=Date.parse(p.knownAt),published=p.publishedAt===null?null:Date.parse(p.publishedAt);
  if(!Number.isFinite(known)||known>at||published!==null&&(!Number.isFinite(published)||published>at||published>known)||p.vintage!==null&&p.vintage>cutoff.slice(0,10))throw Error('Observation is not available at cutoff: '+s.externalId);
  const amount=decimal(p.value);
  output.inputs.push({role,seriesId:s.seriesId,observationId:p.id,source:s.sourceSlug,externalId:s.externalId,period:p.period,periodEnd:p.periodEnd,value:p.value,unit:p.unit,knownAt:p.knownAt,publishedAt:p.publishedAt,vintage:p.vintage,multiplier});
  return amount;
 };
 try{
  const gdp=pick(c.gdp),account=pick(c.account,c.accountFrequency??'quarterly'),position=pick(c.position),latest=gdp.points.at(-1)!.period;
  if((c.accountFrequency==='monthly'?account.points.at(-1)!.period<monthShift(latest,2):account.points.at(-1)!.period!==latest)||position.points.at(-1)!.period!==latest)throw Error('Latest GDP, current account and position quarters differ.');
  const window=Array.from({length:4},(_,i)=>shift(latest,i-3));
  const amounts=(s:HistorySeries,role:ExternalInput['role'],divisor:1|4=1,scale:1|100|1000=1,periods=window)=>periods.map(period=>{
   const p=s.points.find(p=>p.period===period);if(!p)throw Error('Missing trailing-year quarter: '+s.externalId+':'+period);
   const value=bind(s,p,role,divisor===4?(scale===1000?'1000/4':'1/4'):String(scale));return {n:value.n*BigInt(scale),d:value.d*BigInt(divisor)};
  });
  const gdps=amounts(gdp,'gdp',c.gdpDivisor,c.gdpScale??1);
  if(gdps.some(v=>v.n<=ZERO))throw Error('Nominal GDP must be positive.');
  const denominator=sum(gdps),balance=sum(amounts(account,'current-account',1,c.accountScale??1,c.accountFrequency==='monthly'?Array.from({length:12},(_,i)=>monthShift(window[0],i)):window)),stock=bind(position,position.points.at(-1)!,'position',String(c.positionSign*(c.positionScale??1)));
  const assetsLessLiabilities={...stock,n:stock.n*BigInt(c.positionSign)*BigInt(c.positionScale??1)},accountRatio=percent(balance,denominator),positionRatio=percent(assetsLessLiabilities,denominator);
  const checks:NonNullable<ExternalPosition['result']>['publishedChecks']=[];
  if(c.publishedRatios)for(const [role,definition,calculated] of [['account',c.publishedRatios.account,accountRatio],['position',c.publishedRatios.position,positionRatio]] as const){
   const s=pick(definition),p=s.points.at(-1)!;
   if(p.period!==latest)throw Error('Published ratio quarter differs: '+definition.external);
   const reported=bind(s,p,role==='account'?'published-account-ratio':'published-position-ratio');
   // Both native published ratios have one decimal place. Do not manufacture a
   // reconciliation when separately revised releases no longer round the same way.
   if(reported.n*TEN%reported.d!==ZERO)throw Error('Unexpected published ratio precision: '+definition.external);
   const actual=text(calculated,1);if(actual!==text(reported,1))throw Error('Published ratio does not reconcile: '+definition.external);
   checks.push({role,observationId:p.id,reported:p.value,calculatedAtPublishedPrecision:actual});
  }
  output.status='calculated';output.result={currency:c.currency,flowAdjustment:c.adjustment,positionBasis:'quarter-end assets minus liabilities',windowStart:window[0],windowEnd:quarterEnd(latest),referenceQuarter:latest,
   sourceCoverage:{gdpLatestPeriod:latest,accountLatestPeriod:account.points.at(-1)!.period,positionLatestPeriod:position.points.at(-1)!.period,accountFrequency:c.accountFrequency??'quarterly'},nominalGdpTtm:text(denominator),currentAccountTtm:text(balance),netInternationalInvestmentPosition:text(assetsLessLiabilities),amountUnit:'million '+c.currency,
   currentAccountGdpPercent:text(accountRatio),niipGdpPercent:text(positionRatio),ratioDecimalPlaces:6,
   formulas:{gdp:c.gdpScale===1000?(c.gdpDivisor===4?'sum(four native quarterly billion-unit SAAR GDP values * 1000 / 4)':'sum(four native quarterly billion-unit GDP flows * 1000)'):c.gdpDivisor===4?'sum(four native quarterly SAAR GDP values / 4)':'sum(four native quarterly nominal GDP flows)',currentAccount:c.accountFrequency==='monthly'?'100 * sum(twelve monthly current account flows * 100, ending at GDP quarter-end) / trailing-year nominal GDP':'100 * sum(four quarterly current account flows) / trailing-year nominal GDP',position:c.positionScale===1000?'100 * (native billion-unit net assets at quarter-end * 1000) / trailing-year nominal GDP':c.positionSign===-1?'100 * (-native net liabilities at quarter-end) / trailing-year nominal GDP':'100 * native net assets at quarter-end / trailing-year nominal GDP'},publishedChecks:checks};
 }catch(error){output.issues.push(error instanceof Error?error.message:'External calculation failed.');}
 return output;
}
