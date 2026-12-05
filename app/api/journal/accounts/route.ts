import {readAccountSizes,saveAccountSize} from '@/lib/journal/repository.server';
import {journalOwner,journalHeaders,requireJournalWrite,commandBody,journalFailure} from '@/lib/journal/http.server';
import {startPublicationWorker} from '@/lib/public-site/publication.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
// Private account sizes behind % results: owner session only, never part of public output.
export async function GET(request:Request){try{if(!await journalOwner(request))return Response.json({message:'Owner session expired. Sign in again.'},{status:403,headers:journalHeaders});return Response.json({sizes:await readAccountSizes()},{headers:journalHeaders});}catch(e){return journalFailure(e);}}
export async function POST(request:Request){try{await requireJournalWrite(request);const {input,uploads}=await commandBody(request);if(uploads.length)throw Error('Unexpected files');const saved=await saveAccountSize(input);await startPublicationWorker();return Response.json(saved,{headers:journalHeaders});}catch(e){return journalFailure(e);}}
