import {readJournalFile} from '@/lib/journal/repository.server';
import {journalOwner,journalHeaders} from '@/lib/journal/http.server';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 try{const file=await readJournalFile((await params).id,await journalOwner(request));if(!file)return new Response('Not found',{status:404,headers:journalHeaders});const extension=file.mime_type==='image/png'?'png':file.mime_type==='image/jpeg'?'jpg':'webp';return new Response(new Uint8Array(file.bytes),{headers:{...journalHeaders,'Content-Type':file.mime_type,'Content-Disposition':`${new URL(request.url).searchParams.has('download')?'attachment':'inline'}; filename="screenshot.${extension}"`,'Content-Security-Policy':"sandbox; default-src 'none'"}});}catch{return new Response('Not found',{status:404,headers:journalHeaders});}
}
