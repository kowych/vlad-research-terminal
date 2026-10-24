import 'server-only';
import {query,databaseTransaction} from '@/lib/database';
import {calendarRange,localDay} from '@/lib/calendar/view';
import {planInput,processTotals,type SavedSessionPlan,type Reflection} from './process';
import {PositionError} from './contracts';
export async function readSessionPlan(day=localDay(new Date()),reader={query}):Promise<SavedSessionPlan>{
 const {rows:[r]}=await reader.query<{day:string;version:number;content:SavedSessionPlan['content'];updatedAt:string}>('select day::text,version,content,updated_at::text "updatedAt" from daily_session_plans where day=$1',[day]);
 return r??{day,version:0,content:{lossLimitR:null,maxTrades:null,lastEntryTime:null},updatedAt:null};
}
export async function saveSessionPlan(input:Record<string,unknown>){
 const day=localDay(new Date()),content=planInput(input.content);
 if(input.day!==day)throw new PositionError(409,'Session day changed. Reload.');
 if(!Number.isInteger(input.version)||Number(input.version)<0)throw new PositionError(400,'Invalid session version');
 return databaseTransaction(async c=>{
  await c.query("select pg_advisory_xact_lock(hashtextextended('session-plan:'||$1,0))",[day]);
  const old=await readSessionPlan(day,c);
  if(old.version!==input.version)throw new PositionError(409,'Session changed. Reload before saving.');
  if(old.version&&JSON.stringify(planInput(old.content))===JSON.stringify(content))return old;
  const {rows:[saved]}=await c.query<SavedSessionPlan>('insert into daily_session_plans(day,version,content) values($1,$2,$3) on conflict(day) do update set version=excluded.version,content=excluded.content,updated_at=clock_timestamp() returning day::text,version,content,updated_at::text "updatedAt"',[day,old.version+1,content]);
  await c.query('insert into daily_session_plan_revisions(day,version,content) values($1,$2,$3)',[day,saved.version,content]);return saved;
 });
}
export async function weeklyProcess(){
 const range=calendarRange(new Date(),'week');
 const {rows}=await query<{content:{reflection?:Reflection}}>(`select d.content from position_dashboards d join lateral(select min(created_at) closed_at from position_revisions where dashboard_id=d.id and status='completed') r on true where d.content->>'kind' is distinct from 'journal-idea-v1' and d.owner_key='local-owner' and d.status='completed' and r.closed_at>=$1 and r.closed_at<$2`,[range.from,range.to]);
 return processTotals(rows.map(r=>r.content));
}
