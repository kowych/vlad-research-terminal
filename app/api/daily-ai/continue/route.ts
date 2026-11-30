import {requireOwnerOrigin,requestOwnerToken,validOwnerToken} from '@/lib/positions/owner.server';
import {boundedBody} from '@/lib/positions/access.server';
import {acknowledgeDailyUnknownCost} from '@/lib/research/assistant-ledger.server';
import {recoverInterruptedDailyAi} from '@/lib/research/daily-ai-recovery.server';
import {query} from '@/lib/database';
export const runtime='nodejs';
const headers={'cache-control':'private, no-store','vary':'Cookie'};
export async function POST(request:Request){
 try{requireOwnerOrigin(request);if(!await validOwnerToken(requestOwnerToken(request)))return Response.json({error:'Owner required'},{status:403,headers});const value=JSON.parse((await boundedBody(request,1024)).toString());
  if(!value||Object.keys(value).some(k=>!['invocationId','confirmUnknownCost'].includes(k))||value.confirmUnknownCost!==true||typeof value.invocationId!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value.invocationId))return Response.json({error:'Invalid confirmation'},{status:400,headers});
  const r=(await query<{id:string}>("select run_id::text id from fundamental_ai_budget_events where invocation_id=$1 and phase='reserved' and metadata->>'feature'='daily-ai-v1'",[value.invocationId])).rows[0];if(r)await recoverInterruptedDailyAi({id:r.id});
  return Response.json(await acknowledgeDailyUnknownCost(value.invocationId,'Owner explicitly permits a new manual Daily while this completed attempt cost remains unknown.'),{headers});
 }catch(e){const code=(e as {status?:number}).status;return Response.json({error:code===403?'Owner required':'Continuation not confirmed; the saved attempt is retained.'},{status:code===403?403:409,headers});}
}
