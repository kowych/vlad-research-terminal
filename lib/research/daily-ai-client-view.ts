import type {DailyAiState} from './daily-ai';
// API view only (owner Daily page): the stored state is ~6 MB, mostly facts the card never cites and the candle
// evidence behind priceContext. The card cites facts from the result and from each instrument's levels, nearest high
// and price context, so a fact is kept when its id appears there; nothing is rewritten. Translation and hashing keep
// using readDailyAi's full state.
export function dailyAiClientView<T extends {selected:DailyAiState|null}>(view:T):T{
 const s=view.selected;if(!s)return view;
 const ids=new Set<string>(),walk=(v:unknown)=>{if(typeof v==='string')ids.add(v);else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')Object.values(v).forEach(walk);};
 const {packet,previous}=s;walk(s.result);for(const i of Object.values(s.snapshot?.instruments??{}))walk([i.levels,i.nearestHigh,i.priceContext&&{...i.priceContext,evidence:null}]);
 const snapshot=s.snapshot&&{...s.snapshot,instruments:Object.fromEntries(Object.entries(s.snapshot.instruments).map(([k,i])=>{if(!i.priceContext)return [k,i];const priceContext:Partial<typeof i.priceContext>={...i.priceContext};delete priceContext.evidence;return [k,{...i,priceContext}];}))};
 return {...view,selected:{...s,snapshot,packet:packet&&{...packet,facts:packet.facts.filter(f=>ids.has(f.id))},previous:previous&&{...previous,facts:previous.facts.filter(f=>ids.has(f.id))}}} as T;
}
