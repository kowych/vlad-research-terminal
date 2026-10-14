import {countries} from '../../data/countries';
import {MARKET_CATALOG} from './catalog';
import type {MacroSeries,MacroPoint} from '../macro';
import type {PriceBook} from './prices';
// These are market quotes. The US broad official index is a different measure from DXY.
export function macroFxSeries(country:string,snapshot:PriceBook,history?:MacroSeries):MacroSeries|undefined {
 const currency=countries.find(c=>c.iso2===country.toUpperCase())?.currency;
 if(!currency||currency==='USD')return history;
 const instrument=MARKET_CATALOG.instruments.find(i=>i.assetClass==='fx'&&
  ((i.baseCurrency===currency&&i.quoteCurrency==='USD')||(i.baseCurrency==='USD'&&i.quoteCurrency===currency)));
 if(!instrument)return history;
 const market=snapshot.prices[instrument.id];
 if(!market||!market.generatedAt||!Number.isFinite(market.price)||market.price<=0)return history;
 const points:MacroPoint[]=market.bars.filter(b=>Number.isFinite(b.close)&&b.close>0).map(b=>({date:b.datetime,value:b.close,segment:'daily' as const})).sort((a,b)=>a.date.localeCompare(b.date));
 if(!points.length)return history;
 const latest={date:market.date,value:market.price};
 if(history&&history.latest.date>latest.date)return history; // Never replace a newer observation with an old cache.
 const unit=instrument.baseCurrency==='USD'?'local currency per USD':'USD per local currency';
 const compatible=history&&['USD per local currency','local currency per USD'].includes(history.unit);
 const older=compatible?history.points.filter(p=>p.date<points[0].date&&Number.isFinite(p.value)&&p.value>0).map(p=>({date:p.date,value:history.unit===unit?p.value:1/p.value})).filter(p=>Number.isFinite(p.value)&&p.value>0):[];
 return {slug:'fx-usd',name:instrument.label,unit,sourceName:market.provider,
  freshness:market.quality==='fresh'?'CURRENT':'DELAYED',latest,asOfDate:latest.date,ingestedAt:market.generatedAt,
  points:[...older,...points],fxQuote:{instrumentId:instrument.id,seriesId:market.seriesId,label:instrument.label,
   quality:market.quality,updatedAt:market.freshness.times.acquiredAt??market.generatedAt,dailyFrom:points[0].date,historySource:older.length?history!.sourceName:null}};
}
