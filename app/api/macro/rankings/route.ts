import {readRankingBoard} from '@/lib/research/currency-ranking.server';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(){
 try{return Response.json(await readRankingBoard(),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'Rankings unavailable.'},{status:503});}
}
