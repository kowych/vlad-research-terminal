import 'server-only';
import {query} from '@/lib/database';
import {archivedInputs} from './archive.server';
import {buildSnapshot} from '@/lib/fx-tracker/core';
import {priceBook,type PriceBook} from './prices';
// Pure reads from the immutable price archive. No calendar, assessment or context writes.
export async function readMarketPricesAt(now:Date,run:typeof query=query):Promise<PriceBook>{
 const {records,refs}=await archivedInputs(now,run,true);
 return priceBook(buildSnapshot(records,[],now),refs);
}
let inFlight:Promise<PriceBook>|undefined;
export function readMarketPrices():Promise<PriceBook>{
 if(inFlight)return inFlight;
 const task=readMarketPricesAt(new Date());inFlight=task;
 void task.finally(()=>{if(inFlight===task)inFlight=undefined;}).catch(()=>{});
 return task;
}
