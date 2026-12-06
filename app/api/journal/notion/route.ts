import {commandBody,journalFailure,journalHeaders,requireJournalWrite} from '@/lib/journal/http.server';
import {readNotionImport,chooseNotionInstrument} from '@/lib/journal/notion-import.server';
import {applyNotionDraft,clearNotionDrafts} from '@/lib/journal/notion-apply.server';
import {PositionError,uuid} from '@/lib/positions/contracts';
import {startPublicationWorker} from '@/lib/public-site/publication.server';
import {queueJournalTranslation} from '@/lib/translation/author.server';

export const runtime='nodejs';
export async function POST(request:Request) {
 try {
  await requireJournalWrite(request);
  if(process.env.NOTION_JOURNAL_IMPORT_ENABLED!=='1')throw new PositionError(404,'Notion import is unavailable.');
  const params=new URL(request.url).searchParams,page=params.get('page')??'';
  const {input,uploads}=await commandBody(request);
  if(input.action==='clear'){
   const {draftIds,sourceIds}=input;
   if(uploads.length||!Array.isArray(draftIds)||!draftIds.every(uuid)||!Array.isArray(sourceIds)||!sourceIds.every(uuid))
    throw new PositionError(400,'Invalid draft selection.');
   const skipped=await clearNotionDrafts(draftIds,sourceIds);
   return Response.json({ok:true,skipped},{headers:journalHeaders});
  }
  if(input.action==='choose'){
   if(uploads.length)throw new PositionError(400,'Choosing an instrument does not upload files.');
   const item=await chooseNotionInstrument(page,String(input.instrumentId??''));
   if(!item)throw new PositionError(404,'Notion source or instrument unavailable.');
   return Response.json({id:item.id},{headers:journalHeaders});
  }
  const source=await readNotionImport(page);
  const draft=source?.drafts.find(item=>item.id===params.get('draft'));
  if(!draft)throw new PositionError(404,'Notion draft unavailable.');
  const saved=await applyNotionDraft(draft,input,uploads); // The apply transaction has committed.
  // Same follow-up actions as an ordinary Journal save (owner decision 2026-11-30): translate the saved record, publish if requested.
  if('idea' in saved&&saved.idea){
   try{await queueJournalTranslation(saved.idea,input.action==='update'?draft.id:saved.idea.id);}catch{console.error('Author translation could not be queued; original remains saved.');}
  }
  if('publicationRequested' in saved&&saved.publicationRequested)await startPublicationWorker();
  return Response.json(saved,{headers:journalHeaders});
 }catch(error){return journalFailure(error);}
}
