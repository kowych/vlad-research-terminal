import {journalCommand,readAccountSizes} from '@/lib/journal/repository.server';
import {withPercent} from '@/lib/journal/percent';
import {requireJournalWrite,commandBody,journalFailure,journalHeaders} from '@/lib/journal/http.server';
import {startPublicationWorker} from '@/lib/public-site/publication.server';
import {queueJournalTranslation} from '@/lib/translation/author.server';
export const runtime='nodejs';
export async function POST(request:Request){try{
 await requireJournalWrite(request);const {input,uploads}=await commandBody(request);
 const saved=await journalCommand(input,uploads); // The original transaction has committed.
 if(input.action!=='close-edit'&&input.action!=='continue'&&input.action!=='translation'&&input.action!=='image-publication'&&input.action!=='entry-delete'&&input.action!=='entry-restore'&&input.action!=='observation-complete'&&input.action!=='observation-resume'){
  const recordId=input.action==='review-save'?'review':input.action==='create'||input.action==='edit'?saved.idea.id:String((input.input as Record<string,unknown>).id);
  // Persist/launch the detached task; never wait for OpenAI in this response.
  try{await queueJournalTranslation(saved.idea,recordId);}catch{console.error('Author translation could not be queued; original remains saved.');}
 }
 if(saved.publicationRequested)await startPublicationWorker();
 // The percentage is added for the response only; the saved idea and Notion receipts keep the recorded R alone.
 return Response.json({...saved,idea:withPercent(saved.idea,await readAccountSizes())},{headers:journalHeaders});
}catch(e){return journalFailure(e);}}
