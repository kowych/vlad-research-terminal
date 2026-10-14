export const MARKET_FILTERS = [
 {value:'all',label:'All markets'},
 {value:'hot',label:'High volatility'}, {value:'elev',label:'Elevated uncertainty'},
 {value:'ready',label:'Ready to move'}, {value:'coil',label:'Compression'}, {value:'calm',label:'Quiet'},
] as const;
export type MarketFilter = typeof MARKET_FILTERS[number]['value'];
export function stateLabel(state:string) {
 return MARKET_FILTERS.find(f=>f.value===state)?.label ?? 'Unavailable';
}
export function matchesMarketFilter(state:string,filter:MarketFilter) {
 return filter==='all' || state===filter;
}

export function availableMarketFilters(cards: readonly {state:string}[]) {
 return MARKET_FILTERS.map(filter=>({...filter,count:cards.filter(card=>matchesMarketFilter(card.state,filter.value)).length}))
  .filter(filter=>filter.value==='all' || filter.count>0);
}

// Keep frozen engine outputs intact while distinguishing old risk heuristics.
export function technicalReasons(verdict:string){
 return verdict.split('\n').filter(s=>s.startsWith('- ')&&!s.startsWith('- Market regime — RISK N/A'))
 .map(s=>s.slice(2).replace(/; regime N\/A$/,'').replace('Market regime — RISK ','Legacy risk heuristic: ').replace(/; regime /,'; legacy risk heuristic '));
}
