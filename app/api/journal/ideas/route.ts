import {journalCommand} from '@/lib/journal/repository.server';
import {requireJournalWrite,commandBody,journalFailure,journalHeaders} from '@/lib/journal/http.server';
export const runtime='nodejs';
export async function POST(request:Request){try{await requireJournalWrite(request);const {input,uploads}=await commandBody(request);return Response.json(await journalCommand(input,uploads),{headers:journalHeaders});}catch(e){return journalFailure(e);}}
