import {requestOwnerToken,validOwnerToken} from '@/lib/positions/owner.server';
import {readDailyAi} from '@/lib/research/daily-ai-store.server';
import {dailyAiClientView} from '@/lib/research/daily-ai-client-view';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'cache-control':'private, no-store','vary':'Cookie'};
export async function GET(request:Request){
 if(!await validOwnerToken(requestOwnerToken(request)))return Response.json({error:'Owner access required'},{status:403,headers});
 const id=new URL(request.url).searchParams.get('id')??undefined;
 try{return Response.json(dailyAiClientView(await readDailyAi(id)),{headers});}catch{return Response.json({error:'Saved Daily AI unavailable'},{status:503,headers});}
}
