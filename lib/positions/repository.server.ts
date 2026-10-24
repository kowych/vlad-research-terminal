import "server-only";
import {publicPositionContent} from './public';
import {readPairResearch} from '@/lib/research/pair-research-store.server';
import {createHash,randomUUID} from 'node:crypto';
import type {PoolClient} from 'pg';
import {query,databaseTransaction} from '@/lib/database';
import {readSessionPlan} from './session.server';
import {localDay} from '@/lib/calendar/view';
import {resolveInstrument} from '@/lib/market/catalog';
import {currentInstrumentContext,readContextVersion,instrumentContext} from '@/lib/market/context.server';
import type {SavedInstrumentContext} from '@/lib/market/context-contract';
import {instrumentLabelInput,contentInput,statusInput,uuid,PositionError,type DashboardContent,type PositionStatus} from './contracts';
export type Dashboard={id:string;slug:string;instrument_slug:string|null;instrument_label:string;content:DashboardContent;status:PositionStatus;version:number;created_at:string;updated_at:string};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const currentContext=currentInstrumentContext;
export async function listDashboards(status?:string,owner=false) {
 if(status&&status!=='all')statusInput(status);
 const rows=(await query<Dashboard>(`select id::text,slug,instrument_slug,instrument_label,content,status,version,created_at::text,updated_at::text from position_dashboards where content->>'kind' is distinct from 'journal-idea-v1' and owner_key='local-owner' and ($1::text is null or status=$1) order by updated_at desc,id`,[status&&status!=='all'?status:null])).rows;
 return owner?rows:rows.map(d=>({...d,content:publicPositionContent(d.content)}));
}
export async function readDashboard(slug:string,owner=false) {
 if(!/^[a-zA-Z0-9-]{1,100}$/.test(slug))return null;
 const dashboard=(await query<Dashboard>(`select id::text,slug,instrument_slug,instrument_label,content,status,version,created_at::text,updated_at::text from position_dashboards where content->>'kind' is distinct from 'journal-idea-v1' and slug=$1 and owner_key='local-owner'`,[slug])).rows[0];if(!dashboard)return null;
 const [snapshots,followUps,revisions,attachments]=await Promise.all([
 query<{id:string;payload:SavedInstrumentContext;captured_at:string}>('select id::text,payload,captured_at::text from position_context_snapshots where dashboard_id=$1 order by captured_at desc,id desc',[dashboard.id]),
 query<{id:string;title:string;note:string;created_at:string}>('select id::text,title,note,created_at::text from position_follow_ups where dashboard_id=$1 order by created_at,id',[dashboard.id]),
 query<{version:number;content:DashboardContent;status:string;action:string;created_at:string}>('select version,content,status,action,created_at::text from position_revisions where dashboard_id=$1 order by version desc',[dashboard.id]),
 query<{id:string;filename:string;mime_type:string}>('select id::text,filename,mime_type from position_attachments where dashboard_id=$1 order by created_at,id',[dashboard.id]),
 ]);
 return {dashboard:owner?dashboard:{...dashboard,content:publicPositionContent(dashboard.content)},snapshots:snapshots.rows,followUps:followUps.rows,revisions:owner?revisions.rows:revisions.rows.map(v=>({...v,content:publicPositionContent(v.content)})),attachments:attachments.rows};
}
async function revision(client:PoolClient,d:Dashboard,action:string){await client.query('insert into position_revisions(dashboard_id,version,content,status,action) values($1,$2,$3,$4,$5)',[d.id,d.version,d.content,d.status,action]);}
async function capture(client:PoolClient,d:Dashboard,contextId?:string){if(!d.instrument_slug)throw new PositionError(400,'Market context is not available for this instrument');let payload;if(contextId){const retained=await readContextVersion(contextId);if(!retained)throw new PositionError(400,'Context version not found');payload=instrumentContext(d.instrument_slug,retained.payload.snapshot,retained.payload.analysis,retained.manifest,retained,retained.asOf,retained.payload.calendarReasons?.[d.instrument_slug],retained.payload.dailyRisk?.[d.instrument_slug],retained.payload.h1Watch?.[d.instrument_slug],retained.payload.priceLocation?.rows.find(r=>r.instrumentId===d.instrument_slug),retained.payload.currencyBias?.[d.instrument_slug],retained.payload.dailyBias?.[d.instrument_slug]);}else payload=await currentContext(d.instrument_slug,client);const capturedAt=new Date().toISOString();const research=payload.pairResearch??(await readPairResearch(payload.contextVersion!.id,client,capturedAt))[d.instrument_slug];if(research?.current)payload={...payload,capturedAt,pairResearch:research};await client.query('insert into position_context_snapshots(dashboard_id,payload) values($1,$2)',[d.id,payload]);}
export async function createDashboard(input:Record<string,unknown>) {
 if(!uuid(input.requestKey))throw new PositionError(400,'Invalid request key');
 const entered=instrumentLabelInput(input.instrument??input.instrumentId);const instrument=resolveInstrument(entered)??(/^[A-Z]{6}$/.test(entered)?resolveInstrument(entered.slice(0,3)+'/'+entered.slice(3)):null);const label=instrument?.label??entered;
 if(input.contextId!==undefined&&!uuid(input.contextId))throw new PositionError(400,'Invalid context version');const contextId=input.contextId as string|undefined;
 if(input.contextId!==undefined&&!instrument)throw new PositionError(400,'Selected context does not match this instrument');
 if(!input.content||typeof input.content!=='object'||Array.isArray(input.content))throw new PositionError(400,'Invalid position');
 const raw=input.content as Record<string,unknown>;const content=contentInput({...raw,title:typeof raw.title==='string'?raw.title.trim()||label:raw.title??label}),status=statusInput(input.status??'waiting');const fingerprint=hash({instrumentId:instrument?.id??null,label,content,status,contextId});
 return databaseTransaction(async client=>{
  await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[input.requestKey]);
  const previous=(await client.query('select * from position_dashboards where create_key=$1',[input.requestKey])).rows[0];
  if(previous){if((previous.content as unknown as {kind?:string}).kind==='journal-idea-v1')throw new PositionError(409,'Request key already used.');if(previous.create_hash!==fingerprint)throw new PositionError(409,'Request key was already used for different content');return {slug:previous.slug,version:previous.version};}
  if(status==='active'){const plan=await readSessionPlan(localDay(new Date()),client);if(plan.version)content.sessionPlan=plan;}
  const id=randomUUID();const d=(await client.query<Dashboard>('insert into position_dashboards(id,slug,instrument_slug,instrument_label,content,status,create_key,create_hash) values($1,$2,$3,$4,$5,$6,$7,$8) returning *',[id,`idea-${id}`,instrument?.id??null,label,content,status,input.requestKey,fingerprint])).rows[0];
  await revision(client,d,'create');if(d.instrument_slug)await capture(client,d,contextId);return {slug:d.slug,version:d.version};
 });
}
export async function updateDashboard(slug:string,input:Record<string,unknown>) {
 if(!uuid(input.requestKey)||!Number.isInteger(input.version))throw new PositionError(400,'Invalid version or request key');
 const fingerprint=hash(input);
 return databaseTransaction(async client=>{
  const d=(await client.query<Dashboard>("select * from position_dashboards where content->>'kind' is distinct from 'journal-idea-v1' and slug=$1 and owner_key='local-owner' for update",[slug])).rows[0];if(!d)throw new PositionError(404,'Dashboard not found');
  const previous=(await client.query('select input_hash from position_commands where dashboard_id=$1 and request_key=$2',[d.id,input.requestKey])).rows[0];if(previous){if(previous.input_hash!==fingerprint)throw new PositionError(409,'Request key was already used');return {slug:d.slug,version:d.version};}
  if(d.version!==input.version)throw new PositionError(409,'Dashboard changed. Reload before saving; your draft has been retained.');
  const action=input.action;
  if(action==='edit'){const next=statusInput(input.status),plan=d.content.sessionPlan;d.content={...contentInput(input.content),...(d.content.legacyCanvas?{legacyCanvas:d.content.legacyCanvas}:{}),...(plan?{sessionPlan:plan}:{})};if(!plan&&next==='active'&&d.status!=='active'){const p=await readSessionPlan(localDay(new Date()),client);if(p.version)d.content.sessionPlan=p;}d.status=next;}
  else if(action==='capture')await capture(client,d);
  else if(action==='follow-up') {
   if(typeof input.title!=='string'||!input.title.trim()||input.title.length>160||typeof input.note!=='string'||!input.note.trim()||input.note.length>10000)throw new PositionError(400,'Follow-up title and note are required');
   await client.query('insert into position_follow_ups(dashboard_id,title,note) values($1,$2,$3)',[d.id,input.title.trim(),input.note.trim()]);
  }else throw new PositionError(400,'Unknown action');
  d.version++;
  await client.query('update position_dashboards set content=$2,status=$3,version=$4,updated_at=clock_timestamp() where id=$1',[d.id,d.content,d.status,d.version]);await revision(client,d,String(action));
  await client.query('insert into position_commands(dashboard_id,request_key,input_hash,applied_version) values($1,$2,$3,$4)',[d.id,input.requestKey,fingerprint,d.version]);return {slug:d.slug,version:d.version};
 });
}
export async function attachFile(slug:string,filename:string,bytes:Buffer,version:number) {
 filename=filename.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,160);if(!filename||!bytes.length||bytes.length>8388608)throw new PositionError(400,'File must be between 1 byte and 8 MB');
 const lower=filename.toLowerCase();let mime='';
 if(lower.endsWith('.png')&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mime='image/png';
 else if(/\.jpe?g$/.test(lower)&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)mime='image/jpeg';
 else if(lower.endsWith('.svg')&&/<svg[\s>]/i.test(bytes.toString('utf8')))mime='image/svg+xml';
 else if(lower.endsWith('.drawio')||lower.endsWith('.xml'))mime='application/octet-stream';
 else throw new PositionError(400,'Use PNG, JPEG, SVG, drawio or XML');
 const digest=createHash('sha256').update(bytes).digest('hex');
 return databaseTransaction(async client=>{
  const d=(await client.query<Dashboard>("select * from position_dashboards where content->>'kind' is distinct from 'journal-idea-v1' and slug=$1 and owner_key='local-owner' for update",[slug])).rows[0];if(!d)throw new PositionError(404,'Dashboard not found');
  const exists=(await client.query('select id from position_attachments where dashboard_id=$1 and sha256=$2 and filename=$3',[d.id,digest,filename])).rows[0];if(exists)return {slug:d.slug,version:d.version};
  if(version!==d.version)throw new PositionError(409,'Dashboard changed. Reload before attaching.');
  await client.query('insert into position_attachments(dashboard_id,filename,mime_type,sha256,bytes) values($1,$2,$3,$4,$5)',[d.id,filename,mime,digest,bytes]);d.version++;
  await client.query('update position_dashboards set version=$2,updated_at=clock_timestamp() where id=$1',[d.id,d.version]);await revision(client,d,'attachment');return {slug:d.slug,version:d.version};
 });
}
