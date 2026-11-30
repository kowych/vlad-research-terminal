import type {PublicSnapshot,PublicStatistic} from './snapshot';
import {countries} from '../../data/countries';
// Existing ECB reference series only. These are canonical saved USD cross-rates,
// not Twelve Data/Yahoo quotes; their transformation is disclosed in the UI.
const referenceCodes=new Set(['AUD','CAD','CHF','CNY','GBP','INR','JPY','KRW','NOK','NZD','PLN','SEK','TRY','USD']);
export function allowedEcbStatistic(row:{country:string;slug:string;externalId:string;unit:string}){
 if(row.slug==='policy-rate')return row.externalId==='FM.B.U2.EUR.4F.KR.MRR_FR.LEV'&&row.unit.startsWith('percent')&&(row.country==='EA'||countries.find(c=>c.iso2===row.country)?.currency==='EUR');
 const match=/^EXR\.D\.([A-Z]{3})\.EUR\.SP00\.A$/.exec(row.externalId);
 const currency=countries.find(c=>c.iso2===row.country)?.currency;
 return row.slug==='fx-usd'&&currency!=='USD'&&row.unit==='USD per local currency'&&!!match&&referenceCodes.has(match[1])&&match[1]===(currency==='EUR'?'USD':currency);
}
export function countryStatistics(snapshot:Pick<PublicSnapshot,'statistics'>,country:string):PublicStatistic[]{
 const euro=countries.find(c=>c.iso2===country)?.currency==='EUR';
 const rows=snapshot.statistics.filter(s=>s.country===country||(euro&&s.country==='EA')).sort((a,b)=>Number(b.country===country)-Number(a.country===country));
 return [...new Map(rows.map(s=>[s.source+':'+s.externalId,s] as const).reverse()).values()];
}
