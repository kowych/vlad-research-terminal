import {attachFile} from '@/lib/positions/repository.server';
import {requirePositionWrite,boundedBody,positionFailure} from '@/lib/positions/access.server';
export const runtime='nodejs';
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){try{await requirePositionWrite(request);const name=new URL(request.url).searchParams.get('filename')??'';return Response.json(await attachFile((await params).slug,name,await boundedBody(request,8388608),Number(request.headers.get('x-position-version'))));}catch(error){return positionFailure(error);}}
