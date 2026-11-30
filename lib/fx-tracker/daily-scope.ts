import scope from '../../data/daily-scope.json';
import {MARKET_CATALOG} from '../market/catalog';
import type {DailyMarket} from './daily-markets';
// Owner Daily coverage only. Never alter the shared catalog, evidence or links.
export const DAILY_INSTRUMENT_IDS:readonly string[]=scope.instrumentIds;
const ids=new Set(DAILY_INSTRUMENT_IDS);
export const inDailyScope=(instrumentId:string)=>ids.has(instrumentId);
export const DAILY_INSTRUMENTS=MARKET_CATALOG.instruments.filter(i=>inDailyScope(i.id));
export function dailyScopeBoard<T>(board:Record<string,T>):Record<string,T>{return Object.fromEntries(Object.entries(board).filter(([id])=>inDailyScope(id)));}
export function dailyScopeMarkets(rows:DailyMarket[]):DailyMarket[]{
 const visible=rows.filter(row=>inDailyScope(row.instrumentId));
 // Availability does not decide membership. BTC/ETH remain visible when no
 // accepted native result exists; removing seven cards must not manufacture one.
 for(const i of DAILY_INSTRUMENTS)if(!visible.some(row=>row.instrumentId===i.id))visible.push({instrumentId:i.id,symbol:i.label,card:null,poi:null,point:null,state:'unavailable',screening:false});
 return visible;
}
