import 'server-only';
import {requestOwnerToken,validOwnerToken,requireOwnerOrigin} from '../positions/owner.server';
import {pilotCommand,PilotError,claimPilot,pilotHistory,pilotDetail,repeatPilot} from './ai-context-pilot-store.server';
import {pilotEnabled} from './ai-context-pilot-service.server';
import type {PilotState} from './ai-context-pilot';
const headers={'cache-control':'private, no-store','vary':'Cookie','x-robots-tag':'noindex, nofollow'};
function failure(error:unknown){return Response.json({error:error instanceof PilotError?error.message:'assistant-unavailable'},{status:error instanceof PilotError?error.status:503,headers});}
export async function assistantGET(request:Request,enabled=pilotEnabled){try{if(!await validOwnerToken(requestOwnerToken(request)))throw new PilotError(403,'owner-required');const params=new URL(request.url).searchParams,id=params.get('id');if(id){const detail=await pilotDetail(id);return detail?Response.json({enabled:enabled(),...detail},{headers}):Response.json({error:'not-found'},{status:404,headers});}return Response.json({enabled:enabled(),...await pilotHistory(params.get('before')??undefined)},{headers});}catch(error){return failure(error);}}
export async function assistantPOST(request:Request,options:{enabled:()=>boolean;schedule:(state:PilotState)=>void}){try{
 if(!await validOwnerToken(requestOwnerToken(request)))throw new PilotError(403,'owner-required');requireOwnerOrigin(request);
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new PilotError(400,'json-required');
 const reader=request.body?.getReader();if(!reader)throw new PilotError(400,'body-required');let bytes=0;const chunks:Uint8Array[]=[];for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.length;if(bytes>10000){await reader.cancel();throw new PilotError(413,'body-too-large');}chunks.push(part.value);}
 let raw:unknown;try{raw=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new PilotError(400,'invalid-json');}const command=pilotCommand(raw);
 // Disabled mode cannot claim or schedule a new request. Saved GETs stay available.
 const repeated=await repeatPilot(command);if(repeated)return Response.json({state:repeated,duplicate:true},{headers});
 if(!options.enabled())throw new PilotError(503,'pilot-disabled');
 const result=await claimPilot(command);if(result.claimed)options.schedule(result.state);
 return Response.json({state:result.state,duplicate:!result.claimed},{status:result.claimed?202:200,headers});
 }catch(error){if(error&&typeof error==='object'&&'status' in error&&error.status===403)return Response.json({error:'same-origin-required'},{status:403,headers});return failure(error);}}
