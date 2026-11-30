import {officialReleaseMatches} from './release-readiness';
import type {EconomyFact,EconomyProfile} from '@/lib/market/economies.server';
import type {EconomyHistory,HistoryPoint} from './economy-history';
export type MacroField='policy-rate'|'inflation-yoy'|'core-inflation-yoy'|'gdp-qoq'|'unemployment-rate';
type Contract={field:MacroField;source:string;external:string;transform?:'index-yoy'|'level-qoq'|'annualized-qoq';concept?:string};
const c=(field:MacroField,source:string,external:string,transform?:Contract['transform'],concept?:string):Contract=>({field,source,external,transform,concept});
const euro=(suffix=''):Contract[]=>[
 c('inflation-yoy','eurostat-data','prc_hicp_minr:TOTAL:RCH_A'+suffix),
 c('core-inflation-yoy','eurostat-data','prc_hicp_minr:TOT_X_NRG_FOOD:RCH_A'+suffix,undefined,'HICP excluding energy, food, alcohol and tobacco'),
 c('gdp-qoq','eurostat-data','namq_10_gdp:CLV_PCH_PRE:SCA:B1GQ'+suffix),c('unemployment-rate','eurostat-data','une_rt_m:SA:TOTAL:PC_ACT'+suffix)];
export const CURRENCY_MACRO:Record<string,{economy:string;contracts:Contract[]}>= {
 USD:{economy:'us',contracts:[c('policy-rate','bis-policy-rates','D.US'),c('inflation-yoy','fred','CPIAUCSL','index-yoy'),c('core-inflation-yoy','fred','CPILFESL','index-yoy','CPI excluding food and energy'),c('gdp-qoq','fred','A191RL1Q225SBEA','annualized-qoq'),c('unemployment-rate','fred','UNRATE')]},
 EUR:{economy:'euro-area',contracts:[c('policy-rate','ecb-data-portal','FM.B.U2.EUR.4F.KR.DFR.LEV'),...euro(':EA21')]},
 GBP:{economy:'gb',contracts:[c('policy-rate','bank-of-england','IUDBEDR'),c('inflation-yoy','ons','D7G7:MM23'),c('core-inflation-yoy','ons','DKO8:MM23',undefined,'CPI excluding energy, food, alcohol and tobacco'),c('gdp-qoq','ons','IHYQ:QNA'),c('unemployment-rate','ons','MGSX:LMS',undefined,'ILO unemployment; rolling three-month reference period')]},
 NZD:{economy:'nz',contracts:[c('policy-rate','reserve-bank-new-zealand-data','INM.DP1.N'),c('inflation-yoy','stats-nz','CPIQ.SE9AAC'),c('core-inflation-yoy','stats-nz','CPIQ.SE9NS1450:yoy',undefined,'CPI excluding food, household energy and vehicle fuels'),c('gdp-qoq','stats-nz','SNEQ.SG01RSC00B01:qoq'),c('unemployment-rate','stats-nz','HLFQ.S1F3S')]},
 JPY:{economy:'jp',contracts:[c('policy-rate','bis-policy-rates','D.JP'),c('inflation-yoy','statistics-bureau-japan','00200573:2025:m01-1:03:01:1'),c('core-inflation-yoy','statistics-bureau-japan','00200573:2025:m01-1:03:01:2',undefined,'CPI excluding fresh food; energy included'),c('gdp-qoq','fred','JPNRGDPEXP','level-qoq'),c('unemployment-rate','fred','LRUNTTTTJPM156S')]},
 AUD:{economy:'au',contracts:[c('policy-rate','reserve-bank-australia-data','FIRMMCRTD'),c('inflation-yoy','abs','A130393721F'),c('core-inflation-yoy','abs','A130400382R',undefined,'Trimmed mean CPI, seasonally adjusted'),c('gdp-qoq','abs','A2304370T'),c('unemployment-rate','abs','A84423050A')]},
 CAD:{economy:'ca',contracts:[c('policy-rate','bank-of-canada','V39079'),c('inflation-yoy','statcan','18100004:2.2.0.0.0.0.0.0.0.0','index-yoy'),c('core-inflation-yoy','bank-of-canada','CPI_TRIM',undefined,'CPI-trim; weighted trimmed mean'),c('gdp-qoq','statcan','36100104:1.1.1.30.0.0.0.0.0.0','level-qoq'),c('unemployment-rate','statcan','14100287:1.7.1.1.1.1.0.0.0.0')]},
 CHF:{economy:'ch',contracts:[c('policy-rate','bis-policy-rates','D.CH'),...euro().filter(c=>c.field!=='unemployment-rate'),c('unemployment-rate','eurostat-data','une_rt_q:SA:Y15-74:PC_ACT')]},
 PLN:{economy:'pl',contracts:[c('policy-rate','bis-policy-rates','D.PL'),...euro()]},
};
export const MACRO_FIELDS:MacroField[]=['policy-rate','inflation-yoy','core-inflation-yoy','gdp-qoq','unemployment-rate'];
export function macroSeriesIds(currency:string,profile:EconomyProfile|null){
 return (profile?.facts??[]).filter(f=>CURRENCY_MACRO[currency]?.contracts.some(c=>c.source===f.sourceSlug&&c.external===f.externalId)).map(f=>f.seriesId);
}
function endOfPeriod(f:EconomyFact){
 if(f.periodEnd)return f.periodEnd;
 if(!f.period)return null;
 const d=new Date(f.period+'T00:00:00Z');
 if(f.frequency==='monthly'||f.frequency==='quarterly')return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+(f.frequency==='quarterly'?3:1),0)).toISOString().slice(0,10);
 return f.period;
}
export function currencyMacroFacts(currency:string,profile:EconomyProfile|null,history:EconomyHistory|null,cutoff:string){
 const facts:{validUntil:string|null;field:MacroField;currency:string;value:number;unit:string;period:string;periodEnd:string|null;frequency:string;knownAt:string;sourceIds:string[];inputs:{id:string;value:string;period:string;knownAt:string;unit:string}[];source:string;sourceUrl:string;externalId:string;definition:Record<string,unknown>;concept:string;transform:string;freshness:string;publishedAt:string|null;vintage:string|null;checkedAt:string|null;latestReleaseVerified:boolean;releaseStatus:'verified-latest'|'verification-missing'|'overdue'}[]=[];
 for(const contract of CURRENCY_MACRO[currency]?.contracts??[]){
  const f=profile?.facts.find(f=>f.sourceSlug===contract.source&&f.externalId===contract.external);
  if(!f?.observationId||f.value===null||!f.period||!f.availableAt||Date.parse(f.availableAt)>Date.parse(cutoff)||f.publishedAt&&Date.parse(f.publishedAt)>Date.parse(cutoff))continue;
  let value=Number(f.value);if(!Number.isFinite(value))continue;
  const inputs:{id:string;value:string;period:string;knownAt:string;unit:string}[]=[{id:f.observationId,value:f.value,period:f.period,knownAt:f.availableAt,unit:f.unit}];
  if(contract.transform==='annualized-qoq'){
   if(value<=-100)continue;
   value=(Math.pow(1+value/100,1/4)-1)*100;
  }else if(contract.transform){
   const date=new Date(f.period+'T00:00:00Z');date.setUTCMonth(date.getUTCMonth()-(contract.transform==='index-yoy'?12:3));
   const reference=date.toISOString().slice(0,10);
   const previous:HistoryPoint|undefined=history?.series.find(s=>s.seriesId===f.seriesId)?.points.find(p=>p.period===reference);
   // Same exact series, unit and reference period. No interpolation or rebased denominator.
   if(!previous||previous.unit!==f.unit||!Number.isFinite(Number(previous.value))||Number(previous.value)<=0||Date.parse(previous.knownAt)>Date.parse(cutoff)||previous.publishedAt&&Date.parse(previous.publishedAt)>Date.parse(cutoff))continue;
   inputs.push({id:previous.id,value:previous.value,period:previous.period,knownAt:previous.knownAt,unit:previous.unit});
   value=(value/Number(previous.value)-1)*100;
  }
  const periodEnd=endOfPeriod(f),age=contract.field==='policy-rate'&&f.checkedAt&&Date.parse(f.checkedAt)<=Date.parse(cutoff)?(Date.parse(cutoff)-Date.parse(f.checkedAt))/86400000:periodEnd?(Date.parse(cutoff)-Date.parse(periodEnd+'T00:00:00Z'))/86400000:Infinity;
  const maxAge=contract.field==='policy-rate'?21:f.frequency==='quarterly'?200:contract.concept?.includes('rolling')?180:100;
  const release=f.officialRelease,releaseKnown=!!release&&Number.isFinite(Date.parse(release.checkedAt))&&Date.parse(release.checkedAt)<=Date.parse(cutoff),bound=releaseKnown&&release.observationId===f.observationId;
  const verified=bound&&officialReleaseMatches({cutoff,observationId:f.observationId,externalId:f.externalId,period:f.period,periodEnd:f.periodEnd,value:f.value,officialRelease:release});
  const overdue=releaseKnown&&(!Number.isFinite(Date.parse(release.validUntil))||Date.parse(release.validUntil)<=Date.parse(cutoff));
  const ageDeadline=Date.parse(cutoff)+(maxAge-age)*86400000;
  const deadline=releaseKnown?Math.min(ageDeadline,Date.parse(release.validUntil)):ageDeadline;
  facts.push({validUntil:Number.isFinite(deadline)?new Date(deadline).toISOString():null,field:contract.field,currency,value,unit:contract.field==='policy-rate'?'percent per annum':contract.field==='inflation-yoy'||contract.field==='core-inflation-yoy'?'percent y/y':contract.field==='gdp-qoq'?'percent q/q':'percent of labour force',period:f.period,periodEnd,frequency:f.frequency,
   knownAt:inputs.map(i=>i.knownAt).sort((a,b)=>Date.parse(b)-Date.parse(a))[0],sourceIds:inputs.map(i=>i.id),inputs,
   source:f.source,sourceUrl:f.sourceUrl,externalId:f.externalId,definition:f.definition,concept:contract.concept??f.name,transform:contract.transform??'native',
   freshness:age>=0&&age<=maxAge&&!overdue?'current':'stale',publishedAt:f.publishedAt,vintage:f.vintage,checkedAt:f.checkedAt,
   latestReleaseVerified:verified,releaseStatus:verified?'verified-latest':overdue?'overdue':'verification-missing'});
 }
 return {facts,missing:MACRO_FIELDS.filter(field=>!facts.some(f=>f.field===field)),stale:facts.filter(f=>f.freshness==='stale').map(f=>f.field)};
}
