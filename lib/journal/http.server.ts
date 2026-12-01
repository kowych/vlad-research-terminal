import 'server-only';
import {boundedBody,requirePositionWrite,positionFailure} from '@/lib/positions/access.server';
import {requestOwnerToken,validOwnerToken} from '@/lib/positions/owner.server';
import {PositionError} from '@/lib/positions/contracts';
import {object,id} from './contracts';
import type {Upload} from './repository.server';
export const journalOwner=(request:Request)=>validOwnerToken(requestOwnerToken(request));
export const requireJournalWrite=requirePositionWrite;
export const journalHeaders={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
export async function commandBody(request:Request){
 const bytes=await boundedBody(request,25*1024*1024+262144);
 if(request.headers.get('content-type')?.startsWith('multipart/form-data')){
  const copy=new Response(new Uint8Array(bytes),{headers:{'content-type':request.headers.get('content-type')!}});let form:FormData;try{form=await copy.formData();}catch{throw new PositionError(400,'Invalid upload.');}
  const raw=form.get('command');if(typeof raw!=='string'||Buffer.byteLength(raw)>262144)throw new PositionError(413,'Journal command is too large.');
  let input;try{input=object(JSON.parse(raw));}catch{throw new PositionError(400,'Invalid journal command.');}
  const uploads:Upload[]=[];let total=0;
  for(const [name,file] of form){if(name==='command')continue;if(!name.startsWith('image:')||typeof file==='string')throw new PositionError(400,'Invalid image part.');const imageId=id(name.slice(6));if(file.size>8388608||!file.size)throw new PositionError(413,'Each screenshot must be 1 byte–8 MB.');total+=file.size;if(total>24*1024*1024||uploads.length>=12)throw new PositionError(413,'Up to 12 images, 24 MB total per save.');uploads.push({id:imageId,bytes:Buffer.from(await file.arrayBuffer())});}
  return {input,uploads};
 }
 if(bytes.length>262144)throw new PositionError(413,'Journal command is too large.');
 try{return {input:object(JSON.parse(bytes.toString('utf8'))),uploads:[]};}catch{throw new PositionError(400,'Invalid journal command.');}
}
export function journalFailure(error:unknown){if((error as {code?:string})?.code==='23505')return Response.json({message:'An active idea already exists for this instrument. Your draft is retained.'},{status:409,headers:journalHeaders});return positionFailure(error);}
