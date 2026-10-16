import {readEconomyHistory} from '@/lib/research/economy-history.server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request,context:RouteContext<'/api/macro/economies/[economy]/history'>){
 const {economy}=await context.params;const url=new URL(request.url),raw=url.searchParams.get('months')??'36';
 if(!['12','24','36'].includes(raw)||[...url.searchParams.keys()].some(k=>k!=='months')||url.searchParams.getAll('months').length>1)return Response.json({error:'Choose 12, 24 or 36 months.'},{status:400});
 try{const history=await readEconomyHistory(economy,Number(raw));return history?Response.json(history,{headers:{'Cache-Control':'no-store'}}):Response.json({error:'Unknown economy.'},{status:404});}
 catch{return Response.json({error:'History unavailable.'},{status:503});}
}
