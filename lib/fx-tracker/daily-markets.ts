import type {TrackerCard} from './analysis';
import {POI_SCOPE,screeningPoint,type PoiRow,type PriceLocation,type PoiPoint} from '../market/price-location';
export type DailyMarket={instrumentId:string;symbol:string;card:TrackerCard|null;poi:PoiRow|null;point:PoiPoint|null;state:string;screening:boolean};
// One stable list. A filter never substitutes different cards or source universes.
export function dailyMarkets(cards:TrackerCard[],location:PriceLocation|undefined,now:string):DailyMarket[]{
 const result:DailyMarket[]=cards.map(card=>{const poi=location?.rows.find(r=>r.instrumentId===card.instrumentId)??null,point=screeningPoint(poi,now);return {instrumentId:card.instrumentId,symbol:card.pair,card,poi,point,state:poi?.marketState??card.state,screening:!!point};});
 for(const item of POI_SCOPE){if(result.some(r=>r.instrumentId===item.id))continue;const poi=location?.rows.find(r=>r.instrumentId===item.id)??null,point=screeningPoint(poi,now);result.push({instrumentId:item.id,symbol:item.symbol,card:null,poi,point,state:poi?.marketState??'unavailable',screening:!!point});}
 return result;
}
