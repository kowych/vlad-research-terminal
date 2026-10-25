import {ownerRefreshAllowed} from '@/lib/fx-tracker/refresh-owner.server';
import {isOwner} from '@/lib/positions/owner.server';
import {calendarRefreshState,startCalendarRefresh} from '@/lib/calendar/refresh.server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(){
 try{const state=await calendarRefreshState();return Response.json({...state,enabled:state.enabled&&await isOwner()},{headers});}
 catch{return Response.json({message:'Calendar refresh status unavailable.'},{status:503,headers});}
}
export async function POST(request:Request){
 if(!await ownerRefreshAllowed(request))
  return Response.json({message:'Calendar refresh is disabled or unauthorised.'},{status:403,headers});
 try{
  const result=await startCalendarRefresh();
  return Response.json(result,{status:result.created?(result.status==='failed'?503:202):200,headers});
 }catch{return Response.json({message:'Calendar refresh could not start.'},{status:503,headers});}
}
