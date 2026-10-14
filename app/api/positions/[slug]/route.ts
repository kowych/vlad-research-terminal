import {updateDashboard} from '@/lib/positions/repository.server';
import {requirePositionWrite,positionJson,positionFailure} from '@/lib/positions/access.server';
export const runtime='nodejs';
export async function PATCH(request:Request,{params}:{params:Promise<{slug:string}>}){try{await requirePositionWrite(request);return Response.json(await updateDashboard((await params).slug,await positionJson(request)));}catch(error){return positionFailure(error);}}
