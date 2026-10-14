import {ownerLogin,requireOwnerOrigin,ownerCookie} from '@/lib/positions/owner.server';
import {positionJson,positionFailure} from '@/lib/positions/access.server';
export const runtime='nodejs';
export async function POST(request:Request){try{requireOwnerOrigin(request);const token=await ownerLogin((await positionJson(request)).password);return Response.json({ok:true},{headers:{'Set-Cookie':ownerCookie(token),'Cache-Control':'no-store'}});}catch(e){return positionFailure(e);}}
