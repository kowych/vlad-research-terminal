import {closedPoiBar,type PoiBar} from '../market/price-location';
import {smaRevisions} from './daily-sma';
export const EXISTING_USD_BASKET={constant:55.1557,legs:{'EUR/USD':-.576,'USD/JPY':.136,'GBP/USD':-.119,'USD/CAD':.091,'USD/CHF':.036}};
// Preparation only. These are synchronized synthetic CLOSES, not index OHLC.
// The missing SEK leg and different constant must not be relabelled ICE DXY.
export function existingBasketCloses(inputs:Record<string,PoiBar[]>,tf:'H4'|'D1',cutoff:string){
 const legs=Object.entries(EXISTING_USD_BASKET.legs).map(([symbol,power])=>{if(!inputs[symbol])throw Error('Synthetic basket leg missing: '+symbol);return {symbol,power,bars:smaRevisions(inputs[symbol],cutoff).filter(b=>closedPoiBar(b,tf,cutoff))};});
 const synchronized=legs[0].bars.filter(b=>legs.every(leg=>leg.bars.some(v=>v.start===b.start&&v.end===b.end)));
 return synchronized.slice(-21).map(b=>{const rows=legs.map(leg=>({...leg,bar:leg.bars.find(v=>v.start===b.start&&v.end===b.end)!}));return {start:b.start,end:b.end,close:rows.reduce((value,row)=>value*Math.pow(row.bar.close,row.power),EXISTING_USD_BASKET.constant),inputIds:rows.map(row=>row.bar.inputId),identity:'tracker-dxy-sek-omitted-v1' as const};});
}
