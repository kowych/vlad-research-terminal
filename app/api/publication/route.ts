import {journalOwner,journalHeaders} from '@/lib/journal/http.server';
import {readPublicationState} from '@/lib/public-site/publication.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){if(!await journalOwner(request))return Response.json({message:'Owner login required.'},{status:403,headers:journalHeaders});try{return Response.json({publication:await readPublicationState()},{headers:journalHeaders});}catch{return Response.json({message:'Publication status unavailable.'},{status:503,headers:journalHeaders});}}
