import 'server-only';
import {createHash} from 'node:crypto';
import {query} from '../database';
import {PositionError,uuid} from '../positions/contracts';
import {monthInput,JOURNAL_KIND,type OwnerJournalPage} from './contracts';
import {journalInstrument} from './instruments';
import {journalMonth,type Idea} from './model';
import {dealLineData} from './deal-line';

type Cursor={scope:string;asOf:string;at:string;id:string};
function stamp(v:unknown):v is string{
 if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3,6}Z$/.test(v)||v.startsWith('0000-'))return false;
 const date=new Date(v);
 // Date.parse normalizes e.g. February 30. Check the calendar without replacing
 // the original string: PostgreSQL still receives all six microsecond digits.
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,19)===v.slice(0,19);
}
export async function readOwnerJournalPage(input:{month:string;filter?:string;q?:string;after?:string;observation?:string},run:typeof query=query):Promise<OwnerJournalPage>{
 const month=monthInput(input.month),filter=input.filter??'',q=(input.q??'').trim(),observation=input.observation??'';
 if(filter&&!journalInstrument(filter)||q.length>200||!['','ongoing','completed','unreviewed'].includes(observation))throw new PositionError(400,'Invalid journal filters.');
 const scope=createHash('sha256').update(JSON.stringify([month,filter,q,...(observation?[observation]:[])])).digest('hex');let cursor:Cursor|null=null;
 if(input.after){try{
  if(input.after.length>800||!/^[\w-]+$/.test(input.after))throw Error();
  const c=JSON.parse(Buffer.from(input.after,'base64url').toString());
  if(c.scope!==scope||!stamp(c.asOf)||!stamp(c.at)||!uuid(c.id)||c.at>c.asOf)throw Error();cursor=c;
 }catch{throw new PositionError(400,'Invalid journal cursor. Return to the first page.');}}
 // Exact microsecond strings round-trip keyset timestamps without JS Date truncation.
 // A watermark excludes later inserts/edits; refreshing the first page starts a new reading.
 const {rows:[page]}=await run<{result:OwnerJournalPage&{last:{at:string;id:string}|null;hasMore:boolean}}>(`
 with clock as(select coalesce($5::timestamptz,statement_timestamp()) at), eligible as(
 select d.id,d.instrument_slug,d.instrument_label,d.updated_at,d.content->'idea' idea from position_dashboards d,clock
 where d.owner_key='local-owner' and d.content->>'kind'=$2 and d.content->'idea'->'months' ? $1
 and d.updated_at<=clock.at and exists(select 1 from journal_memberships j join journal_months m on m.id=j.month_id
 where j.dashboard_id=d.id and m.owner_key=d.owner_key and m.instrument_slug=d.instrument_slug and m.month=($1||'-01')::date)
 ), observed as(select *,case when idea->'observation'->>'state'='watching' then 'watching' when idea->'observation'->>'state'='completed' then coalesce(idea->'observation'->>'reason','finished') when legacy.cancel is not null then 'cancelled-before-entry' else 'unmarked' end obs,
 coalesce(idea->'observation'->>'completionId',legacy.cancel->>'id') completion from eligible left join lateral(select f cancel from jsonb_array_elements(coalesce(idea->'followUps','[]')) f where f->'change'->>'kind'='cancel' limit 1) legacy on true),
 -- Execution is the recorded original-size percentage, matching execution().
 -- Only active entries participate; removedEntries and their history stay out.
 classified as(select observed.*,case when exists(
 select 1 from jsonb_array_elements(coalesce(idea->'entries','[]')) e
 left join (select f->>'entryId' entry_id,sum((f->'change'->>'percent')::double precision order by f->>'at',n) closed
 from jsonb_array_elements(coalesce(idea->'followUps','[]')) with ordinality events(f,n)
 where f->'change'->>'kind'='close' group by f->>'entryId') closes on closes.entry_id=e->>'id'
 where floor((100-coalesce(closes.closed,0))*1e6+0.5)>0
 ) then 'open' when obs in ('finished','cancelled-before-entry') then 'closed' else 'observing' end board_group from observed),
 filtered as(select * from classified where ($8='' or ($8='ongoing' and obs in ('watching','unmarked')) or ($8='completed' and obs in ('finished','cancelled-before-entry')) or ($8='unreviewed' and obs in ('finished','cancelled-before-entry') and (idea->'review'->>'completionId' is distinct from completion))) and ($3='' or instrument_slug=$3) and ($4='' or position(lower($4) in lower(concat(idea->>'title',' ',idea->>'thought',' ',instrument_label,' ',instrument_slug)))>0)),
 page as(select * from filtered where ($6::timestamptz is null or (updated_at,id)<($6::timestamptz,$7::uuid)) order by updated_at desc,id desc limit 51),
 limited as(select * from page order by updated_at desc,id desc limit 50),
 visible as(select limited.*,case when board_group='closed' and jsonb_array_length(coalesce(idea->'entries','[]'))>0 and not exists(
 select 1 from jsonb_array_elements(idea->'entries') e left join lateral(
 select count(*) n,sum((f->'change'->>'percent')::double precision order by f->>'at',n) closed,
 bool_and(coalesce(jsonb_typeof(f->'change'->'resultR')='number',false)) known
 from jsonb_array_elements(coalesce(idea->'followUps','[]')) with ordinality events(f,n) where f->>'entryId'=e->>'id' and f->'change'->>'kind'='close'
 ) c on true where c.n=0 or floor((100-coalesce(c.closed,0))*1e6+0.5)<>0 or not coalesce(c.known,false)
 ) then (select sum((f->'change'->>'resultR')::numeric) from jsonb_array_elements(coalesce(idea->'followUps','[]')) f where f->'change'->>'kind'='close' and exists(select 1 from jsonb_array_elements(idea->'entries') e where e->>'id'=f->>'entryId')) end result_r from limited),
 month_closes as(select distinct on(d.id,f->>'id') d.id,f from position_dashboards d,clock,
 lateral jsonb_array_elements(coalesce(d.content->'idea'->'followUps','[]')) f
 where d.owner_key='local-owner' and d.content->>'kind'=$2 and d.updated_at<=clock.at and f->'change'->>'kind'='close'
 and exists(select 1 from jsonb_array_elements(coalesce(d.content->'idea'->'entries','[]')) e where e->>'id'=f->>'entryId')
 and (f->>'at')::timestamptz>=($1||'-01')::timestamp at time zone 'Europe/Warsaw'
 and (f->>'at')::timestamptz<((($1||'-01')::date+interval '1 month')::timestamp at time zone 'Europe/Warsaw') order by d.id,f->>'id')
 select jsonb_build_object('month',$1::text,'filter',$3::text,'q',$4::text,'observation',$8::text,
 'asOf',(select to_char(at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') from clock),
 'monthResult',(select jsonb_build_object('resultR',sum(case when jsonb_typeof(f->'change'->'resultR')='number' then (f->'change'->>'resultR')::numeric end),'known',count(*) filter(where jsonb_typeof(f->'change'->'resultR')='number'),'missing',count(*) filter(where coalesce(jsonb_typeof(f->'change'->'resultR')<>'number',true))) from month_closes),
 'total',(select count(*) from filtered),'groupTotals',(select jsonb_build_object('open',count(*) filter(where board_group='open'),'observing',count(*) filter(where board_group='observing'),'closed',count(*) filter(where board_group='closed')) from filtered),'hasMore',(select count(*)>50 from page),
 'instruments',coalesce((select jsonb_agg(distinct instrument_slug order by instrument_slug) from eligible),'[]'::jsonb),
 'last',(select jsonb_build_object('at',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'id',id) from visible order by updated_at,id limit 1),
 'ideas',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',id,'instrumentId',instrument_slug,'title',idea->>'title','excerpt',left(idea->>'thought',320),'sourceLanguage',coalesce(idea->>'sourceLanguage','ru'),'revision',coalesce(idea->'revision','1'::jsonb),
 'translation',case when jsonb_typeof(idea->'translation')='object' then jsonb_build_object(
 'sourceRevision',idea->'translation'->'sourceRevision','targetLanguage',idea->'translation'->'targetLanguage','demo',idea->'translation'->'demo',
 'fields',jsonb_strip_nulls(jsonb_build_object('title',left(idea->'translation'->'fields'->>'title',10000),'thought',left(idea->'translation'->'fields'->>'thought',320)))) end,
 'resultR',result_r,'group',board_group,'observationState',obs,'reviewed',coalesce(obs in ('finished','cancelled-before-entry') and idea->'review'->>'completionId'=completion,false),'direction',idea->>'direction','at',idea->>'at','savedAt',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'entryCount',jsonb_array_length(coalesce(idea->'entries','[]'::jsonb)),'updateCount',jsonb_array_length(coalesce(idea->'followUps','[]'::jsonb)))) order by updated_at desc,id desc) from visible),'[]'::jsonb)) result`,
 [month,JOURNAL_KIND,filter,q,cursor?.asOf??null,cursor?.at??null,cursor?.id??null,observation]);
 const {last,hasMore,...result}=page.result;
 return {...result,next:hasMore&&last?Buffer.from(JSON.stringify({scope,asOf:result.asOf,at:last.at,id:last.id})).toString('base64url'):null};
}

// Owner deal line: every journal idea, private ones included (owner session only). Read-only; no Daily or translation work.
export async function readOwnerDealLine(run:typeof query=query){
 const {rows}=await run<{instrument_slug:string;idea:Idea}>(`select instrument_slug,content->'idea' idea from position_dashboards
 where owner_key='local-owner' and content->>'kind'=$1`,[JOURNAL_KIND]);
 const ideas=rows.filter(r=>journalInstrument(r.instrument_slug)&&r.idea&&typeof r.idea.at==='string').map(r=>({idea:r.idea,instrumentId:r.instrument_slug}));
 return dealLineData(ideas,journalMonth(new Date().toISOString()));
}
