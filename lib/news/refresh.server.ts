import 'server-only';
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
  nextAllowedAt:next?.toISOString()??null,cooling:!next||next.getTime()>Date.now(),result:row?.result??{},enabled:false};
}
