import {createDashboard} from '@/lib/positions/repository.server';
import {requirePositionWrite,positionJson,positionFailure} from '@/lib/positions/access.server';
export const runtime='nodejs';
export async function POST(request:Request){try{await requirePositionWrite(request);return Response.json(await createDashboard(await positionJson(request)),{status:201});}catch(error){return positionFailure(error);}}
