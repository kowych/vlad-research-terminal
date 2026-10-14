import {requireOwnerOrigin,revokeOwner,requestOwnerToken,ownerCookie} from '@/lib/positions/owner.server';
import {positionFailure} from '@/lib/positions/access.server';
export const runtime='nodejs';
export async function POST(request:Request){try{requireOwnerOrigin(request);await revokeOwner(requestOwnerToken(request));return Response.json({ok:true},{headers:{'Set-Cookie':ownerCookie(''),'Cache-Control':'no-store'}});}catch(e){return positionFailure(e);}}
