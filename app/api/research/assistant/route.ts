import {after} from 'next/server';
import {assistantGET,assistantPOST} from '@/lib/research/ai-context-pilot-http.server';
import {pilotEnabled,executePilot} from '@/lib/research/ai-context-pilot-service.server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>assistantGET(request);
export const POST=(request:Request)=>assistantPOST(request,{enabled:pilotEnabled,schedule:state=>after(async()=>{await executePilot(state);})});
