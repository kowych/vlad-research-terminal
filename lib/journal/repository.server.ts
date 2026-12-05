import {CONFIDENCE_RULES} from './confidence-rules.server';
import {journalActivity,journalBoardGroup,type ActivityRevision} from './presentation';
import {completeObservation,resumeObservation,saveReview} from './model';
import {reviewInput} from './contracts';
import 'server-only';
import {createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {query,databaseTransaction,withDatabaseConnection} from '@/lib/database';
import {journalInstrument} from './instruments';
import {PositionError} from '@/lib/positions/contracts';
import {JOURNAL_KIND,checked,visibility,object,id,text,monthInput,ideaInput,entryInput,followupInput,imageInputs,pattern,language,type JournalView,type JournalOverview} from './contracts';
import {dailyAiEvidence,legacyEvidence,type DailyAiCard} from './daily-context';
import {DAILY_AI_VERSION} from '../research/daily-ai';
import {createIdea,editIdea,correctCloseEvent,addEntry,correctEntry,removeEntry,restoreEntry,addFollowUp,editPattern,editFollowUp,continueIn,editTranslation,editJournalSummary,type JournalSummary,type Idea,type DemoImage,type DailyEvidence,journalMonth,DEMO_ACCOUNTS} from './model';
import {publicIdea,publicJournalSummary} from './public';
import {withPercent,type AccountSize} from './percent';
import {imagePublicationAllowed} from './media';
import {requestPublication} from '../public-site/coordination.mjs';
type Row={id:string;slug:string;instrument_slug:string;version:number;content:{kind:string;idea:Idea}};
export type Upload={id:string;bytes:Buffer};
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const summarySourceVersion=(s:JournalSummary|null)=>hash(s?{revision:s.revision??1,sourceLanguage:s.sourceLanguage??'ru',text:s.text}:null);
async function publiclyVisible(c:PoolClient,idea:Idea){return idea.isPublic===true&&(await c.query("select exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=$1 and m.owner_key='local-owner' and m.is_public and to_char(m.month,'YYYY-MM')=any($2::text[])) visible",[idea.id,idea.months])).rows[0].visible===true;}
function currentPublic(idea:Idea){return JSON.stringify({permissions:[idea,...idea.entries,...idea.followUps].map(r=>r.images.map(i=>({id:i.id,publication:i.publication}))),content:publicIdea({...idea,history:undefined,translationHistory:undefined,entries:idea.entries.map(e=>({...e,history:undefined,translationHistory:undefined})),followUps:idea.followUps.map(f=>({...f,history:undefined,translationHistory:undefined}))})});}
function instrumentInput(v:unknown){const i=typeof v==='string'?journalInstrument(v):null;if(!i)throw new PositionError(400,'Choose a supported instrument.');return i;}
async function month(c:PoolClient,instrument:string,value:string){return (await c.query("insert into journal_months(instrument_slug,month) values($1,$2::date) on conflict(owner_key,instrument_slug,month) do update set instrument_slug=excluded.instrument_slug returning id",[instrument,value+'-01'])).rows[0].id as string;}
export async function createMonth(input:Record<string,unknown>){const instrument=instrumentInput(input.instrumentId),value=monthInput(input.month);id(input.requestKey);return databaseTransaction(async c=>({id:await month(c,instrument.id,value),instrumentId:instrument.id,month:value}));}
export async function readJournalOverview(monthValue:string,owner:boolean,run:typeof query=query):Promise<JournalOverview>{
 const value=monthInput(monthValue);
 // to_jsonb keeps the existing overview readable before working068 is approved.
 // Missing storage disables owner edits; it never pretends a save succeeded.
 const {rows}=await run<{instrumentId:string;summary:JournalSummary|null;editable:boolean}>(`select distinct m.instrument_slug "instrumentId",to_jsonb(m)->'summary' summary,to_jsonb(m) ? 'summary' editable from journal_months m join journal_memberships j on j.month_id=m.id join position_dashboards d on d.id=j.dashboard_id where m.owner_key='local-owner' and d.owner_key=m.owner_key and d.instrument_slug=m.instrument_slug and m.month=$1::date and d.content->>'kind'=$2 and d.content->'idea'->'months' ? $3 and ($4 or (m.is_public and d.content->'idea'->>'isPublic'='true')) order by m.instrument_slug`,[value+'-01',JOURNAL_KIND,value,owner]);
 return {month:value,instruments:rows.map(row=>{const summary=publicJournalSummary(row.summary);return {instrumentId:row.instrumentId,summary:owner||summary?.text.trim()?summary:null,...(owner?{summaryVersion:hash(summary),summarySourceVersion:summarySourceVersion(summary),summaryEditable:row.editable}:{})};})};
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
  if(input.version!==hash(current)&&!(p.kind==='original'&&p.originalVersion===summarySourceVersion(current)))throw new PositionError(409,'The monthly summary changed elsewhere. Your draft is retained.');
  const summary=checked(()=>editJournalSummary(current,{kind:p.kind as 'original'|'translation',text:p.text as string,sourceLanguage:p.kind==='original'?language(p.sourceLanguage):undefined,sourceRevision:p.sourceRevision as number|undefined}));
  await c.query('update journal_months set summary=$2 where id=$1',[row.id,summary]);
  const visible=(await c.query("select exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id join position_dashboards d on d.id=j.dashboard_id where m.id=$1 and m.is_public and d.content->'idea'->>'isPublic'='true') visible",[row.id])).rows[0].visible;
  const publicationRequested=visible&&hash(current)!==hash(publicJournalSummary(summary));
  if(publicationRequested)await requestPublication(c,'journal-summary');
  return {instrumentId:instrument.id,summary:publicJournalSummary(summary),summaryVersion:hash(publicJournalSummary(summary)),summarySourceVersion:summarySourceVersion(summary),summaryEditable:true,publicationRequested};
 });
}
export async function readJournal(instrumentValue:string,monthValue:string,owner:boolean,run:typeof query=query):Promise<JournalView>{
 const instrument=instrumentInput(instrumentValue),value=monthInput(monthValue);
 const m=(await run<{id:string;is_public:boolean}>('select id::text,is_public from journal_months where owner_key=\'local-owner\' and instrument_slug=$1 and month=$2::date and ($3 or is_public)',[instrument.id,value+'-01',owner])).rows[0];
 const rows=(await run<Row>(`select d.id::text,d.content,d.version from position_dashboards d where d.instrument_slug=$1 and d.owner_key='local-owner' and d.content->>'kind'=$2 and ($3 or (d.content->'idea'->>'isPublic'='true' and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.is_public))) and ($3 or not exists(select 1 from journal_months hidden where hidden.owner_key=d.owner_key and hidden.instrument_slug=d.instrument_slug and hidden.month=$4::date and not hidden.is_public)) and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.month=$4::date and ($3 or m.is_public)) order by d.content->'idea'->>'at',d.id`,[instrument.id,JOURNAL_KIND,owner,value+'-01'])).rows;
 const visible=rows.filter(r=>r.content.idea.months.includes(value));
 const histories=visible.length?(await run<ActivityRevision&{dashboard_id:string}>(`select dashboard_id::text,version,action,(content->'idea'->>'isPublic'='true') "isPublic",content->'idea'->'observation' observation,content->'idea'->'review' review from position_revisions where dashboard_id=any($1::uuid[]) and action in ('journal:observation-complete','journal:observation-resume','journal:review-save','journal:auto-translation') order by dashboard_id,version`,[visible.map(r=>r.id)])).rows:[];
 const sizes=await readAccountSizes(run);
 for(const row of visible){const history=histories.filter(r=>r.dashboard_id===row.id);row.content.idea.activity=journalActivity(row.content.idea,history);if(owner)row.content.idea.recordHistory=history.filter(r=>r.action==='journal:observation-complete'||r.action==='journal:observation-resume').map(({version,action,observation})=>({version,action,observation}));}
 return {...(owner?{confidenceRules:CONFIDENCE_RULES}:{}),journal:m?{id:m.id,instrumentId:instrument.id,month:value,isPublic:m.is_public}:null,ideas:await Promise.all(visible.map(r=>owner?ownerImages(withPercent(r.content.idea,sizes),run):publicIdea(withPercent(r.content.idea,sizes)))),versions:owner?Object.fromEntries(visible.map(r=>[r.id,r.version])):{},instruments:visible.length?[instrument.id]:[],continuingIds:[]};
}
// Private account sizes (migration 079). Before 079 is applied the journal still reads; results show as unknown.
export async function readAccountSizes(run:typeof query=query):Promise<AccountSize[]>{
 if(!(await run<{ok:boolean}>("select to_regclass('journal_account_sizes') is not null ok")).rows[0].ok)return [];
 return (await run<AccountSize>(`select account_id "accountId",effective_from::text "from",size_usd::float8 usd from journal_account_sizes where owner_key='local-owner' order by account_id,effective_from`)).rows;
}
// Owner edits of account sizes. A change alters public % results, so it requests publication like a journal save.
export async function saveAccountSize(input:Record<string,unknown>){
 const accountId=String(input.accountId),from=String(input.from),remove=input.remove===true,usd=Number(input.usd);
 if(!DEMO_ACCOUNTS.some(a=>a.id===accountId))throw new PositionError(400,'Choose an account.');
 if(!/^\d{4}-\d\d-\d\d$/.test(from)||new Date(from+'T00:00:00Z').toISOString().slice(0,10)!==from)throw new PositionError(400,'Enter a valid date.');
 if(!remove&&!(Number.isFinite(usd)&&usd>0&&usd<1e12))throw new PositionError(400,'Enter a positive account size in USD.');
 return databaseTransaction(async c=>{
  if(remove)await c.query("delete from journal_account_sizes where owner_key='local-owner' and account_id=$1 and effective_from=$2::date",[accountId,from]);
  else await c.query("insert into journal_account_sizes(account_id,effective_from,size_usd) values($1,$2::date,$3) on conflict(owner_key,account_id,effective_from) do update set size_usd=excluded.size_usd,updated_at=clock_timestamp()",[accountId,from,usd]);
  await requestPublication(c,'journal-update');
  return {sizes:await readAccountSizes((...args)=>c.query(...args))};
 });
}
async function ownerImages(idea:Idea,run:typeof query):Promise<Idea>{
 const copy=structuredClone(idea),records=[copy,...copy.entries,...copy.followUps];
 const ids=records.flatMap(r=>r.images.map(i=>i.id));if(!ids.length)return copy;
 const {rows}=await run<{id:string;sha256:string;target_id:string}>('select a.id::text,a.sha256,l.target_id::text from position_attachments a join journal_image_links l on l.attachment_id=a.id and l.dashboard_id=a.dashboard_id where a.dashboard_id=$1 and a.id=any($2::uuid[])',[idea.id,ids]);
 for(const record of records)record.images=record.images.map(image=>{const file=rows.find(f=>f.id===image.id&&f.target_id===record.id),approved=!!file&&imagePublicationAllowed(image,file.sha256);return {...image,publication:{approved,sha256:file?.sha256??''},...(!approved?{publicationReason:!file?'unlinked' as const:image.publication?.approved&&image.publication.sha256!==file.sha256?'file-changed' as const:'not-approved' as const}:{})};});
 return copy;
}
// Daily AI (saved terminal runs known by the entry time) is the current source; the older
// context table still covers entries dated before Daily AI existed. Both apply the same age rule.
async function dailyAt(c:PoolClient,instrument:string,at:string,ideaDirection:string|null|undefined):Promise<DailyEvidence>{
 const {rows:[run]}=await c.query<{id:string;published_at:Date;as_of:string|null;card:DailyAiCard}>(`select r.id::text,r.created_at published_at,r.packet#>>'{state,snapshot,asOf,localFacts}' as_of,c card
   from fundamental_assessment_runs r cross join lateral jsonb_array_elements(r.packet#>'{state,result,instruments}') c
   where r.packet->>'kind'='terminal' and r.packet->>'version'=$3 and r.packet#>>'{state,status}' in ('completed','partial')
   and r.created_at<=$1::timestamptz and r.cutoff<=$1::timestamptz and c->>'instrumentId'=$2
   order by r.created_at desc,r.id desc limit 1`,[at,instrument,DAILY_AI_VERSION]);
 if(run)return dailyAiEvidence({id:run.id,publishedAt:run.published_at.toISOString(),asOf:run.as_of},run.card,at,ideaDirection,new Date().toISOString());
 return legacyEvidence(await legacyDailyAt(c,instrument,at),at);
}
// Read-only preview for the entry form: the same retained Daily that a save at this time records. Nothing is written or acquired.
export async function previewEntryDaily(instrument:unknown,at:unknown,direction:unknown){
 const i=instrumentInput(instrument);
 if(typeof at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(at)||!Number.isFinite(Date.parse(at)))throw new PositionError(400,'Choose a valid entry time.');
 return withDatabaseConnection(c=>dailyAt(c,i.id,new Date(at).toISOString(),direction==='LONG'||direction==='SHORT'?direction:null));
}
async function legacyDailyAt(c:PoolClient,instrument:string,at:string):Promise<DailyEvidence>{
 const capturedAt=new Date().toISOString();
 const row=(await c.query<{id:string;as_of:string;published_at:string;bias:{direction?:string;reason?:string;state?:string}|null;card:{closeBias?:{sig?:string;label?:string};verdict?:string}|null}>(`select id::text,as_of::text,published_at::text,payload->'dailyBias'->$2 as bias,(select value from jsonb_array_elements(coalesce(payload->'analysis'->'cards','[]'::jsonb)) where value->>'instrumentId'=$2 limit 1) as card from instrument_context_versions where as_of<=$1::timestamptz and published_at<=$1::timestamptz and (payload->'dailyBias' ? $2 or payload->'analysis'->'cards' @> jsonb_build_array(jsonb_build_object('instrumentId',$2::text))) order by published_at desc,id desc limit 1`,[at,instrument])).rows[0];
 if(!row)return {state:'unavailable',signal:null,explanation:null,asOf:null,sourceId:null,publishedAt:null,capturedAt,reason:'No retained Daily snapshot was known at this entry time. Current context was not substituted.'};
 return {state:'available',signal:typeof row.bias?.direction==='string'?row.bias.direction:row.card?.closeBias?.label??row.card?.closeBias?.sig??null,explanation:typeof row.bias?.reason==='string'?row.bias.reason:row.card?.verdict??null,asOf:new Date(row.as_of).toISOString(),publishedAt:new Date(row.published_at).toISOString(),sourceId:row.id,capturedAt,reason:null};
}
function mime(bytes:Buffer){if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';if(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP')return 'image/webp';throw new PositionError(400,'Use a PNG, JPEG or WebP screenshot.');}
async function linkImages(c:PoolClient,dashboard:string,targetKind:string,targetId:string,images:DemoImage[],uploads:Upload[]){
 const result:DemoImage[]=[];
 for(const image of images){
  const upload=uploads.find(u=>u.id===image.id);let attachmentId=image.id,digest='';
  if(upload){if(!upload.bytes.length||upload.bytes.length>8388608)throw new PositionError(400,'Each screenshot must be 1 byte–8 MB.');const type=mime(upload.bytes);digest=createHash('sha256').update(upload.bytes).digest('hex');
   const row=(await c.query<{id:string}>(`insert into position_attachments(id,dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,$3,$4,$5,$6) on conflict(dashboard_id,sha256,filename) do update set filename=excluded.filename returning id::text`,[image.id,dashboard,image.id+'.'+(type==='image/png'?'png':type==='image/jpeg'?'jpg':'webp'),type,digest,upload.bytes])).rows[0];attachmentId=row.id;
  }else if(!(await c.query('select 1 from journal_image_links where attachment_id=$1 and dashboard_id=$2 and target_kind=$3 and target_id=$4',[image.id,dashboard,targetKind,targetId])).rowCount)throw new PositionError(400,'Image is not owned by this record. Attach it explicitly.');
  if(!digest)digest=(await c.query<{sha256:string}>('select sha256 from position_attachments where id=$1 and dashboard_id=$2',[attachmentId,dashboard])).rows[0].sha256;
  await c.query('insert into journal_image_links(dashboard_id,attachment_id,target_kind,target_id) values($1,$2,$3,$4) on conflict do nothing',[dashboard,attachmentId,targetKind,targetId]);
  const stored=(await c.query<{content:Row['content']}>('select content from position_dashboards where id=$1',[dashboard])).rows[0]?.content.idea;
  const previous=stored&&[stored,...stored.entries,...stored.followUps].find(r=>r.id===targetId)?.images.find(i=>i.id===attachmentId);
  const approved=image.publication?.approved??(!upload&&!!previous&&imagePublicationAllowed(previous,digest));
  result.push({id:attachmentId,name:image.name,url:`/api/journal/files/${attachmentId}`,publication:{approved,sha256:digest}});
 }
 return result;
}
async function saveRevision(c:PoolClient,d:Row,action:string){await c.query('insert into position_revisions(dashboard_id,version,content,status,action) values($1,$2,$3,$4,$5)',[d.id,d.version,d.content,'waiting','journal:'+action]);}
type ActiveRow=Row&{created_at:Date};
export async function activeJournalIdeas(instrument:string,run:typeof query=query) {
 const {rows}=await run<ActiveRow>(`select id,slug,instrument_slug,content,version,created_at
   from position_dashboards where owner_key='local-owner' and instrument_slug=$1 and content->>'kind'=$2 order by created_at,id`,[instrument,JOURNAL_KIND]);
 return rows.flatMap(r=>{
  const idea=r.content.idea, group=journalBoardGroup(idea);
  return group==='closed'?[]:[{id:r.id,title:idea.title,direction:idea.direction,at:idea.at,isPublic:idea.isPublic===true,createdAt:r.created_at.toISOString(),group,version:r.version,month:idea.originMonth}];
 });
}
export const lockJournalInstrument=(c:PoolClient,instrument:string)=>c.query("select pg_advisory_xact_lock(hashtextextended('journal-active:'||$1,0))",[instrument]);
function activeConflict(ideas:{title:string;id:string}[]) {
 return new PositionError(409,'Active Journal ideas: '+ideas.map(i=>i.title+' ('+i.id+')').join(', '));
}
// `outer` runs the command inside the caller's transaction (Notion apply); publication follows the same rule as any save.
export async function journalCommand(input:Record<string,unknown>,uploads:Upload[]=[], outer?:{client:PoolClient;}){
 const requestKey=id(input.requestKey),action=text(input.action,'Action',40),payload=object(input.input??{});
 if(uploads.length>12||new Set(uploads.map(u=>u.id)).size!==uploads.length)throw new PositionError(400,'Up to 12 distinct screenshots per save.');
 const imageIds=new Set(Array.isArray(payload.images)?payload.images.map(v=>object(v).id):[]);if(uploads.some(u=>!imageIds.has(u.id)))throw new PositionError(400,'An uploaded screenshot has no record target. Nothing was saved.');
 const fingerprint=hash({input,uploads:uploads.map(u=>({id:u.id,sha:createHash('sha256').update(u.bytes).digest('hex')})).sort((a,b)=>a.id.localeCompare(b.id))});
 const apply=async(c:PoolClient)=>{
  let d:Row;let next:Idea;let previous:Idea|null=null;let previouslyPublic=false;
  if(action==='create'){
   const instrument=instrumentInput(input.instrumentId),m=monthInput(input.month),ideaId=id(payload.id);
   await lockJournalInstrument(c,instrument.id);
   await c.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[requestKey]);
   const existing=(await c.query<Row&{create_hash:string}>('select * from position_dashboards where create_key=$1',[requestKey])).rows[0];
   if(existing){if(existing.create_hash!==fingerprint||existing.content.kind!==JOURNAL_KIND)throw new PositionError(409,'Request key already used.');return {idea:existing.content.idea,version:existing.version};}
   const active=await activeJournalIdeas(instrument.id,(...args)=>c.query(...args));
   if(active.length)throw activeConflict(active);
   next=checked(()=>createIdea({...ideaInput(payload),originMonth:m},ideaId));next.isPublic=visibility(payload.isPublic,true);
   d={id:ideaId,slug:'journal-'+ideaId,instrument_slug:instrument.id,version:1,content:{kind:JOURNAL_KIND,idea:{...next,images:[]}}};
   await c.query('insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,create_key,create_hash) values($1,$2,$3,$4,$5,\'waiting\',$6,$7)',[d.id,d.slug,instrument.id,instrument.label,d.content,requestKey,fingerprint]);
   next.images=await linkImages(c,d.id,'idea',d.id,next.images,uploads);
   const monthId=await month(c,instrument.id,m);await c.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2)',[monthId,d.id]);
  }else{
   const ideaId=id(input.ideaId);
   const binding=(await c.query<{instrument_slug:string}>("select instrument_slug from position_dashboards where id=$1 and owner_key='local-owner' and content->>'kind'=$2",[ideaId,JOURNAL_KIND])).rows[0];
   if(!binding)throw new PositionError(404,'Journal idea not found.');
   await lockJournalInstrument(c,binding.instrument_slug);
   const row=(await c.query<Row>("select * from position_dashboards where id=$1 and owner_key='local-owner' and content->>'kind'=$2 for update",[ideaId,JOURNAL_KIND])).rows[0];if(!row)throw new PositionError(404,'Journal idea not found.');d=row;
   const prior=(await c.query<{input_hash:string}>('select input_hash from position_commands where dashboard_id=$1 and request_key=$2',[d.id,requestKey])).rows[0];
   if(prior){if(prior.input_hash!==fingerprint)throw new PositionError(409,'Request key already used.');return {idea:d.content.idea,version:d.version};}
   if(!Number.isInteger(input.version)||Number(input.version)<1)throw new PositionError(409,'The idea changed elsewhere. Your draft is retained. Load the latest saved revision and reconcile before saving.');
   if(d.version!==input.version){
    // Derived EN arriving after an editor opened is not a concurrent author edit.
    // Retain the normal conflict guard if any intervening command changed the source.
    const {rows:[derived]}=await c.query<{count:number}>("select count(*)::int count from position_revisions where dashboard_id=$1 and version>$2 and version<=$3 and action='journal:auto-translation'",[d.id,input.version,d.version]);
    if(derived.count!==d.version-Number(input.version))throw new PositionError(409,'The idea changed elsewhere. Your draft is retained. Load the latest saved revision and reconcile before saving.');
   }
   const old=d.content.idea;previous=old;previouslyPublic=await publiclyVisible(c,old);next=old;
   if(action==='observation-complete'){next=checked(()=>completeObservation(old,id(payload.completionId)));}
   else if(action==='observation-resume'){next=checked(()=>resumeObservation(old));}
   else if(action==='review-save'){next=checked(()=>saveReview(old,reviewInput(payload)));}
   else if(action==='edit'){
    next=checked(()=>editIdea(old,ideaInput(payload)));next.isPublic=visibility(payload.isPublic,old.isPublic===true);
    next.images=await linkImages(c,d.id,'idea',d.id,next.images,uploads);
   }else if(action==='entry'){
    const entryId=id(payload.id);if([...old.entries,...old.followUps,...(old.removedEntries??[]).map(r=>r.entry),...(old.removedEntries??[]).flatMap(r=>r.followUps)].some(x=>x.id===entryId))throw new PositionError(400,'Entry ID already exists.');
    next=checked(()=>addEntry(old,entryInput(payload),'unavailable',entryId));const entry=next.entries.at(-1)!;
    entry.daily=await dailyAt(c,d.instrument_slug,entry.at,old.direction);entry.images=await linkImages(c,d.id,'entry',entry.id,entry.images,uploads);
    await c.query('insert into journal_entry_contexts(dashboard_id,entry_id,context_id,payload) values($1,$2,$3,$4)',[d.id,entry.id,entry.daily.source==='legacy'?entry.daily.sourceId:null,entry.daily]);
   }else if(action==='followup'){
    const eventId=id(payload.id);if([...old.entries,...old.followUps,...(old.removedEntries??[]).map(r=>r.entry),...(old.removedEntries??[]).flatMap(r=>r.followUps)].some(x=>x.id===eventId))throw new PositionError(400,'Record ID already exists.');
    next=checked(()=>addFollowUp(old,followupInput(payload),eventId));const event=next.followUps.find(f=>f.id===eventId)!;event.images=await linkImages(c,d.id,'followup',event.id,event.images,uploads);
   }else if(action==='close-edit'){
    if(payload.resultR!==null&&typeof payload.resultR!=='number')throw new PositionError(400,'Use a signed R or leave it unknown.');
    next=checked(()=>correctCloseEvent(old,id(payload.id),{at:text(payload.at,'Time',40),resultR:payload.resultR as number|null}));
   }else if(action==='entry-edit'){
    const entryId=id(payload.id);next=checked(()=>correctEntry(old,entryId,entryInput(payload)));
    const entry=next.entries.find(e=>e.id===entryId)!;entry.images=await linkImages(c,d.id,'entry',entry.id,entry.images,uploads);
   }else if(action==='entry-delete'||action==='entry-restore'){
    if(uploads.length)throw new PositionError(400,'This command does not upload files.');
    next=checked(()=>action==='entry-delete'?removeEntry(old,id(payload.id)):restoreEntry(old,id(payload.id)));
   }else if(action==='pattern'){next=checked(()=>editPattern(old,id(payload.id),pattern(payload.pattern),language(payload.sourceLanguage)));if(payload.images!==undefined){next=structuredClone(next);next.entries.find(e=>e.id===payload.id)!.images=await linkImages(c,d.id,'entry',String(payload.id),imageInputs(payload.images),uploads);}}
   else if(action==='followup-edit'){
    next=checked(()=>editFollowUp(old,id(payload.id),text(payload.note,'Follow-up'),language(payload.sourceLanguage),imageInputs(payload.images)));const event=next.followUps.find(f=>f.id===payload.id)!;event.images=await linkImages(c,d.id,'followup',event.id,event.images,uploads);
   }else if(action==='image-publication'){
    if(uploads.length)throw new PositionError(400,'This command changes only existing image permissions.');
    const targetId=id(payload.id);next=structuredClone(old);const target=[next,...next.entries,...next.followUps].find(r=>r.id===targetId);if(!target)throw new PositionError(404,'Image record not found.');
    const images=imageInputs(payload.images);if(images.length!==target.images.length||images.some((image,n)=>image.id!==target.images[n].id||image.name!==target.images[n].name))throw new PositionError(400,'Image permissions must match the current record.');
    target.images=await linkImages(c,d.id,targetId===d.id?'idea':next.entries.some(e=>e.id===targetId)?'entry':'followup',targetId,images,[]);
   }else if(action==='continue'){
    const m=monthInput(payload.month);next=checked(()=>continueIn(old,m));const monthId=await month(c,d.instrument_slug,m);await c.query('insert into journal_memberships(month_id,dashboard_id) values($1,$2) on conflict do nothing',[monthId,d.id]);
   }else if(action==='translation'){
    const fields=object(payload.fields);const translated:Record<string,string>={};for(const [key,value] of Object.entries(fields))translated[key]=text(value,'Translation');
    next=checked(()=>editTranslation(old,payload.id==='review'?'review':id(payload.id),translated,Number(payload.sourceRevision)));
   }else throw new PositionError(400,'Unknown journal command.');
   if(journalBoardGroup(next)!=='closed'&&(action==='observation-resume'||journalBoardGroup(old)==='closed')){
    const other=(await activeJournalIdeas(d.instrument_slug,(...args)=>c.query(...args))).filter(i=>i.id!==d.id);
    if(other.length)throw activeConflict(other);
   }
   d.version++;
  }
  if(action==='entry'||action==='followup'){const at=action==='entry'?next.entries.at(-1)!.at:next.followUps.find(f=>f.id===payload.id)!.at;const m=journalMonth(at);if(!next.months.includes(m)&&!(action==='followup'&&object(payload.change).kind==='cancel')&&!(action==='followup'&&payload.entryId&&['close','stop','targets'].includes(object(payload.change).kind as string)))throw new PositionError(400,'Continue this analysis in that month before recording an entry or follow-up.');}
  d.content={kind:JOURNAL_KIND,idea:next};
  await c.query('update position_dashboards set content=$2,version=$3,updated_at=clock_timestamp() where id=$1',[d.id,d.content,d.version]);
  await saveRevision(c,d,action);
  if(action!=='create')await c.query('insert into position_commands(dashboard_id,request_key,input_hash,applied_version) values($1,$2,$3,$4)',[d.id,requestKey,fingerprint,d.version]);
  const nowPublic=await publiclyVisible(c,next),publicationRequested=(previouslyPublic||nowPublic)&&(!previous||previouslyPublic!==nowPublic||currentPublic(previous)!==currentPublic(next));
  if(publicationRequested)await requestPublication(c,nowPublic?'journal-update':'journal-unpublish');
  return {idea:next,version:d.version,publicationRequested};
 };
 return outer?apply(outer.client):databaseTransaction(apply);
}
export async function readJournalFile(fileId:string,owner:boolean,run:typeof query=query,target?:{ideaId:string;kind:string;id:string}){id(fileId);return (await run<{mime_type:string;bytes:Buffer}>(`select a.mime_type,a.bytes from position_attachments a join position_dashboards d on d.id=a.dashboard_id where a.id=$1 and d.owner_key='local-owner' and d.content->>'kind'=$2 and exists(select 1 from journal_image_links l where l.attachment_id=a.id and l.dashboard_id=d.id) and ($4::uuid is null or (d.id=$4 and exists(select 1 from journal_image_links l where l.attachment_id=a.id and l.dashboard_id=d.id and l.target_kind=$5 and l.target_id=$6))) and ($3 or (d.content->'idea'->>'isPublic'='true' and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.is_public) and exists(select 1 from (select d.content->'idea' r union all select value from jsonb_array_elements(d.content->'idea'->'entries') union all select value from jsonb_array_elements(d.content->'idea'->'followUps')) current_record where ($4::uuid is null or current_record.r->>'id'=$6::text) and current_record.r->'images' @> jsonb_build_array(jsonb_build_object('id',$1::text)))))`,[fileId,JOURNAL_KIND,owner,target?.ideaId??null,target?.kind??null,target?.id??null])).rows[0]??null;}
