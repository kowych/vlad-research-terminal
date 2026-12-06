import 'server-only';
import {createHash,randomUUID} from 'node:crypto';
import {databaseTransaction} from '../database';
import {PositionError} from '../positions/contracts';
import {object} from './contracts';
import {instant,journalMonth} from './model';
import {activeJournalIdeas,journalCommand,lockJournalInstrument,type Upload} from './repository.server';
import type {PoolClient} from 'pg';

function notionFingerprint(action:unknown,target:unknown,version:unknown,publicUpdate:unknown,payload:Record<string,unknown>,uploads:Upload[]){
 return createHash('sha256').update(JSON.stringify({
  action,target,version,publicUpdate,payload,files:uploads.map(f=>[f.id,createHash('sha256').update(f.bytes).digest('hex')]).sort(),
 })).digest('hex');
}

async function recordNotionSkips(c:PoolClient,drafts:{id:string;instrument:string}[],fingerprint:string){
 return (await c.query(`insert into journal_notion_item_results(draft_id,instrument,fingerprint,result)
  select draft_id,instrument,$3,$4 from unnest($1::uuid[],$2::text[]) as skipped(draft_id,instrument)
  on conflict(draft_id) do nothing`,[drafts.map(d=>d.id),drafts.map(d=>d.instrument),fingerprint,{skipped:true}])).rowCount??0;
}

// Returns how many drafts and unmatched sources were actually skipped.
export async function clearNotionDrafts(draftIds:string[],sourceIds:string[]){
 return databaseTransaction(async c=>{
  const {rows:drafts}=await c.query<{id:string;instrument:string}>(`select n.drafts->0->>'id' id,n.instrument
   from journal_notion_imports n where (n.drafts->0->>'id')::uuid=any($1::uuid[])
   and not exists(select 1 from journal_notion_item_results r where r.draft_id=(n.drafts->0->>'id')::uuid)`,[draftIds]);
  // Match individual saves' locks, in a stable order across multiple instruments.
  for(const instrument of [...new Set(drafts.map(d=>d.instrument))].sort())await lockJournalInstrument(c,instrument);
  const skipped=await recordNotionSkips(c,drafts,notionFingerprint('skip',null,null,null,{},[]));
  // A parallel instrument choice must finish before checking which sources are still unmatched.
  await c.query('select page_id from journal_notion_sources where page_id=any($1::uuid[]) order by page_id for update',[sourceIds]);
  const sources=await c.query(`update journal_notion_sources s set skipped_at=clock_timestamp()
   where s.page_id=any($1::uuid[]) and s.skipped_at is null
   and not exists(select 1 from journal_notion_imports n where n.page_id=s.page_id)`,[sourceIds]);
  return skipped+(sources.rowCount??0);
 });
}

export async function applyNotionDraft(draft:{id:string;instrument:string},input:Record<string,unknown>,uploads:Upload[]){
 const action=input.action, target=input.target??null, payload=object(input.input??{});
 if(!['create','update','replace','skip'].includes(String(action))||input.instrumentId!==draft.instrument||
    (action==='create'||action==='skip'?target!==null:typeof target!=='string'))throw new PositionError(400,'Invalid Notion draft.');
 if(action==='skip'&&uploads.length)throw new PositionError(400,'Skipping a draft does not upload files.');
 const fingerprint=notionFingerprint(action,target,input.targetVersion??null,input.publicUpdate??null,payload,uploads);
 return databaseTransaction(async c=>{
  await lockJournalInstrument(c,draft.instrument);
  const {rows:[receipt]}=await c.query('select * from journal_notion_item_results where draft_id=$1',[draft.id]);
  const create=(at:string)=>({action:'create',requestKey:draft.id,instrumentId:draft.instrument,month:journalMonth(at),input:{...payload,id:draft.id,isPublic:false}});
  const time=()=>{try{return instant(String(payload.at));}catch{throw new PositionError(400,'Enter a valid idea or update time.');}};
  if(receipt){
   if(receipt.fingerprint===fingerprint)return receipt.result;
   if(receipt.fingerprint===null&&action==='create'&&(await c.query('select 1 from position_dashboards where id=$1 and create_key=$2',[receipt.idea_id,draft.id])).rowCount)
    return journalCommand(create(time()),uploads,{client:c});
   throw new PositionError(409,'This draft was already applied with a different action or content.');
  }
  if(action==='skip'){
   await recordNotionSkips(c,[draft],fingerprint);
   return {skipped:true};
  }
  const at=time();
  const active=await activeJournalIdeas(draft.instrument,(...args)=>c.query(...args));
  if(active.length>1)throw new PositionError(409,'Active Journal ideas: '+active.map(i=>i.title+' ('+i.id+')').join(', '));
  const current=active[0];
  if(action==='create'?!!current:!current||current.id!==target||current.version!==input.targetVersion)
   throw new PositionError(409,'The active idea changed. Your draft was not applied. Check the current idea before saving again.');
  const run=(command:Record<string,unknown>,files:Upload[])=>journalCommand(command,files,{client:c});
  let result;
  if(action==='update'){
   if(input.publicUpdate!==current.isPublic)throw new PositionError(409,'Check the target visibility before saving this update.');
   if(at<current.at||at<current.createdAt)throw new PositionError(400,'Update time cannot predate the original idea or its creation.');
   result=await run({action:'followup',ideaId:current.id,version:current.version,requestKey:draft.id,
    input:{id:draft.id,entryId:null,change:{kind:'note'},note:payload.thought,at,sourceLanguage:payload.sourceLanguage,images:payload.images}},uploads);
  }else{
   let completed=false;
   if(action==='replace'){
    if(current.group==='open')throw new PositionError(409,'An open position cannot be replaced. Add an update instead.');
    completed=(await run({action:'observation-complete',ideaId:current.id,version:current.version,requestKey:draft.id,input:{completionId:randomUUID()}},[])).publicationRequested===true;
   }
   result=await run(create(at),uploads);
   // Completing a public idea changes the public site even though the replacement starts private.
   result={...result,publicationRequested:result.publicationRequested||completed};
  }
  await c.query('insert into journal_notion_item_results(draft_id,idea_id,instrument,month,followup_id,fingerprint,result) values($1,$2,$3,$4,$5,$6,$7)',
   [draft.id,result.idea.id,draft.instrument,result.idea.originMonth,action==='update'?draft.id:null,fingerprint,result]);
  return result;
 });
}
