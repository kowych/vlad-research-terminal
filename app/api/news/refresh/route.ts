import {ownerRefreshAllowed} from '@/lib/fx-tracker/refresh-owner.server';
import {newsRefreshState} from '@/lib/news/refresh.server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(){
 try{const state=await newsRefreshState();return Response.json({...state,enabled:false,refreshPath:'/daily'},{headers});}
 catch{return Response.json({message:'News refresh status unavailable.'},{status:503,headers});}
}
export async function POST(request:Request){
 if(!await ownerRefreshAllowed(request))
  return Response.json({message:'News refresh is disabled or unauthorised.'},{status:403,headers});
 return Response.json({message:'News updates run only from Daily Refresh.',refreshPath:'/daily'},{status:410,headers});
}
