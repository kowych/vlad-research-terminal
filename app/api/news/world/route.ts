import {readWorldNews} from '@/lib/news/world.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 try{return Response.json(await readWorldNews({country:(params.get('country')??'').toUpperCase(),search:params.get('q')??'',period:params.get('period')??'week'}),{headers:{'Cache-Control':'no-store'}});}
 catch(error){return Response.json({message:error instanceof RangeError?'Invalid world-news filters.':'Saved world context is temporarily unavailable.'},{status:error instanceof RangeError?400:503,headers:{'Cache-Control':'no-store'}});}
}
