import 'server-only';
import {NOTION_JOURNAL_PAIRS,NOTION_QUEUE_FLAG} from './notion-pairs';
import {randomUUID} from 'node:crypto';
import {query,databaseTransaction} from '../database';
import {uuid} from '../positions/contracts';
import {DAILY_AI_VERSION,type DailyAiState} from '../research/daily-ai';
import {JOURNAL_INSTRUMENTS,journalInstrument} from './instruments';
import {notionBlocks,notionDrafts,notionThoughtTime,notionWholeNoteDraft,type NotionBlock,type NotionDraft} from './notion-import';

const status = 'Очередь Journal';
const link = 'Черновики Journal';
const requested = 'Запрошенные пары';
const acknowledged = 'Обработанные пары';
const queued = 'К отправке';
// A daily card grows with every dictation the agent appends; Cyrillic text takes 2 bytes a character. Migration 078 matches this limit.
const limit = 262144;
function checkSource(page:string,markdown:string) {
  if (!uuid(page)) throw Error('Invalid Notion page id');
  if (!markdown.trim()) throw Error('Notion text is empty');
  const size = Buffer.byteLength(markdown);
  if (size>limit) throw Error('Notion text is '+Math.ceil(size/1024)+' KB, over the '+limit/1024+' KB limit');
}
const home = '/journal/notion';
const reply = 'Ответ Research';

type Daily = {
  runId:string; asOf:string; publishedAt:string;
  candles:{frame:string; close:number; closedAt:string}[];
  zones:{id:string; frame:string; kind:string; low:number; high:number; state:string}[];
  scenario:string|null;
};
export type NotionDraftRecord = NotionDraft & {id:string; at:string|null; daily:Daily|null};
type Draft = NotionDraftRecord;
type Import = {page_id:string; source_title:string; source_markdown:string; captured_at:Date; drafts:Draft[]};
type NotionPage = {
  id:string;
  properties:Record<string,{type:string; title?:{plain_text:string}[]; rich_text?:{plain_text:string}[]; formula?:{string?:string}; date?:{start:string}; checkbox?:boolean}>;
};
type Config = {token:string; source:string; appOrigin:string};

export async function readNotionImports() {
 return (await query<{page_id:string;source_title:string;captured_at:Date;draft:Draft;idea:null;markdown:string|null}>(`
  select n.page_id,n.source_title,n.captured_at,n.drafts->0 draft,null idea,v.markdown
  from journal_notion_imports n left join journal_notion_source_versions v on v.page_id=n.page_id and v.submission=n.submission
  where not exists(select 1 from journal_notion_item_results r where r.draft_id=(n.drafts->0->>'id')::uuid)
  order by n.captured_at desc,n.page_id,n.instrument`)).rows;
}

type Source={page_id:string;source_title:string;markdown:string;thought_at:Date|null;captured_at:Date;skipped_at:Date|null;submission:number};
export async function readNotionSource(page:string,run:typeof query=query) {
 if(!uuid(page))return null;
 return (await run<Source>('select * from journal_notion_sources where page_id=$1',[page])).rows[0]??null;
}
export async function readUnmatchedNotionSources() {
 return (await query<Pick<Source,'page_id'|'source_title'|'captured_at'>>(`select s.page_id,s.source_title,s.captured_at
   from journal_notion_sources s where s.skipped_at is null
   and not exists(select 1 from journal_notion_imports n where n.page_id=s.page_id)
   order by s.captured_at desc,s.page_id`)).rows;
}
export async function readNotionIdeaLinks(ids:string[]) {
 if(!ids.length)return {};
 const {rows}=await query<{id:string;page:string;draft:string}>(`select coalesce(r.followup_id,r.idea_id)::text id,n.page_id::text page,r.draft_id::text draft
   from journal_notion_item_results r join journal_notion_imports n on r.draft_id=(n.drafts->0->>'id')::uuid
   where r.idea_id=any($1::uuid[])`,[ids]);
 return Object.fromEntries(rows.map(r=>[r.id,home+'?'+new URLSearchParams({page:r.page,draft:r.draft,source:'1'})]));
}

export async function readNotionImport(page:string) {
  if (!uuid(page)) return null;
  const rows=(await query<Import>('select * from journal_notion_imports where page_id=$1 order by captured_at,instrument',[page])).rows;
  const first=rows[0];
  return first?{...first,draftSources:Object.fromEntries(rows.flatMap(row=>row.drafts.map(d=>[d.id,{excerpt:row.source_markdown,capturedAt:row.captured_at.toISOString()}]))),source_markdown:rows.map(row=>row.source_markdown).filter(Boolean).join('\n\n'),drafts:rows.flatMap(row=>row.drafts)}:null;
}

// The card text each draft was made from, by draft id (legacy status-flow drafts have none).
export async function readNotionDraftVersions(page:string):Promise<Record<string,string>> {
 if(!uuid(page))return {};
 return Object.fromEntries((await query<{draft:string;markdown:string}>(`select n.drafts->0->>'id' draft,v.markdown from journal_notion_imports n
   join journal_notion_source_versions v on v.page_id=n.page_id and v.submission=n.submission where n.page_id=$1`,[page])).rows.map(r=>[r.draft,r.markdown]));
}

export async function notionItemResult(draft:string) {
 // is_public: the target idea's current visibility, for the saved source label only.
 return (await query<{id:string|null;instrument_slug:string;month:string|null;followup_id:string|null;is_public:boolean|null}>(
   `select r.idea_id::text id,r.instrument instrument_slug,r.month,r.followup_id::text,(d.content->'idea'->>'isPublic')='true' is_public
    from journal_notion_item_results r left join position_dashboards d on d.id=r.idea_id where r.draft_id=$1`,[draft],
 )).rows[0]??null;
}

export async function captureNotionImport(page:string,title:string,markdown:string,at:string|null,pairs:readonly string[]) {
  checkSource(page,markdown);
  const existing = await readNotionImport(page);
  const parsed = notionDrafts(title,markdown);
  for (const pair of pairs) {
    const instrument=journalInstrument(pair);
    if (!instrument || !JOURNAL_INSTRUMENTS.some(choice=>choice.id===instrument.id)) throw Error('Unsupported Journal instrument');
    if (existing?.drafts.some(draft=>draft.instrument===instrument.id)) continue;
    const part = parsed.find(draft=>draft.instrument===instrument.id) ?? (parsed.length ? undefined : notionWholeNoteDraft(title,markdown,instrument.label));
    const fallback:NotionDraft = {
      instrument:instrument.id,title:instrument.label+' · '+title,thought:'',direction:null,execution:null,orderType:null,
      trigger:null,entry:null,stop:null,target:null,rr:null,issues:['No section for this pair. Check the original Notion note.'],
    };
    const draft={...(part??fallback),id:randomUUID(),at,daily:at?await savedDaily(instrument.id,at):null};
    await query('insert into journal_notion_imports(page_id,instrument,source_title,source_markdown,drafts) values($1,$2,$3,$4,$5) on conflict(page_id,instrument,submission) do nothing',
      [page,instrument.id,title,part?.thought??'',JSON.stringify([draft])]);
  }
  return readNotionImport(page);
}

async function saveSourceItem(run:typeof query,source:Source,instrument:string,part?:NotionDraft,received?:string) {
 const choice=NOTION_JOURNAL_PAIRS.find(p=>p.id===instrument);
 if(!choice)throw Error('Unsupported Journal instrument');
 const at=received??source.thought_at?.toISOString()??null;
 const draft:Draft={...(part??{instrument,title:choice.label+' · '+source.source_title,thought:'',direction:null,execution:null,orderType:null,
  trigger:null,entry:null,stop:null,target:null,rr:null,issues:['Choose the direction and check the full source.']}),
  id:randomUUID(),at,daily:at?await savedDaily(instrument,at,run,received??source.captured_at.toISOString()):null};
 const inserted=await run<{draft:Draft}>(`insert into journal_notion_imports(page_id,instrument,submission,source_title,source_markdown,drafts)
  values($1,$2,$3,$4,$5,$6) on conflict(page_id,instrument,submission) do nothing returning drafts->0 draft`,
  [source.page_id,instrument,source.submission,source.source_title,part?.thought??'',JSON.stringify([draft])]);
 return inserted.rows[0]?.draft??(await run<{draft:Draft}>('select drafts->0 draft from journal_notion_imports where page_id=$1 and instrument=$2 and submission=$3',[source.page_id,instrument,source.submission])).rows[0].draft;
}

export async function captureNotionSource(page:string,title:string,markdown:string,at:string|null) {
 checkSource(page,markdown);
 return databaseTransaction(async c=>{
  const {rows:[source]}=await c.query<Source>(`insert into journal_notion_sources(page_id,source_title,markdown,thought_at)
    values($1,$2,$3,$4) on conflict do nothing returning *`,[page,title,markdown,at]);
  if(!source)return;
  await c.query(`insert into journal_notion_source_versions(page_id,submission,markdown,captured_at) values($1,$2,$3,$4)`,
   [page,source.submission,markdown,source.captured_at]);
  for(const part of notionDrafts(title,markdown)){
   if(NOTION_JOURNAL_PAIRS.some(p=>p.id===part.instrument))await saveSourceItem((...args)=>c.query(...args),source,part.instrument,part);
  }
 });
}

// A card sent again after the agent appended to it: keep every version, draft only what is new.
// A pair that already has drafts on this page gets one for a new or rewritten section (a changed table row rides along, but alone is not a new thought);
// a supported pair without drafts here gets all its blocks. Returns null for an unknown page, 'unchanged', or the number of new drafts.
export async function resendNotionSource(page:string,title:string,markdown:string):Promise<number|'unchanged'|null> {
 checkSource(page,markdown);
 return databaseTransaction(async c=>{
  const run:typeof query=(...args)=>c.query(...args);
  const {rows:[old]}=await c.query<Source>('select * from journal_notion_sources where page_id=$1 for update',[page]);
  if(!old)return null;
  if(old.markdown===markdown)return 'unchanged';
  const {rows:[source]}=await c.query<Source>(`update journal_notion_sources set source_title=$2,markdown=$3,submission=submission+1,skipped_at=null
    where page_id=$1 returning *`,[page,title,markdown]);
  const {rows:[{at}]}=await c.query<{at:Date}>(`insert into journal_notion_source_versions(page_id,submission,markdown,captured_at)
    values($1,$2,$3,clock_timestamp()) returning captured_at at`,[page,source.submission,markdown]);
  const flat=(text:string)=>text.replace(/\s+/g,' ').trim(), key=(b:NotionBlock)=>[b.kind,b.id,flat(b.heading),flat(b.text)].join('|');
  const before=notionBlocks(old.markdown),seen=new Set(before.map(key)),headings=new Set(before.filter(b=>b.kind==='section').map(b=>b.id+'|'+flat(b.heading)));
  const known=new Set((await c.query<{instrument:string}>('select distinct instrument from journal_notion_imports where page_id=$1',[page])).rows.map(r=>r.instrument));
  const now=notionBlocks(markdown),changed=(b:NotionBlock)=>!seen.has(key(b));
  const pairs=new Set(now.filter(b=>!known.has(b.id)||b.kind==='section'&&changed(b)).map(b=>b.id));
  let saved=0;
  for(const part of notionDrafts(title,markdown,b=>pairs.has(b.id)&&(!known.has(b.id)||changed(b)))){
   if(!NOTION_JOURNAL_PAIRS.some(p=>p.id===part.instrument))continue;
   const rewritten=now.some(b=>b.id===part.instrument&&b.kind==='section'&&changed(b)&&headings.has(b.id+'|'+flat(b.heading)));
   const issues=[...part.issues,'Time is when Research received this send. Set the time of the thought if it differs.',
    ...(rewritten?['This section changed after an earlier send. Compare it with the earlier draft.']:[])];
   await saveSourceItem(run,source,part.instrument,{...part,issues},at.toISOString());
   saved++;
  }
  return saved;
 });
}

export async function chooseNotionInstrument(page:string,instrument:string) {
 if(!uuid(page)||!NOTION_JOURNAL_PAIRS.some(p=>p.id===instrument))return null;
 return databaseTransaction(async c=>{
  const {rows:[source]}=await c.query<Source>('select * from journal_notion_sources where page_id=$1 for update',[page]);
  if(!source||source.skipped_at)return null;
  // Manual choice identifies the instrument only. Unclassified prose remains in the source.
  return saveSourceItem((...args)=>c.query(...args),source,instrument);
 });
}

async function savedDaily(instrument:string,at:string,run:typeof query=query,capturedAt=at):Promise<Daily|null> {
  const row = (await run<{published_at:Date; state:DailyAiState}>(`
    select created_at published_at, packet->'state' state from fundamental_assessment_runs
    where packet->>'version'=$1 and packet->>'kind'='terminal'
      and cutoff<=least($2::timestamptz,$4::timestamptz) and created_at<=least($2::timestamptz,$4::timestamptz)
      and packet#>>'{state,status}' in ('completed','partial')
      and packet->'state'->'snapshot'->'instruments' ? $3
    order by created_at desc,id desc limit 1`,[DAILY_AI_VERSION,at,instrument,capturedAt])).rows[0];
  const state = row?.state, snapshot = state?.snapshot, host = snapshot?.instruments[instrument];
  const asOf = snapshot?.asOf.localFacts;
  if (!host || !state || !snapshot || !asOf || !knownBy(asOf,at) || !knownBy(state.finishedAt,at)) return null;
  const candles = Object.entries(host.price).flatMap(([frame,price])=>
    ['D1','H4'].includes(frame) && price && Number.isFinite(price.close) && price.closedAt &&
      knownBy(price.closedAt,at) && knownBy(price.availableAt,at) && snapshot.sources[price.factId]
      ? [{frame,close:price.close!,closedAt:price.closedAt}] : []);
  const close=candles.find(candle=>candle.frame==='H4')?.close;
  const zones = host.levels.flatMap(level=>
    'low' in level && ['D1','H4'].includes(level.timeframe) && snapshot.sources[level.factId] &&
      knownBy(level.confirmedAt,at) && Number.isFinite(level.low) && Number.isFinite(level.high)
      ? [{id:level.id,frame:level.timeframe,kind:level.kind,low:level.low,high:level.high,state:level.state}] : []);
  if (close!==undefined) {
    const distance=(zone:Daily['zones'][number])=>Math.max(zone.low-close,close-zone.high,0);
    zones.sort((a,b)=>distance(a)-distance(b));
  }
  const card = state.result?.instruments.find(item=>item.instrumentId===instrument);
  const scenario = card?.scenario && !state.scenarioIssues?.some(i=>i.instrumentId===instrument) &&
    !state.cardIssues?.some(i=>i.instrumentId===instrument) ? card.scenarioNote??card.thesis : null;
  return {runId:state.id,asOf,publishedAt:row.published_at.toISOString(),candles,zones:zones.slice(0,6),scenario};
}

function knownBy(value:string|null|undefined, at:string) {
  const instant = value?Date.parse(value):NaN;
  return Number.isFinite(instant) && instant<=Date.parse(at);
}

export async function importNotionQueue(config:Config, transport=fetch) {
  if (!uuid(config.source)) throw Error('Invalid Notion data source');
  const base = new URL(config.appOrigin);
  if (base.origin!==config.appOrigin || !['http:','https:'].includes(base.protocol) || base.username || base.password) throw Error('Invalid Research origin');
  const headers = {'Authorization':'Bearer '+config.token,'Notion-Version':'2026-03-11','Content-Type':'application/json'};
  const api = async<T>(pathname:string,method='GET',data?:unknown):Promise<T>=>{
    const response = await transport('https://api.notion.com/v1'+pathname,{
      method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error('Notion request failed ('+response.status+')');
    return response.json() as Promise<T>;
  };
  async function queuedPages(filter:unknown){
  const pages:NotionPage[] = [];
  // Bounded: up to 2000 queued notes per poll.
  for (let cursor:string|undefined, round=0; round<20; round++) {
    const batch = await api<{results:NotionPage[]; has_more?:boolean; next_cursor?:string|null}>('/data_sources/'+config.source+'/query','POST',{
      page_size:100,filter,...(cursor?{start_cursor:cursor}:{}),
    });
    pages.push(...batch.results);
    if (!batch.has_more || !batch.next_cursor) break;
    cursor = batch.next_cursor;
  }
  return pages;
  }
  const pages=await queuedPages({property:status,formula:{string:{equals:queued}}});
  let incoming:NotionPage[]=[];
  const schema=await api<{properties?:Record<string,{type:string}>}>('/data_sources/'+config.source);
  if(schema.properties?.[NOTION_QUEUE_FLAG]?.type==='checkbox')incoming=await queuedPages({property:NOTION_QUEUE_FLAG,checkbox:{equals:true}});
  let failures=0;
  for(const page of incoming){
   if(!uuid(page.id)||page.properties[NOTION_QUEUE_FLAG]?.checkbox!==true)continue;
   try{
    // Every send reads the page again: the agent appends new blocks to the same daily card.
    const content=await api<{markdown:string;truncated?:boolean;unknown_block_ids?:string[]}>('/pages/'+page.id+'/markdown');
    if(content.truncated||content.unknown_block_ids?.length)throw Error('Notion text is incomplete');
    const title=Object.values(page.properties).find(p=>p.type==='title')?.title?.map(p=>p.plain_text).join('')??'Notion';
    const resent=await readNotionSource(page.id)?await resendNotionSource(page.id,title,content.markdown):null;
    if(resent===null)await captureNotionSource(page.id,title,content.markdown,notionThoughtTime(content.markdown,page.properties['Время мысли']?.date?.start));
    const answer=resent===null?'Получено':resent==='unchanged'?'Без изменений с прошлой отправки':resent?'Новых черновиков: '+resent:'Получено, новых блоков по парам нет';
    await api('/pages/'+page.id,'PATCH',{properties:{[NOTION_QUEUE_FLAG]:{checkbox:false},[link]:{url:base.origin+home+'?'+new URLSearchParams({page:page.id})},
     // Shown only when the owner adds this text property to the Notion database.
     ...(schema.properties?.[reply]?.type==='rich_text'?{[reply]:{rich_text:[{text:{content:answer}}]}}:{})}});
   }catch(error){failures++;report(page.id,error instanceof Error?error.message:'unknown error');}
  }
  for (const page of pages) {
    if (!uuid(page.id) || page.properties[status]?.formula?.string!==queued) continue;
    try {
      const request=page.properties[requested]?.rich_text?.map(part=>part.plain_text).join('')??'';
      const asked=[...new Set(request.split(',').map(pair=>pair.trim()).filter(Boolean))];
      const pairs=asked.filter(pair=>JOURNAL_INSTRUMENTS.some(choice=>choice.label===pair));
      const unsupported=asked.filter(pair=>!pairs.includes(pair));
      if (unsupported.length) report(page.id,'not available in Journal: '+unsupported.join(', '));
      if (!pairs.length) continue;
      let saved = await readNotionImport(page.id);
      if (pairs.some(pair=>!saved?.drafts.some(draft=>draft.instrument===journalInstrument(pair)?.id))) {
        const content = await api<{markdown:string; truncated?:boolean; unknown_block_ids?:string[]}>('/pages/'+page.id+'/markdown');
        if (content.truncated || content.unknown_block_ids?.length) throw Error('Notion text is incomplete');
        const title = Object.values(page.properties).find(p=>p.type==='title')?.title?.map(p=>p.plain_text).join('') ?? 'Notion';
        saved = await captureNotionImport(page.id,title,content.markdown,notionThoughtTime(content.markdown,page.properties['Время мысли']?.date?.start),pairs);
      }
      if (!saved) throw Error('Import not saved');
      // Only imported pairs are acknowledged, so a note with an unsupported pair stays visibly queued in Notion.
      const done = unsupported.length ? pairs.join(',') : request;
      if (done!==(page.properties[acknowledged]?.rich_text?.map(part=>part.plain_text).join('')??'')) await api('/pages/'+page.id,'PATCH',{properties:{
        [acknowledged]:{rich_text:[{text:{content:done}}]},[link]:{url:base.origin+home+'?page='+page.id},
      }});
    } catch (error) {
      failures++;
      report(page.id,error instanceof Error ? error.message : 'unknown error');
    }
  }
  return {attempted:pages.length+incoming.length,failures};
}

// Logs each page problem once per process instead of every two-minute poll; no token or note text.
const reported = new Set<string>();
function report(page:string, problem:string) {
  if (reported.has(page+problem)) return;
  reported.add(page+problem);
  console.error('Notion Journal import, page '+page+': '+problem);
}

export function startNotionJournalImport() {
  const {NOTION_JOURNAL_TOKEN:token,NOTION_JOURNAL_SOURCE:source,NOTION_JOURNAL_ORIGIN:appOrigin}=process.env;
  const runtime = globalThis as typeof globalThis & { notionJournalPolling?:boolean };
  if (runtime.notionJournalPolling || !token || !source || !appOrigin || process.env.RESEARCH_TEST_ISOLATED==='1') return;
  runtime.notionJournalPolling = true;
  const poll = async()=>{
    try {
      await importNotionQueue({token,source,appOrigin});
    } catch { console.error('Notion Journal import is pending; check the connection and queue setup.'); }
    finally { setTimeout(poll,120000).unref(); }
  };
  void poll();
}
