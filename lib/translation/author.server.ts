import 'server-only';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {query,databaseTransaction} from '../database';
import {structuredCall,type Budget} from '../research/fundamental-ai';
import {editTranslation,editJournalSummary,type Idea,type JournalSummary} from '../journal/model';
import {JOURNAL_KIND} from '../journal/contracts';
import {researchPosts,dailyNotes,type ResearchPost,type DailyNote} from '../content';
import {fingerprint,taskKey,journalTargets,summaryTarget,publicationTarget,requestPrompt,sourceOf,targetOf,legacyTaskKey,sameTarget,schema,validateTranslation,protectLiterals,type Target,type Fields} from './text';
export const MONTHLY_LIMIT_MICROUSD=1_000_000;
// Price review is informational; the monthly ledger and reviewed model/rates still guard every call.
export const translationConfig={enabled:true,model:'gpt-6-luna',dailyUsd:1,runUsd:1,maxOutputTokens:12000,priceReviewedAt:'2026-12-01',priceValidUntil:null,inputUsdPerMillion:0.1,outputUsdPerMillion:0.5} as const;
type Event={bound:number;charged:number;settled:boolean;metadata:unknown};
type Ledger={events:Record<string,Event>};
type Task={target:Target;status:'queued'|'running'|'succeeded'|'failed'|'superseded';startedAt?:string;finishedAt?:string;reason?:string;translated?:Fields};
async function put(c:{query:typeof query},key:string,payload:unknown){await c.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'OpenAI','author-translation',$2) on conflict(key) do update set generated_at=clock_timestamp(),payload=excluded.payload`,[key,JSON.stringify(payload)]);}
export async function translationBudget(at?:Date):Promise<Budget>{
 // Reserve against the actual UTC month, with one transaction lock across processes.
 const reservations=new Map<string,string>();
 return {
  reserve:async(id,bound,metadata)=>{const key=await databaseTransaction(async c=>{
   await c.query("select pg_advisory_xact_lock(hashtextextended('author-translation-budget',0))");
   const month=at?.toISOString().slice(0,7)??(await c.query("select to_char(clock_timestamp() at time zone 'UTC','YYYY-MM') period_key")).rows[0].period_key;
   const key='author-translation:budget:'+month;
   const ledger:Ledger=(await c.query('select payload from fx_tracker_cache where key=$1 for update',[key])).rows[0]?.payload??{events:{}};
   if(!Number.isSafeInteger(bound)||bound<=0||Object.values(ledger.events).reduce((s,e)=>s+e.charged,0)+bound>MONTHLY_LIMIT_MICROUSD)throw Error('Translation monthly budget exhausted ($1 UTC month)');
   if(ledger.events[id])throw Error('Duplicate translation reservation');
   ledger.events[id]={bound,charged:bound,settled:false,metadata};await put(c,key,ledger);return key;
  });reservations.set(id,key);},
  settle:async(id,bound,actual,metadata)=>{const key=reservations.get(id);if(!key)throw Error('Missing translation reservation');await databaseTransaction(async c=>{
   await c.query("select pg_advisory_xact_lock(hashtextextended('author-translation-budget',0))");
   const ledger:Ledger=(await c.query('select payload from fx_tracker_cache where key=$1 for update',[key])).rows[0]?.payload;
   const event=ledger?.events[id];if(!event||event.bound!==bound)throw Error('Missing translation reservation');
   if(event.settled)return;
   if(actual!==null&&(!Number.isSafeInteger(actual)||actual<0))throw Error('Invalid translation usage');
   event.charged=actual??bound;event.settled=true;event.metadata={request:event.metadata,result:metadata};await put(c,key,ledger);
  });}
 };
}
export async function translationUsage(at=new Date()){
 const ledger:Ledger=(await query('select payload from fx_tracker_cache where key=$1',['author-translation:budget:'+at.toISOString().slice(0,7)])).rows[0]?.payload??{events:{}};
 const charged=Object.values(ledger.events).reduce((s,e)=>s+e.charged,0);
 return {month:at.toISOString().slice(0,7),limitMicrousd:MONTHLY_LIMIT_MICROUSD,chargedMicrousd:charged,remainingMicrousd:Math.max(0,MONTHLY_LIMIT_MICROUSD-charged),requests:Object.keys(ledger.events).length};
}
export function publicationFields(p:ResearchPost|DailyNote):Fields{return {title:p.title,summary:p.summary,...('thesis' in p?{thesis:p.thesis,invalidation:p.invalidation,...Object.fromEntries(p.catalysts.map((v,i)=>['catalyst'+i,v]))}:{})};}
function publicationVersion<T extends ResearchPost|DailyNote>(p:T):T{return {...p,revision:p.revision??parseInt(fingerprint(publicationFields(p)).slice(0,12),16)};}
function publications(){return [...researchPosts.map(p=>({kind:'research' as const,p})),...dailyNotes.map(p=>({kind:'note' as const,p}))];}
export async function savedPublication<T extends ResearchPost|DailyNote>(kind:'research'|'note',p:T,run:typeof query=query):Promise<T>{
 p=publicationVersion(p);const t=publicationTarget(kind,p.slug,p,publicationFields(p));if(!t)return p;
 const task:Task|undefined=(await run('select payload from fx_tracker_cache where key=$1',[await storageKey(t,{query:run})])).rows[0]?.payload;
 return task?.status==='succeeded'&&task.translated?{...p,translation:{sourceRevision:t.revision,targetLanguage:targetOf(t),fields:task.translated}}:p;
}
async function storageKey(t:Target,c:{query:typeof query}={query}){
 if(sourceOf(t)==='ru'&&targetOf(t)==='en'&&(await c.query('select 1 from fx_tracker_cache where key=$1',[legacyTaskKey(t)])).rowCount)return legacyTaskKey(t);
 return taskKey(t);
}
export async function enqueueTargets(targets:Target[],launch=true){
 const keys:string[]=[];
 for(const target of targets){await databaseTransaction(async c=>{
  if(target.kind==='journal'){
   const parent=(await c.query("select id from position_dashboards where id=$1 and owner_key='local-owner' and content->>'kind'='journal-idea-v1' for update",[target.id])).rows[0];
   if(!parent||!sameTarget(target,await current(target,c)))return;
  }
  const key=await storageKey(target,c);const result=await c.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,clock_timestamp(),'OpenAI','author-translation',$2) on conflict(key) do nothing returning key`,[key,JSON.stringify({target,status:'queued'} satisfies Task)]);if(result.rowCount)keys.push(key);
 });}

 if(keys.length&&launch){
  const child=spawn(process.execPath,[path.join(process.cwd(),'scripts/author-translation-worker.mjs'),...keys],{cwd:process.cwd(),env:{...process.env},detached:true,stdio:'ignore'});
  try{await new Promise<void>((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();}
  catch{for(const key of keys)await finish(key,'failed','Translation worker could not start');}
 }
 return keys;
}
// A save translates only its edited author record. It never backfills private
// entries/follow-ups elsewhere in the aggregate. Published backfill is separate.
export async function queueJournalTranslation(i:Idea,recordId=i.id){return enqueueTargets(journalTargets(i).filter(t=>t.recordId===recordId));}
export async function queueSummaryTranslation(instrument:string,month:string){
 const row=(await query(`select id::text,to_jsonb(m)->'summary' summary from journal_months m where owner_key='local-owner' and instrument_slug=$1 and month=$2::date`,[instrument,month+'-01'])).rows[0];
 const t=row?.summary?summaryTarget(row.id,row.summary):null;return enqueueTargets(t?[t]:[]);
}
export async function authorTranslationPending(){return (await query<{pending:boolean}>(`select exists(select 1 from fx_tracker_cache where provider='OpenAI' and transport='author-translation' and payload->>'status' in ('queued','running') and generated_at>clock_timestamp()-interval '5 minutes') pending`)).rows[0].pending;}
async function current(t:Target,c:{query:typeof query}={query}):Promise<Target|null>{
 if(t.kind==='journal'){
  const row=(await c.query("select content from position_dashboards where id=$1 and owner_key='local-owner' and content->>'kind'=$2",[t.id,JOURNAL_KIND])).rows[0];
  return row?journalTargets(row.content.idea).find(v=>v.recordId===t.recordId)??null:null;
 }
 if(t.kind==='summary'){const row=(await c.query("select to_jsonb(m)->'summary' summary from journal_months m where id=$1 and owner_key='local-owner'",[t.id])).rows[0];return row?.summary?summaryTarget(t.id,row.summary):null;}
 const item=publications().find(v=>v.kind===t.kind&&v.p.slug===t.id);return item?publicationTarget(t.kind,t.id,publicationVersion(item.p),publicationFields(item.p)):null;
}
async function finish(key:string,status:Task['status'],reason?:string,translated?:Fields){await query(`update fx_tracker_cache set generated_at=clock_timestamp(),payload=payload||$2::jsonb where key=$1`,[key,JSON.stringify({status,finishedAt:new Date().toISOString(),...(reason?{reason}:{}),...(translated?{translated}:{})})]);}
export async function processTranslation(key:string,options:{key?:string;transport?:typeof fetch}={}){
 const seed=(await query('select payload from fx_tracker_cache where key=$1',[key])).rows[0]?.payload as Task|undefined;if(!seed)return;
 const task=await databaseTransaction(async c=>{
  // Same order as enqueue/purge: parent first, then task. Running blocks purge.
  if(seed.target.kind==='journal'){
   const parent=(await c.query("select id from position_dashboards where id=$1 and owner_key='local-owner' and content->>'kind'='journal-idea-v1' for update",[seed.target.id])).rows[0];if(!parent)return null;
  }
  const row=(await c.query('select payload from fx_tracker_cache where key=$1 for update',[key])).rows[0];
  if(row?.payload.status==='running'&&Date.parse(row.payload.startedAt)<Date.now()-5*60_000){await put(c,key,{...row.payload,status:'failed',reason:'Translation worker interrupted; no automatic retry',finishedAt:new Date().toISOString()});return null;}
  if(row?.payload.status!=='queued')return null;
  const task=row.payload as Task;task.status='running';task.startedAt=new Date().toISOString();await put(c,key,task);return task;
 });
 if(!task)return;
 const t=task.target;
 try{
  if(!sameTarget(t,await current(t))){await finish(key,'superseded');return;}
  // Reuse only exact unchanged field values from this same author record.
  const previous=(await query<{payload:Task}>(`select payload from fx_tracker_cache where provider='OpenAI' and transport='author-translation' and payload->>'status'='succeeded' and payload->'target'->>'kind'=$1 and payload->'target'->>'id'=$2 and payload->'target'->>'recordId'=$3 and coalesce(payload->'target'->>'sourceLanguage','ru')=$4 and coalesce(payload->'target'->>'targetLanguage','en')=$5 and (payload->'target'->>'revision')::bigint=$6 order by generated_at desc`,[t.kind,t.id,t.recordId,sourceOf(t),targetOf(t),t.revision])).rows;
  const translated:Fields={},changed:Fields={};
  for(const [k,v] of Object.entries(t.fields)){const prior=previous.find(r=>r.payload.target.fields[k]===v&&r.payload.translated?.[k]);if(prior)translated[k]=prior.payload.translated![k];else changed[k]=v;}
  if(t.kind==='journal'){
   const stored=(await query('select content from position_dashboards where id=$1',[t.id])).rows[0]?.content.idea as Idea|undefined;
   const record=stored&&(t.recordId===stored.id?stored:t.recordId==='review'?stored.review:stored.entries.find(e=>e.id===t.recordId)??stored.followUps.find(f=>f.id===t.recordId));
   if(record?.translation?.targetLanguage===targetOf(t)&&record.translation.sourceRevision===t.revision&&(record.sourceLanguage??'ru')===sourceOf(t))for(const k of Object.keys(changed)){const value=record.translation.fields[k];if(value?.trim()){translated[k]=value;delete changed[k];}}
  }

  if(Object.keys(changed).length){
   const apiKey=options.key??process.env.OPENAI_API_KEY??(await readFile('.env.openai.local','utf8')).match(/^OPENAI_API_KEY=["']?([^\r\n"']+)/m)?.[1]??'';
   const protectedText=protectLiterals(changed);
   const response=await structuredCall({config:translationConfig,key:apiKey,prompt:requestPrompt(t),input:protectedText.fields,schema:schema(changed),budget:await translationBudget(),purpose:{economy:'author-translation',role:'translator'},transport:options.transport});
   Object.assign(translated,validateTranslation(changed,protectedText.restore(response.payload)));
  }
  const applied=await databaseTransaction(async c=>{
   if(t.kind==='journal'){
    const row=(await c.query("select content,version from position_dashboards where id=$1 and owner_key='local-owner' for update",[t.id])).rows[0];if(!row)return false;
    const fresh=journalTargets(row.content.idea).find(v=>v.recordId===t.recordId);if(!sameTarget(t,fresh))return false;
    const idea=editTranslation(row.content.idea,t.recordId,translated,t.revision),content={...row.content,idea},version=row.version+1;
    await c.query('update position_dashboards set content=$2,version=$3,updated_at=clock_timestamp() where id=$1',[t.id,content,version]);
    await c.query("insert into position_revisions(dashboard_id,version,content,status,action) values($1,$2,$3,'waiting','journal:auto-translation')",[t.id,version,content]);
   }else if(t.kind==='summary'){
    await c.query('select id from journal_months where id=$1 for update',[t.id]);const fresh=await current(t,c);if(!sameTarget(t,fresh))return false;
    const row=(await c.query('select summary from journal_months where id=$1',[t.id])).rows[0];
    const summary=editJournalSummary(row.summary,{kind:'translation',sourceRevision:t.revision,text:translated.text});
    await c.query('update journal_months set summary=$2 where id=$1',[t.id,summary]);
   }else{const fresh=await current(t,c);if(!sameTarget(t,fresh))return false;}
   if(!(await c.query('select 1 from fx_tracker_cache where key=$1 for update',[key])).rowCount)return false;
   await put(c,key,{...task,status:'succeeded',translated,finishedAt:new Date().toISOString()});return true;
  });
  if(!applied)await finish(key,'superseded');
 }catch(error){await finish(key,'failed',error instanceof Error?error.message:'Translation failed');}
}
// Owner publication preparation/backfill only. Never call from GET/page rendering.
export async function preparePublishedTranslations(options:{key?:string;transport?:typeof fetch;waitForRunning?:boolean}={}){
 const {rows}=await query<{content:{idea:Idea}}>(`select d.content from position_dashboards d where d.owner_key='local-owner' and d.content->>'kind'=$1 and d.content->'idea'->>'isPublic'='true' and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id where j.dashboard_id=d.id and m.is_public)`,[JOURNAL_KIND]);
 const {rows:months}=await query<{id:string;summary:JournalSummary}>(`select id::text,to_jsonb(m)->'summary' summary from journal_months m where owner_key='local-owner' and is_public and to_jsonb(m)->'summary' is not null and exists(select 1 from journal_memberships j join position_dashboards d on d.id=j.dashboard_id where j.month_id=m.id and d.content->'idea'->>'isPublic'='true')`);
 const targets=[...rows.flatMap(r=>journalTargets(r.content.idea)),...months.flatMap(m=>{const t=m.summary?summaryTarget(m.id,m.summary):null;return t?[t]:[];}),...publications().flatMap(({kind,p})=>{const t=publicationTarget(kind,p.slug,publicationVersion(p),publicationFields(p));return t?[t]:[];})];
 const allowed:Target[]=[];for(const t of targets){if(sourceOf(t)==='ru'||(await query('select 1 from fx_tracker_cache where key=$1',[await storageKey(t)])).rowCount)allowed.push(t);}
 await enqueueTargets(allowed,false);
 // Claim queued targets, or wait for the existing detached worker. Terminal failure
 // is an explicit RU fallback; never export while a required translation is running.
 for(const t of allowed){const key=await storageKey(t);await processTranslation(key,options);const deadline=Date.now()+120000;let task:Task;
  do{task=(await query('select payload from fx_tracker_cache where key=$1',[key])).rows[0]?.payload;if(!['queued','running'].includes(task?.status))break;if(!options.waitForRunning||Date.now()>=deadline)throw Error('Published author translation is still running; previous public snapshot retained');await new Promise(resolve=>setTimeout(resolve,500));}while(true);
 }
 return translationUsage();
}
