import type {TrackerSnapshot} from '../fx-tracker/analysis';
import {syntheticDxyBars} from '../fx-tracker/calculations';
export type MarketPrice={instrumentId:string;seriesId:string;price:number;date:string;provider:string;
 quality:string;freshness:TrackerSnapshot['markets'][number]['quality'];bars:TrackerSnapshot['markets'][number]['bars'];
 inputRevisionId:string|null;inputRevisionIds:string[];generatedAt:string|null};
export type QuoteBook={schemaVersion:1;asOf:string;prices:Record<string,Omit<MarketPrice,'bars'>>};
export type PriceBook={schemaVersion:1;asOf:string;prices:Record<string,MarketPrice>};
export function priceBook(snapshot:TrackerSnapshot,refs:{id:string;key:string}[]=[]):PriceBook {
 const prices:PriceBook['prices']={};
 for(const market of snapshot.markets){
  const bar=market.bars[0];if(!market.identityValid||!bar||!Number.isFinite(bar.close)||bar.close<=0)continue;
  prices[market.instrumentId]={instrumentId:market.instrumentId,seriesId:market.seriesId,price:bar.close,date:bar.datetime,
   provider:market.series.providerLabel,quality:market.status,freshness:market.quality,bars:market.bars,
   inputRevisionId:refs.find(r=>r.key===`market:${market.instrument}`)?.id??null,inputRevisionIds:refs.filter(r=>r.key===`market:${market.instrument}`).map(r=>r.id),generatedAt:market.generatedAt};
 }
 const dxy=snapshot.derivedSeries.find(s=>s.instrumentId==='dxy');
 if(dxy?.available){
  const bars=syntheticDxyBars(Object.fromEntries(snapshot.markets.filter(m=>m.identityValid).map(m=>[m.instrument,m.bars])))
    .map(b=>({datetime:b.datetime,open:Number(b.open),high:Number(b.high),low:Number(b.low),close:Number(b.close)}));
  const latest=bars[0];if(latest&&Number.isFinite(latest.close)&&latest.close>0)prices.dxy={instrumentId:'dxy',seriesId:dxy.seriesId,
   price:latest.close,date:latest.datetime,provider:'Derived USD basket',quality:dxy.quality.state,freshness:dxy.quality,
   bars,inputRevisionId:null,inputRevisionIds:dxy.constituentSeriesIds.flatMap(id=>Object.values(prices).find(p=>p.seriesId===id)?.inputRevisionIds??[]),generatedAt:dxy.quality.referenceAt};
 }
 return {schemaVersion:1,asOf:snapshot.observedAt,prices};
}

export function quotesOnly(book:PriceBook):QuoteBook {
 return {...book,prices:Object.fromEntries(Object.entries(book.prices).map(([id,p])=>[id,{
  instrumentId:p.instrumentId,seriesId:p.seriesId,price:p.price,date:p.date,provider:p.provider,quality:p.quality,
  freshness:p.freshness,inputRevisionId:p.inputRevisionId,inputRevisionIds:p.inputRevisionIds,generatedAt:p.generatedAt,
 }]))};
}
