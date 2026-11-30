import "server-only";
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {query} from '@/lib/database';
import {currentProviderWeek} from './schedule';
export async function calendarRefreshState() {
 const {rows}=await query<{status:string;job_id:string|null;next_allowed_at:Date;last_successful_check_at:Date|null;error_code:string|null;results_error_code:string|null}>(`select case when status in ('queued','running') and updated_at<now()-interval '2 minutes' then 'failed' else status end status,
 job_id,next_allowed_at,last_successful_check_at,case when status in ('queued','running') and updated_at<now()-interval '2 minutes' then 'worker-expired' else error_code end error_code,results_error_code
 from calendar_refresh_state where source_slug='forex-factory'`);
 const row=rows[0];
 return {status:row?.status??'idle',jobId:row?.job_id??null,nextAllowedAt:row?.next_allowed_at.toISOString()??null,
  lastSuccessfulCheckAt:row?.last_successful_check_at?.toISOString()??null,errorCode:row?.error_code??null,resultsErrorCode:row?.results_error_code??null,
  cooling:!!row&&row.next_allowed_at.getTime()>Date.now(),enabled:process.env.FX_TRACKER_REFRESH_ENABLED==='1'};
}
// Reuse only a positively checked complete pair of weeks during the existing
// one-hour cooldown. Never infer an empty week or refresh acquisition timestamps.
export async function savedCalendarRefreshIssues(now=new Date()){
 const at=now.toISOString(),current=currentProviderWeek(now),next=new Date(Date.parse(current+'T12:00:00Z')+7*86400000).toISOString().slice(0,10);
 const {rows:[health]}=await query<{status:string;last_successful_check_at:string|null;error_code:string|null;results_error_code:string|null;results_successful_check_at:string|null}>("select status,last_successful_check_at::text,error_code,results_error_code,results_successful_check_at::text from calendar_refresh_state where source_slug='forex-factory'");
 const issues:string[]=[];
 if(!health||health.status!=='succeeded'||health.error_code||!health.last_successful_check_at)issues.push('saved calendar check unavailable'+(health?.error_code?': '+health.error_code:''));
 if(!health?.results_successful_check_at||health.results_error_code||Date.parse(health.results_successful_check_at)<Date.parse(health.last_successful_check_at??''))issues.push('saved release results unavailable'+(health?.results_error_code?': '+health.results_error_code:''));
 const {rows}=await query<{week:string;results_ok:boolean}>(`select distinct on (w.provider_week_start) w.provider_week_start::text week,exists(select 1 from calendar_result_source_snapshots r where r.source_url=case w.source_url when 'https://nfs.faireconomy.media/ff_calendar_thisweek.json' then 'https://www.forexfactory.com/calendar?week=this' when 'https://nfs.faireconomy.media/ff_calendar_nextweek.json' then 'https://www.forexfactory.com/calendar?week=next' when 'https://nfs.faireconomy.media/ff_calendar_lastweek.json' then 'https://www.forexfactory.com/calendar?week=last' else w.source_url end and r.acquired_at>=$3 and r.acquired_at<=$2 and r.available_at<=$2) results_ok from calendar_source_snapshots w where w.source_slug='forex-factory' and w.membership_complete and w.event_count>0 and w.provider_week_start=any($1::date[]) and w.acquired_at<=$2 and w.available_at<=$2 and w.acquired_at>=$3 order by w.provider_week_start,w.acquired_at desc,w.available_at desc,w.id desc`,[[current,next],at,health?.last_successful_check_at??at]);
 for(const week of [current,next])if(!rows.some(r=>r.week===week))issues.push('saved calendar week missing or not checked: '+week);else if(!rows.find(r=>r.week===week)?.results_ok)issues.push('saved release-result check missing: '+week);
 return issues;
}
export async function startCalendarRefresh(options:{weeklyOnly?:boolean}={}) {
 const week=options.weeklyOnly?currentProviderWeek(new Date()):null;
 const id=randomUUID();
 const {rows}=await query(`update calendar_refresh_state set job_id=$1,status='queued',attempted_at=clock_timestamp(),updated_at=clock_timestamp(),
 next_allowed_at=clock_timestamp()+interval '1 hour',error_code=null where source_slug='forex-factory'
 and next_allowed_at<=clock_timestamp() and (status not in ('queued','running') or updated_at<clock_timestamp()-interval '2 minutes') and ($2::date is null or not exists(select 1 from calendar_source_snapshots where source_slug='forex-factory' and membership_complete and provider_week_start=$2::date and acquired_at<=clock_timestamp() and available_at<=clock_timestamp())) returning job_id`,[id,week]);
 if(!rows.length)return {created:false,...await calendarRefreshState()};
 try {
  const child=spawn(process.env.FX_TRACKER_PYTHON||path.join(process.cwd(),'.venv/bin/python'),
   [path.join(process.cwd(),'ingestion/ff_calendar_refresh.py'),'--job-id',id],
   {cwd:process.cwd(),env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},detached:true,stdio:'ignore'});
  await new Promise<void>((resolve,reject)=>{child.once('error',reject);child.once('spawn',resolve);});child.unref();
 }catch{
  await query(`update calendar_refresh_state set status='failed',error_code='worker-start-failed',updated_at=clock_timestamp()
   where source_slug='forex-factory' and job_id=$1 and status='queued'`,[id]);
 }
 return {created:true,...await calendarRefreshState()};
}
