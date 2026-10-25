import 'server-only';
import {createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {query,databaseTransaction} from '@/lib/database';
import {journalInstrument} from './instruments';
import {PositionError} from '@/lib/positions/contracts';
import {JOURNAL_KIND,checked,visibility,object,id,text,monthInput,ideaInput,entryInput,followupInput,imageInputs,pattern,language,type JournalView,type JournalOverview} from './contracts';
import {createIdea,editIdea,addEntry,addFollowUp,editPattern,editFollowUp,continueIn,editTranslation,editJournalSummary,type JournalSummary,type Idea,type DemoImage,type DailyEvidence,journalMonth} from './model';
import {publicIdea,publicJournalSummary} from './public';
type Row={id:string;slug:string;instrument_slug:string;version:number;content:{kind:string;idea:Idea}};
export type Upload={id:string;bytes:Buffer};
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function instrumentInput(v:unknown){const i=typeof v==='string'?journalInstrument(v):null;if(!i)throw new PositionError(400,'Choose a supported instrument.');return i;}
async function month(c:PoolClient,instrument:string,value:string){return (await c.query("insert into journal_months(instrument_slug,month) values($1,$2::date) on conflict(owner_key,instrument_slug,month) do update set instrument_slug=excluded.instrument_slug returning id",[instrument,value+'-01'])).rows[0].id as string;}
export async function createMonth(input:Record<string,unknown>){const instrument=instrumentInput(input.instrumentId),value=monthInput(input.month);id(input.requestKey);return databaseTransaction(async c=>({id:await month(c,instrument.id,value),instrumentId:instrument.id,month:value}));}
export async function readJournalOverview(monthValue:string,owner:boolean):Promise<JournalOverview>{
 const value=monthInput(monthValue);
 // to_jsonb keeps the existing overview readable before working068 is approved.
 // Missing storage disables owner edits; it never pretends a save succeeded.
 const {rows}=await query<{instrumentId:string;summary:JournalSummary|null;editable:boolean}>(`select distinct m.instrument_slug "instrumentId",to_jsonb(m)->'summary' summary,to_jsonb(m) ? 'summary' editable from journal_months m join journal_memberships j on j.month_id=m.id join position_dashboards d on d.id=j.dashboard_id where m.owner_key='local-owner' and d.owner_key=m.owner_key and d.instrument_slug=m.instrument_slug and m.month=$1::date and d.content->>'kind'=$2 and d.content->'idea'->'months' ? $3 and ($4 or (m.is_public and d.content->'idea'->>'isPublic'='true')) order by m.instrument_slug`,[value+'-01',JOURNAL_KIND,value,owner]);
 return {month:value,instruments:rows.map(row=>{const summary=publicJournalSummary(row.summary);return {instrumentId:row.instrumentId,summary:owner||summary?.text.trim()?summary:null,...(owner?{summaryVersion:hash(summary),summaryEditable:row.editable}:{})};})};
}
export async function saveJournalSummary(input:Record<string,unknown>){
 const instrument=instrumentInput(input.instrumentId),value=monthInput(input.month),p=object(input.input);
 if(p.kind!=='original'&&p.kind!=='translation')throw new PositionError(400,'Choose original or translation.');
 if(typeof p.text!=='string')throw new PositionError(400,'Use up to 1,000 characters for the monthly summary.');
 return databaseTransaction(async c=>{
  const row=(await c.query<{id:string;summary:JournalSummary|null;editable:boolean}>(`select id::text,to_jsonb(m)->'summary' summary,to_jsonb(m) ? 'summary' editable from journal_months m where owner_key='local-owner' and instrument_slug=$1 and month=$2::date for update`,[instrument.id,value+'-01'])).rows[0];
  if(!row)throw new PositionError(404,'Journal month not found.');
  if(!row.editable)throw new PositionError(503,'Summary storage is not enabled.');
  const current=publicJournalSummary(row.summary);
  if(input.version!==hash(current))throw new PositionError(409,'The monthly summary changed elsewhere. Your draft is retained.');
  const summary=checked(()=>editJournalSummary(current,{kind:p.kind as 'original'|'translation',text:p.text as string,sourceLanguage:p.kind==='original'?language(p.sourceLanguage):undefined,sourceRevision:p.sourceRevision as number|undefined}));
  await c.query('update journal_months set summary=$2 where id=$1',[row.id,summary]);
  return {instrumentId:instrument.id,summary:publicJournalSummary(summary),summaryVersion:hash(publicJournalSummary(summary)),summaryEditable:true};
 });
}
export async function readJournal(instrumentValue:string,monthValue:string,owner:boolean):Promise<JournalView>{
 const instrument=instrumentInput(instrumentValue),value=monthInput(monthValue);
 const m=(await query<{id:string;is_public:boolean}>('select id::text,is_public from journal_months where owner_key=\'local-owner\' and instrument_slug=$1 and month=$2::date and ($3 or is_public)',[instrument.id,value+'-01',owner])).rows[0];
 const rows=(await query<Row>(`select d.id::text,d.content,d.version from position_dashboards d where d.instrument_slug=$1 and d.owner_key='local-owner' and d.content->>'kind'=$2 and ($3 or (d.content->'idea'->>'isPublic'='true' and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.is_public))) and ($3 or not exists(select 1 from journal_months hidden where hidden.owner_key=d.owner_key and hidden.instrument_slug=d.instrument_slug and hidden.month=$4::date and not hidden.is_public)) and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.month=$4::date and ($3 or m.is_public)) order by d.content->'idea'->>'at',d.id`,[instrument.id,JOURNAL_KIND,owner,value+'-01'])).rows;
 const visible=rows.filter(r=>r.content.idea.months.includes(value));
 return {journal:m?{id:m.id,instrumentId:instrument.id,month:value,isPublic:m.is_public}:null,ideas:visible.map(r=>owner?r.content.idea:publicIdea(r.content.idea)),versions:owner?Object.fromEntries(visible.map(r=>[r.id,r.version])):{},instruments:visible.length?[instrument.id]:[],continuingIds:[]};
}
async function dailyAt(c:PoolClient,instrument:string,at:string):Promise<DailyEvidence>{
 const capturedAt=new Date().toISOString();
 const row=(await c.query<{id:string;as_of:string;published_at:string;bias:{direction?:string;reason?:string;state?:string}|null;card:{closeBias?:{sig?:string;label?:string};verdict?:string}|null}>(`select id::text,as_of::text,published_at::text,payload->'dailyBias'->$2 as bias,(select value from jsonb_array_elements(coalesce(payload->'analysis'->'cards','[]'::jsonb)) where value->>'instrumentId'=$2 limit 1) as card from instrument_context_versions where as_of<=$1::timestamptz and published_at<=$1::timestamptz and (payload->'dailyBias' ? $2 or payload->'analysis'->'cards' @> jsonb_build_array(jsonb_build_object('instrumentId',$2::text))) order by published_at desc,id desc limit 1`,[at,instrument])).rows[0];
 if(!row)return {state:'unavailable',signal:null,explanation:null,asOf:null,sourceId:null,publishedAt:null,capturedAt,reason:'No retained Daily snapshot was known at this entry time. Current context was not substituted.'};
 return {state:'available',signal:typeof row.bias?.direction==='string'?row.bias.direction:row.card?.closeBias?.label??row.card?.closeBias?.sig??null,explanation:typeof row.bias?.reason==='string'?row.bias.reason:row.card?.verdict??null,asOf:new Date(row.as_of).toISOString(),publishedAt:new Date(row.published_at).toISOString(),sourceId:row.id,capturedAt,reason:null};
}
function mime(bytes:Buffer){if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';if(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP')return 'image/webp';throw new PositionError(400,'Use a PNG, JPEG or WebP screenshot.');}
async function linkImages(c:PoolClient,dashboard:string,targetKind:string,targetId:string,images:DemoImage[],uploads:Upload[]){
 const result:DemoImage[]=[];
 for(const image of images){
  const upload=uploads.find(u=>u.id===image.id);let attachmentId=image.id;
  if(upload){if(!upload.bytes.length||upload.bytes.length>8388608)throw new PositionError(400,'Each screenshot must be 1 byte–8 MB.');const type=mime(upload.bytes),digest=createHash('sha256').update(upload.bytes).digest('hex');
   const row=(await c.query<{id:string}>(`insert into position_attachments(id,dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,$3,$4,$5,$6) on conflict(dashboard_id,sha256,filename) do update set filename=excluded.filename returning id::text`,[image.id,dashboard,image.id+'.'+(type==='image/png'?'png':type==='image/jpeg'?'jpg':'webp'),type,digest,upload.bytes])).rows[0];attachmentId=row.id;
  }else if(!(await c.query('select 1 from journal_image_links where attachment_id=$1 and dashboard_id=$2 and target_kind=$3 and target_id=$4',[image.id,dashboard,targetKind,targetId])).rowCount)throw new PositionError(400,'Image is not owned by this record. Attach it explicitly.');
  await c.query('insert into journal_image_links(dashboard_id,attachment_id,target_kind,target_id) values($1,$2,$3,$4) on conflict do nothing',[dashboard,attachmentId,targetKind,targetId]);
  result.push({id:attachmentId,name:image.name,url:`/api/journal/files/${attachmentId}`});
 }
 return result;
}
async function saveRevision(c:PoolClient,d:Row,action:string){await c.query('insert into position_revisions(dashboard_id,version,content,status,action) values($1,$2,$3,$4,$5)',[d.id,d.version,d.content,'waiting','journal:'+action]);}
export async function journalCommand(input:Record<string,unknown>,uploads:Upload[]=[]){
 const requestKey=id(input.requestKey),action=text(input.action,'Action',40),payload=object(input.input??{});
 if(uploads.length>12||new Set(uploads.map(u=>u.id)).size!==uploads.length)throw new PositionError(400,'Up to 12 distinct screenshots per save.');
 const imageIds=new Set(Array.isArray(payload.images)?payload.images.map(v=>object(v).id):[]);if(uploads.some(u=>!imageIds.has(u.id)))throw new PositionError(400,'An uploaded screenshot has no record target. Nothing was saved.');
 const fingerprint=hash({input,uploads:uploads.map(u=>({id:u.id,sha:createHash('sha256').update(u.bytes).digest('hex')})).sort((a,b)=>a.id.localeCompare(b.id))});
 return databaseTransaction(async c=>{
  let d:Row;let next:Idea;
  if(action==='create'){
   const instrument=instrumentInput(input.instrumentId),m=monthInput(input.month),ideaId=id(payload.id);
   await c.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[requestKey]);
   const existing=(await c.query<Row&{create_hash:string}>('select * from position_dashboards where create_key=$1',[requestKey])).rows[0];
   if(existing){if(existing.create_hash!==fingerprint||existing.content.kind!==JOURNAL_KIND)throw new PositionError(409,'Request key already used.');return {idea:existing.content.idea,version:existing.version};}
   next=checked(()=>createIdea({...ideaInput(payload),originMonth:m},ideaId));next.isPublic=visibility(payload.isPublic,true);
   d={id:ideaId,slug:'journal-'+ideaId,instrument_slug:instrument.id,version:1,content:{kind:JOURNAL_KIND,idea:{...next,images:[]}}};
   await c.query('insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,create_key,create_hash) values($1,$2,$3,$4,$5,\'waiting\',$6,$7)',[d.id,d.slug,instrument.id,instrument.label,d.content,requestKey,fingerprint]);
   next.images=await linkImages(c,d.id,'idea',d.id,next.images,uploads);
   const monthId=await month(c,instrument.id,m);await c.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2)',[monthId,d.id]);
  }else{
   const ideaId=id(input.ideaId);
   const row=(await c.query<Row>("select * from position_dashboards where id=$1 and owner_key='local-owner' and content->>'kind'=$2 for update",[ideaId,JOURNAL_KIND])).rows[0];if(!row)throw new PositionError(404,'Journal idea not found.');d=row;
   const prior=(await c.query<{input_hash:string}>('select input_hash from position_commands where dashboard_id=$1 and request_key=$2',[d.id,requestKey])).rows[0];
   if(prior){if(prior.input_hash!==fingerprint)throw new PositionError(409,'Request key already used.');return {idea:d.content.idea,version:d.version};}
   if(!Number.isInteger(input.version)||d.version!==input.version)throw new PositionError(409,'The idea changed elsewhere. Your draft is retained. Load the latest saved revision and reconcile before saving.');
   const old=d.content.idea;next=old;
   if(action==='edit'){
    next=checked(()=>editIdea(old,ideaInput(payload)));next.isPublic=visibility(payload.isPublic,old.isPublic===true);
    next.images=await linkImages(c,d.id,'idea',d.id,next.images,uploads);
   }else if(action==='entry'){
    const entryId=id(payload.id);if([...old.entries,...old.followUps].some(x=>x.id===entryId))throw new PositionError(400,'Entry ID already exists.');
    next=checked(()=>addEntry(old,entryInput(payload),'unavailable',entryId));const entry=next.entries.at(-1)!;
    entry.daily=await dailyAt(c,d.instrument_slug,entry.at);entry.images=await linkImages(c,d.id,'entry',entry.id,entry.images,uploads);
    await c.query('insert into journal_entry_contexts(dashboard_id,entry_id,context_id,payload) values($1,$2,$3,$4)',[d.id,entry.id,entry.daily.sourceId,entry.daily]);
   }else if(action==='followup'){
    const eventId=id(payload.id);if([...old.entries,...old.followUps].some(x=>x.id===eventId))throw new PositionError(400,'Record ID already exists.');
    next=checked(()=>addFollowUp(old,followupInput(payload),eventId));const event=next.followUps.find(f=>f.id===eventId)!;event.images=await linkImages(c,d.id,'followup',event.id,event.images,uploads);
   }else if(action==='pattern')next=checked(()=>editPattern(old,id(payload.id),pattern(payload.pattern),language(payload.sourceLanguage)));
   else if(action==='followup-edit'){
    next=checked(()=>editFollowUp(old,id(payload.id),text(payload.note,'Follow-up'),language(payload.sourceLanguage),imageInputs(payload.images)));const event=next.followUps.find(f=>f.id===payload.id)!;event.images=await linkImages(c,d.id,'followup',event.id,event.images,uploads);
   }else if(action==='continue'){
    const m=monthInput(payload.month);next=checked(()=>continueIn(old,m));const monthId=await month(c,d.instrument_slug,m);await c.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2) on conflict do nothing',[monthId,d.id]);
   }else if(action==='translation'){
    const fields=object(payload.fields);const translated:Record<string,string>={};for(const [key,value] of Object.entries(fields))translated[key]=text(value,'Translation');
    next=checked(()=>editTranslation(old,id(payload.id),translated,Number(payload.sourceRevision)));
   }else throw new PositionError(400,'Unknown journal command.');
   d.version++;
  }
  if(action==='entry'||action==='followup'){const at=action==='entry'?next.entries.at(-1)!.at:next.followUps.find(f=>f.id===payload.id)!.at;const m=journalMonth(at);if(!next.months.includes(m))throw new PositionError(400,'Continue this analysis in that month before recording an entry or follow-up.');}
  d.content={kind:JOURNAL_KIND,idea:next};
  await c.query('update position_dashboards set content=$2,version=$3,updated_at=clock_timestamp() where id=$1',[d.id,d.content,d.version]);
  await saveRevision(c,d,action);
  if(action!=='create')await c.query('insert into position_commands(dashboard_id,request_key,input_hash,applied_version) values($1,$2,$3,$4)',[d.id,requestKey,fingerprint,d.version]);
  return {idea:next,version:d.version};
 });
}
export async function readJournalFile(fileId:string,owner:boolean){id(fileId);return (await query<{mime_type:string;bytes:Buffer}>(`select a.mime_type,a.bytes from position_attachments a join position_dashboards d on d.id=a.dashboard_id where a.id=$1 and d.owner_key='local-owner' and d.content->>'kind'=$2 and exists(select 1 from journal_image_links l where l.attachment_id=a.id and l.dashboard_id=d.id) and ($3 or (d.content->'idea'->>'isPublic'='true' and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.is_public)))`,[fileId,JOURNAL_KIND,owner])).rows[0]??null;}
