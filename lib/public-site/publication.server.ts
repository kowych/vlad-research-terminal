import 'server-only';
import {spawn} from 'node:child_process';
import {query} from '../database';
import {requestPublication,publicationRequest,publicationLockHeld} from './coordination.mjs';
import type {PublicationState} from './snapshot';
export async function readPublicationState():Promise<PublicationState|null>{
 const {rows:[row]}=await query<{payload:PublicationState&{workerBackendPid?:number}}>("select payload from fx_tracker_cache where key='public:publication'");
 const request=await publicationRequest({query}),p=row?.payload;
 if(!p&&!request.revision)return null;
 let status=p?.status??'queued',reason=p?.reason;
 if(request.revision>(p?.requestRevision??0)){status=Date.parse(request.at)<Date.now()-12*60000?'failed':'queued';reason=status==='failed'?'worker-interrupted':undefined;}
 else if(p&&['preparing','building','uploading'].includes(status)&&(Date.parse(p.startedAt)<Date.now()-12*60000||p.workerBackendPid&&!await publicationLockHeld({query},p.workerBackendPid))){status='failed';reason='worker-interrupted';}
 return {status,startedAt:p?.startedAt??request.at,finishedAt:p?.finishedAt??null,lastPreparedAt:p?.lastPreparedAt??null,lastPublishedAt:p?.lastPublishedAt??null,version:p?.version,reason,requestRevision:p?.requestRevision??0,requestedRevision:request.revision,publishedRevision:p?.publishedRevision??0,publicUrl:p?.publicUrl,uploadEnabled:process.env.RESEARCH_PUBLIC_DEPLOY==='1',confirmedPublication:p?.confirmedPublication,previousConfirmedPublication:p?.previousConfirmedPublication,confirmation:p?.confirmation};
}
export async function startPublicationWorker(wait=false,forcePrepare=false,launch:typeof spawn=spawn){
 if(process.env.RESEARCH_PUBLIC_DEPLOY!=='1'&&!forcePrepare)return;
 try{
  const child=launch(process.execPath,['scripts/public-site-build.mjs','--pending'],{cwd:process.cwd(),env:process.env,stdio:'ignore',detached:true});
  if(wait){await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>{child.unref();resolve();},12*60000);child.once('error',()=>{clearTimeout(timer);reject(Error('Publication worker unavailable'));});child.once('exit',code=>{clearTimeout(timer);if(code===0)resolve();else reject(Error('Publication failed'));});});}
  else{await new Promise<void>((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();}
 }catch{
  const request=await publicationRequest({query});
  await query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('public:publication',clock_timestamp(),'Research','static-publication',$1) on conflict(key) do update set generated_at=clock_timestamp(),payload=fx_tracker_cache.payload||excluded.payload where coalesce((fx_tracker_cache.payload->>'requestRevision')::bigint,0)<$2`,[JSON.stringify({status:'failed',reason:'worker-interrupted',requestRevision:request.revision,startedAt:request.at,finishedAt:new Date().toISOString()}),request.revision]);
 }
}
export async function prepareAfterOwnerRefresh(_jobId:string,launch:typeof spawn=spawn){
 await requestPublication({query},'owner-refresh');
 await startPublicationWorker(true,true,launch);
}
