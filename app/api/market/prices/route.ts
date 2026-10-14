import {readMarketPrices} from '@/lib/market/prices.server';
import {quotesOnly} from '@/lib/market/prices';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){
 try{return Response.json(quotesOnly(await readMarketPrices()),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({status:'unavailable',message:'Market price archive is unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
