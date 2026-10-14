import {refreshAllowed} from '@/lib/fx-tracker/refresh-access';
import {calendarRefreshState,startCalendarRefresh} from '@/lib/calendar/refresh.server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
export async function GET(){
 try{return Response.json(await calendarRefreshState(),{headers});}
 catch{return Response.json({message:'Calendar refresh status unavailable.'},{status:503,headers});}
}
export async function POST(request:Request){
 if(!refreshAllowed(request,{enabled:process.env.FX_TRACKER_REFRESH_ENABLED==='1',development:process.env.NODE_ENV==='development',localMode:process.env.FX_TRACKER_LOCAL_MODE==='1',token:process.env.FX_TRACKER_REFRESH_TOKEN}))
  return Response.json({message:'Calendar refresh is disabled or unauthorised.'},{status:403,headers});
 try{
  const result=await startCalendarRefresh();
  return Response.json(result,{status:result.created?(result.status==='failed'?503:202):200,headers});
 }catch{return Response.json({message:'Calendar refresh could not start.'},{status:503,headers});}
}
