import {readSessionPlan,saveSessionPlan} from '@/lib/positions/session.server';
import {requirePositionWrite,positionJson,positionFailure} from '@/lib/positions/access.server';
import {isOwner} from '@/lib/positions/owner.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){if(!await isOwner())return Response.json({message:'Owner login required.'},{status:403});try{return Response.json(await readSessionPlan(),{headers:{'Cache-Control':'no-store'}});}catch(e){return positionFailure(e);}}
export async function POST(request:Request){try{await requirePositionWrite(request);return Response.json(await saveSessionPlan(await positionJson(request)));}catch(e){return positionFailure(e);}}
