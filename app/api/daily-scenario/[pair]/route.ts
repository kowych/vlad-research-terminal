import {isOwner} from '@/lib/positions/owner.server';
import {readScenarioPreview} from '@/lib/research/daily-scenario-preview.server';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{pair:string}>}){
 const headers={'cache-control':'private, no-store','vary':'Cookie'};
 if(!await isOwner())return Response.json({error:'Owner access required'},{status:403,headers});
 const sample=new URL(request.url).searchParams.get('sample')??'current';
 if(!['current','historical'].includes(sample))return Response.json({error:'Unknown sample'},{status:400,headers});
 try{const {pair}=await params,packet=await readScenarioPreview(pair,sample as 'current'|'historical');return packet?Response.json(packet,{headers}):Response.json({error:'Preview unavailable'},{status:404,headers});}
 catch{return Response.json({error:'Saved preview unavailable'},{status:503,headers});}
}
