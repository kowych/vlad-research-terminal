import 'server-only';
import {query,databaseTransaction} from '../database';
import {PositionError} from '../positions/contracts';
import {id} from './contracts';
export async function deletionPreview(ideaId:string){
 id(ideaId);const {rows:[row]}=await query(`select d.id::text,d.version,d.instrument_label instrument,d.content->'idea'->>'title' title,
 to_regprocedure('journal_purge_idea(uuid,integer,text)') is not null ready,
 (select count(*)::int from journal_memberships where dashboard_id=d.id) months,
 jsonb_array_length(coalesce(d.content->'idea'->'entries','[]')) entries,
 jsonb_array_length(coalesce(d.content->'idea'->'followUps','[]')) updates,
 (select count(*)::int from position_revisions where dashboard_id=d.id) revisions,
 (select count(*)::int from position_attachments where dashboard_id=d.id) images
 from position_dashboards d where d.id=$1 and d.owner_key='local-owner' and d.content->>'kind'='journal-idea-v1'`,[ideaId]);
 if(!row)throw new PositionError(404,'Journal idea not found.');return row;
}
export async function purgeObservation(ideaId:string,version:unknown,confirmation:unknown){
 id(ideaId);if(!Number.isInteger(version)||Number(version)<1||typeof confirmation!=='string')throw new PositionError(400,'Invalid deletion confirmation.');
 try{return await databaseTransaction(async c=>{
  if(!(await c.query("select to_regprocedure('journal_purge_idea(uuid,integer,text)') is not null ready")).rows[0].ready)throw new PositionError(503,'Full deletion awaits database activation. Nothing was deleted.');
  const result=(await c.query('select journal_purge_idea($1,$2,$3) result',[ideaId,version,confirmation])).rows[0].result as {deletedId:string;alreadyDeleted:boolean;publicationRequested:boolean;revision?:number};
  // Notion receipts point at the idea; without it they would block re-applying the draft and link to a missing page.
  if(!result.alreadyDeleted)await c.query('delete from journal_notion_item_results where idea_id=$1',[ideaId]);
  return result;
 });}catch(error){const e=error as {code?:string;message?:string};if(e.code&&['55P03','P0409','P0404','P0400'].includes(e.code))throw new PositionError(e.code==='P0404'?404:e.code==='P0400'?400:409,e.message??'Deletion refused. Nothing was deleted.');throw error;}
}
