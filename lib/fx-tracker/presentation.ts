import {resolveInstrument} from '../market/catalog';
export const MARKET_FILTERS = [
 {value:'all',label:'All markets'}, {value:'screening',label:'Screening'},
 {value:'hot',label:'High volatility'}, {value:'elev',label:'Elevated uncertainty'},
 {value:'ready',label:'Catalyst + volatility'}, {value:'coil',label:'Compression'}, {value:'calm',label:'Quiet'},
] as const;
export type MarketFilter = typeof MARKET_FILTERS[number]['value'];
export function stateLabel(state:string) {
 return MARKET_FILTERS.find(f=>f.value===state)?.label ?? 'Unavailable';
}
export function matchesMarketFilter(state:string,filter:MarketFilter,screening=false) {
 return filter==='all' || (filter==='screening'?screening:state===filter);
}

export function availableMarketFilters(cards: readonly {state:string;screening?:boolean}[]) {
 return MARKET_FILTERS.map(filter=>({...filter,count:cards.filter(card=>matchesMarketFilter(card.state,filter.value,card.screening)).length}))
  .filter(filter=>filter.value==='all' || filter.value==='screening' || filter.count>0);
}

// Keep frozen engine outputs intact while distinguishing old risk heuristics.
export function technicalReasons(verdict:string){
 return verdict.split('\n').filter(s=>s.startsWith('- ')&&!s.startsWith('- Market regime — RISK N/A'))
 .map(s=>s.slice(2).replace(/; regime N\/A$/,'').replace('Market regime — RISK ','Legacy risk heuristic: ').replace(/; regime /,'; legacy risk heuristic '));
}

export const ASSET_FILTERS=[{value:'all',label:'All assets'},{value:'forex',label:'Forex'},{value:'index',label:'Indices'},{value:'crypto',label:'Crypto'},{value:'commodity',label:'Commodities'}] as const;
export type AssetFilter=typeof ASSET_FILTERS[number]['value'];
export function assetCategory(instrumentId:string):Exclude<AssetFilter,'all'>|'unknown'{
 const i=resolveInstrument(instrumentId);
 if(!i)return 'unknown';
 if(i.assetClass==='fx')return i.baseCurrency&&i.quoteCurrency?'forex':'index';
 if(i.assetClass==='equity'||i.assetClass==='index')return 'index';
 return i.assetClass==='crypto'?'crypto':i.assetClass==='commodity'?'commodity':'unknown';
}
export function matchesAssetFilter(instrumentId:string,filter:AssetFilter){return filter==='all'||assetCategory(instrumentId)===filter;}
