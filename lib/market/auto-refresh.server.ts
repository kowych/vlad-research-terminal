import 'server-only';
import {startCalendarRefresh} from '@/lib/calendar/refresh.server';
import {newsRefreshState,startNewsRefresh} from '@/lib/news/refresh.server';
const state=globalThis as unknown as {researchAutoRefresh?:{timer:ReturnType<typeof setInterval>;running:boolean}};
export function autoRefreshEnabled(env:NodeJS.ProcessEnv=process.env){
 return env.AUTO_DATA_REFRESH_ENABLED!=='0'&&env.FX_TRACKER_REFRESH_ENABLED==='1'&&(env.NODE_ENV==='development'||env.FX_TRACKER_LOCAL_MODE==='1')&&env.NEXT_PHASE!=='phase-production-build'&&env.NODE_ENV!=='test';
}
export async function automaticDataCycle(deps={calendar:()=>startCalendarRefresh({weeklyOnly:true}),newsState:newsRefreshState,news:startNewsRefresh}){
 const results=await Promise.allSettled([deps.calendar(),(async()=>{const s=await deps.newsState();return s.enabled&&!s.cooling&&!['queued','running'].includes(s.status)?deps.news():{created:false};})()]);
 return results.map(r=>r.status==='fulfilled'?r.value:{created:false,error:'source-check-unavailable'});
}
export function startAutomaticDataRefresh(){
 if(!autoRefreshEnabled()||state.researchAutoRefresh)return;
 const tick=async()=>{const s=state.researchAutoRefresh;if(!s||s.running)return;s.running=true;try{await automaticDataCycle();}finally{s.running=false;}};
 const timer=setInterval(()=>void tick(),60000);timer.unref();state.researchAutoRefresh={timer,running:false};
 console.info('Automatic data refresh enabled: weekly calendar and due news; no AI.');
 // Register never waits for network/source acquisition and GETs remain read-only.
 void tick();
}
