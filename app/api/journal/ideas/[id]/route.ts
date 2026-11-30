import {journalOwner,requireJournalWrite,journalHeaders,journalFailure,commandBody} from '@/lib/journal/http.server';
import {PositionError} from '@/lib/positions/contracts';
import {deletionPreview,purgeObservation} from '@/lib/journal/purge.server';
import {startPublicationWorker} from '@/lib/public-site/publication.server';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{if(!await journalOwner(request))throw new PositionError(403,'Owner login required.');return Response.json(await deletionPreview((await params).id),{headers:journalHeaders});}catch(e){return journalFailure(e);}}
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){try{
 await requireJournalWrite(request);const {input,uploads}=await commandBody(request);if(uploads.length)throw new PositionError(400,'Deletion does not upload files.');
 const result=await purgeObservation((await params).id,input.version,input.confirmation);if(result.publicationRequested)await startPublicationWorker();
 return Response.json({...result,publication:result.publicationRequested?'requested':'unchanged'},{headers:journalHeaders});
}catch(e){return journalFailure(e);}}
