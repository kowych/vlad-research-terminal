import {createMonth,readJournal} from '@/lib/journal/repository.server';
import {journalOwner,journalHeaders,requireJournalWrite,commandBody,journalFailure} from '@/lib/journal/http.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){try{const u=new URL(request.url);const owner=await journalOwner(request);return Response.json({...await readJournal(u.searchParams.get('instrument')??'eur-usd',u.searchParams.get('month')??'',owner),owner},{headers:journalHeaders});}catch(e){return journalFailure(e);}}
export async function POST(request:Request){try{await requireJournalWrite(request);const {input,uploads}=await commandBody(request);if(uploads.length)throw Error('Unexpected files');return Response.json(await createMonth(input),{status:201,headers:journalHeaders});}catch(e){return journalFailure(e);}}
