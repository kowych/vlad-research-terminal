import 'server-only';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {query} from '@/lib/database';

export async function newsRefreshState(){
 const {rows}=await query<{status:string;job_id:string|null;completed_at:Date|null;error_code:string|null;next_allowed_at:Date;result:{checked?:number;failed?:number;skipped?:number}}>(`select
 case when status in ('queued','running') and updated_at<now()-interval '10 minutes' then 'failed' else status end status,
 job_id,completed_at,case when status in ('queued','running') and updated_at<now()-interval '10 minutes' then 'worker-expired' else error_code end error_code,
 greatest(next_allowed_at,coalesce((select min(coalesce(f.next_check_at,'epoch')) from news_feeds f join sources s on s.id=f.source_id where f.active and s.active),'infinity')) next_allowed_at,result
 from news_refresh_state where singleton`);
 const row=rows[0];
 const next=row?.next_allowed_at instanceof Date?row.next_allowed_at:null;
 return {status:row?.status??'idle',jobId:row?.job_id??null,completedAt:row?.completed_at?.toISOString()??null,errorCode:row?.error_code??null,
  nextAllowedAt:next?.toISOString()??null,cooling:!next||next.getTime()>Date.now(),result:row?.result??{},enabled:process.env.FX_TRACKER_REFRESH_ENABLED==='1'};
}

export async function startNewsRefresh(){
 const id=randomUUID();
 const {rows}=await query(`update news_refresh_state set job_id=$1,status='queued',attempted_at=clock_timestamp(),updated_at=clock_timestamp(),completed_at=null,error_code=null,result='{}',next_allowed_at=clock_timestamp()+interval '1 minute'
 where singleton and next_allowed_at<=clock_timestamp() and (status not in ('queued','running') or updated_at<clock_timestamp()-interval '10 minutes')
 and exists(select 1 from news_feeds f join sources s on s.id=f.source_id where f.active and s.active and coalesce(f.next_check_at,'epoch')<=clock_timestamp()) returning job_id`,[id]);
 if(!rows.length)return {created:false,...await newsRefreshState()};
 try{
  const child=spawn(process.execPath,[path.join(process.cwd(),'scripts/news-worker.mjs'),'--once','--job-id',id],
   {cwd:process.cwd(),env:{...process.env,RESEARCH_NODE_BINARY:process.execPath,PYTHONDONTWRITEBYTECODE:'1'},detached:true,stdio:'ignore'});
  await new Promise<void>((resolve,reject)=>{child.once('error',reject);child.once('spawn',resolve);});child.unref();
  child.once('exit',(code,signal)=>{if(code!==0||signal)void query("update news_refresh_state set status='failed',error_code=coalesce(error_code,'worker-exited'),completed_at=clock_timestamp(),updated_at=clock_timestamp() where singleton and job_id=$1 and status in ('queued','running')",[id]).catch(()=>{});});
 }catch{
  await query("update news_refresh_state set status='failed',error_code='worker-start-failed',completed_at=clock_timestamp(),updated_at=clock_timestamp() where singleton and job_id=$1 and status='queued'",[id]);
 }
 return {created:true,...await newsRefreshState()};
}
