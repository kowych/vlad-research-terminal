import {energyContract} from './energy';
import {countries} from '../../data/countries';
import {resolveInstrument} from '../market/catalog';
import type {NewsEvent} from './context';
import type {RiskEvent} from '../macro';

export const DECISION_NEWS_RULES='decision-news-v2';
export type AssetExposure={id:string;label:string;kind:'currency'|'instrument';basis:'policy-expectations'|'financing'|'oil-supply'|'oil-risk'|'products-access';reason:string};
export type DecisionNews={rules:typeof DECISION_NEWS_RULES;assets:AssetExposure[];review:string;energyLabel?:string};
type Candidate=Pick<NewsEvent,'title'|'relevance'|'verification'|'indicators'|'instrumentIds'|'countryIso2'|'countryScopes'|'editorial'>;

// A geographic mention or an old impact score never establishes an asset link.
// This is a conservative exposure interpretation, not a buy/sell forecast.
export function decisionNews(event:Candidate):DecisionNews|null {
 const ed=event.editorial;
 if(event.relevance!=='MARKET_MOVING'||event.verification==='UNVERIFIED'||!ed||ed.disposition!=='essential'||ed.supersededBy)return null;
 if(!ed.reviewId||!ed.brief?.trim())return null;
 const energy=energyContract(ed.assetExposure,ed.channel,ed.phase);
 if(ed.assetExposure&&!energy)return null;
 if(['threat','proposal','proposed'].includes(ed.phase)&&!energy)return null;
 const facts=ed.brief;
 const assets:AssetExposure[]=[];
 let review='';
 const currency=(code:string,basis:AssetExposure['basis'],reason:string)=>{
  if(!assets.some(a=>a.id===code))assets.push({id:code,label:code,kind:'currency',basis,reason});
 };
 const instrument=(id:string,basis:AssetExposure['basis'],reason:string)=>{
  const record=resolveInstrument(id);if(record&&!assets.some(a=>a.id===record.id))assets.push({id:record.id,label:record.id==='xau-usd'?'Gold':record.id==='wti-crude'?'WTI':record.label,kind:'instrument',basis,reason});
 };
 if(energy){
  instrument('wti-crude',energy.basis as AssetExposure['basis'],ed.assetExposure!.reason);
  return {rules:DECISION_NEWS_RULES,assets,review:energy.review,energyLabel:energy.label};
 }
 if(ed.channel==='monetary-policy'||ed.channel==='financing'){
  const basis=ed.channel==='financing'?'financing':'policy-expectations';
  const reason=basis==='financing'?'Funding and yield changes can affect currency and discount-rate risk.':'Inflation, labour, growth or policy changes can alter expected interest-rate differences.';
  const direct=event.countryIso2.filter(c=>event.countryScopes[c]==='direct');
  const codes=ed.release?.currency?[ed.release.currency]:[...new Set(direct.map(c=>countries.find(row=>row.iso2===c)?.currency).filter((c):c is string=>!!c))];
  if(ed.policyAreas?.some(c=>c==='U2'||c==='EA'))codes.push('EUR');
  for(const code of [...new Set(codes)])if(['USD','EUR','JPY','GBP','CAD','AUD','NZD','CHF','PLN','SEK','NOK'].includes(code))currency(code,basis,reason);
  if(assets.some(a=>a.id==='USD'))instrument('xau-usd',basis,'US policy and yield expectations are a possible gold channel; direction depends on real yields, USD and positioning.');
  review=basis==='financing'?'Review financing risk and the existing scenario; a nominal yield move alone does not establish a crisis.':'Review the policy scenario against pre-release expectations, revisions and current yields. A prior-period change alone is not a surprise.';
 }else if(['energy-supply','shipping'].includes(ed.channel??'')){
  if(/\b(?:unchanged|no change|maintain(?:s|ed)? .{0,60}(?:baseline|production level))\b/i.test(facts))return null;
  // Require a reviewed, quantified oil change rather than conflict rhetoric.
  if(!/\b(?:oil|crude|brent|diesel|barrels)\b/i.test(facts)||!/(?:\$\s*\d[\d,.]*|\b\d[\d,.]*\s*(?:(?:million|billion|thousand)\s+)?(?:barrels|bpd|mbpd|tonnes|metric tons)\b)/i.test(facts)||!/(?:release|outage|shut|loss|disrupt|higher|lower|revis|increase|cut)/i.test(facts))return null;
  instrument('wti-crude','oil-supply','A material oil-supply change or revised supply outlook is relevant to WTI; Brent evidence is cross-market context.');
  review=ed.phase==='decision'?'Review the oil-supply scenario and implementation. An announced release is not proof that all barrels have reached the market.':'Review the oil-supply assumptions. A forecast revision is not a price target or an observed future outcome.';
 }
 return assets.length?{rules:DECISION_NEWS_RULES,assets,review}:null;
}
export function hasAsset(decision:DecisionNews|null,asset:string){return !!decision?.assets.some(a=>a.id===asset);}
// The Macro client needs display fields and the resolved exposure, not the
// archived input/reaction/cluster payload. Evidence/version readers stay intact.
export function riskTapeEvent(event:NewsEvent):RiskEvent{
 return {id:event.id,title:event.title,eventType:event.eventType,materiality:event.materiality,score:event.score,
  impactScope:event.impactScope,occurredAt:event.occurredAt,timeBasis:event.timeBasis,
  sourceName:event.sourceName,sourceCount:event.sourceCount,originalUrl:event.originalUrl,
  indicators:event.indicators,verification:event.verification,relevance:event.relevance,
  countryIso2:event.countryIso2,editorial:event.editorial,decision:decisionNews(event)};
}
export function matchesInstrument(decision:DecisionNews,instrumentId:string){
 const instrument=resolveInstrument(instrumentId);if(!instrument)return false;
 return decision.assets.some(a=>a.kind==='instrument'?a.id===instrument.id:instrument.assetClass==='fx'&&(instrument.baseCurrency===a.id||instrument.quoteCurrency===a.id)||instrument.id==='dxy'&&a.id==='USD');
}
