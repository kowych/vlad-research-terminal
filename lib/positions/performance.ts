import type {QuoteBook} from '../market/prices';
export type PositionQuote={price:number;date:string;quality:string;provider:string};
export function positionQuotes(book:QuoteBook):Record<string,PositionQuote>{
 return Object.fromEntries(Object.entries(book.prices).map(([id,p])=>[id,{price:p.price,date:p.date,quality:p.quality,provider:p.provider}]));
}
export function priceReturn(entry:string|undefined,direction:string,quote:PositionQuote|undefined){
 if(!entry||!quote||!['LONG','SHORT'].includes(direction))return null;
 const start=Number(entry);if(!Number.isFinite(start)||start<=0||!Number.isFinite(quote.price)||quote.price<=0)return null;
 const change=(quote.price-start)*(direction==='SHORT'?-1:1),percent=change/start*100;
 if(!Number.isFinite(percent))return null;
 return {change:change===0?0:change,percent:percent===0?0:percent};
}
export const formatPrice=(value:number)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:8}).format(value);
