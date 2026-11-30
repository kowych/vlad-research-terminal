import {publicBuildRuntime} from '../lib/public-site/build-runtime.mjs';
import './macro-worker-env.mjs';
import {activateArtifact} from '../lib/public-site/artifact.mjs';
import {publicationLock,publicationRequest,requestPublication} from '../lib/public-site/coordination.mjs';
import {mkdir,writeFile,cp,open,rm} from 'node:fs/promises';import {spawn} from 'node:child_process';import path from 'node:path';import {createHash,randomUUID} from 'node:crypto';import pg from 'pg';import {moduleUrl} from './server-module-loader.mjs';
const root=process.cwd(),work=path.join(root,'var/public-site'),versions=path.join(work,'versions'),site=path.join(root,'public-site'),args=process.argv.slice(2);
let automatic=args[0]==='--pending'||args[0]==='--refresh-job';
if(args.length&&!(args.length===1&&args[0]==='--pending'||args.length===2&&args[0]==='--refresh-job'&&/^[\da-f-]{36}$/i.test(args[1])))throw Error('Invalid publication arguments');
const db=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});let lock;
const subprocess=async(command,argv,options,timeout)=>{const child=spawn(command,argv,{...options,detached:true});const kill=s=>{try{process.kill(-child.pid,s);}catch{}};let force;const stop=()=>{kill('SIGTERM');force=setTimeout(()=>kill('SIGKILL'),5000);};process.once('SIGTERM',stop);const timer=setTimeout(stop,timeout);try{return await new Promise(resolve=>{child.once('error',()=>resolve(1));child.once('exit',c=>resolve(c??1));});}finally{clearTimeout(timer);clearTimeout(force);process.removeListener('SIGTERM',stop);}};
try{
 await db.connect();lock=await publicationLock(db);
 if(!lock){if(!automatic)throw Error('Public preparation/upload already active');console.log('Publication request coalesced with the active worker.');}
 else{
  await mkdir(versions,{recursive:true});
  if(args[0]==='--refresh-job'){const {rows:[j]}=await db.query('select status,phase from fx_tracker_refresh_jobs where id=$1',[args[1]]);if(j?.status!=='running'||j.phase!=='daily-full:public-snapshot')throw Error('Publication is not attached to an active owner Refresh');await requestPublication(db,'owner-refresh');}
  else if(!automatic)await requestPublication(db,'manual-build');
  while(lock){
   const request=await publicationRequest(db),revision=Number(request.revision);const previous=(await db.query("select payload from fx_tracker_cache where key='public:publication'")).rows[0]?.payload??{};
   if(automatic&&(!revision||previous.requestRevision>=revision&&['published','prepared','failed'].includes(previous.status))){await lock.release();lock=null;const latest=await publicationRequest(db);if(latest.revision>revision){lock=await publicationLock(db);continue;}break;}
   let phase='export-failed',state={...previous,status:'preparing',startedAt:new Date().toISOString(),finishedAt:null,reason:undefined,requestRevision:revision,workerBackendPid:db.processID,lastPreparedAt:previous.lastPreparedAt??null,lastPublishedAt:previous.lastPublishedAt??null};let failed=false,superseded=false;
   const save=async patch=>{state={...state,...patch};await db.query("insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('public:publication',clock_timestamp(),'Research','static-publication',$1) on conflict(key) do update set generated_at=clock_timestamp(),payload=excluded.payload where coalesce((fx_tracker_cache.payload->>'requestRevision')::bigint,0)<=$2",[JSON.stringify(state),revision]);};
   try{
    await save({});const {preparePublishedTranslations}=await import(moduleUrl(new URL('../lib/translation/author.server.ts',import.meta.url)));phase='translation-pending';if(!request.deleteOnly)await preparePublishedTranslations({waitForRunning:true});phase='export-failed';
    if((await publicationRequest(db)).revision!==revision){superseded=true;continue;}
    const version=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8),folder=path.join(versions,version);await mkdir(folder,{recursive:true});
    const {createPublicSnapshot}=await import(moduleUrl(new URL('../lib/public-site/export.server.ts',import.meta.url)));
    await db.query('begin isolation level repeatable read read only');let snapshot;try{if((await publicationRequest(db)).revision!==revision){await db.query('rollback');superseded=true;continue;}snapshot=await createPublicSnapshot(db,new Date(),async(bytes,hash,mime)=>{const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[mime];if(!ext)throw Error('Unsupported public media');await mkdir(path.join(folder,'media'),{recursive:true});await writeFile(path.join(folder,'media',hash+'.'+ext),bytes);return '/media/'+hash+'.'+ext;});await db.query('commit');}catch(e){await db.query('rollback');throw e;}
    const {demoChart}=await import(moduleUrl(new URL('../lib/public-site/demo.ts',import.meta.url)));const json=JSON.stringify(snapshot);if(/https?:\/\/(localhost|127\.0\.0\.1)|postgres(?:ql)?:\/\/|"(?:accountId|riskUsd|privateUsd|owner_key|token_hash|password|raw_payload|risk)"\s*:/i.test(json))throw Error('Public contract rejected');
    const input=path.join(folder,'snapshot.json');await writeFile(input,json,{mode:0o600});phase='build-failed';await save({status:'building',version});
    const build=await publicBuildRuntime(root,input);const log=await open(path.join(folder,'build.log'),'w',0o600);let code;try{code=await subprocess(process.execPath,[build.cli,'build','--webpack'],{cwd:build.site,env:build.env,stdio:['ignore',log.fd,log.fd]},240000);}finally{await log.close();}if(code)throw Error('Static build failed');
    const out=path.join(folder,'site');await cp(path.join(site,'out'),out,{recursive:true});for(const [route,items] of [['research',snapshot.research],['daily',snapshot.notes]])if(!items.length)await rm(path.join(out,route,'not-published'),{recursive:true,force:true});await mkdir(path.join(out,'media'),{recursive:true});await writeFile(path.join(out,'media/demo-chart.svg'),demoChart);try{await cp(path.join(folder,'media'),path.join(out,'media'),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}await writeFile(path.join(out,'snapshot.json'),json);await writeFile(path.join(out,'_headers'),'/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Content-Security-Policy: connect-src \'self\'; object-src \'none\'; frame-src \'none\'; base-uri \'self\'\n');
    if((await publicationRequest(db)).revision!==revision){superseded=true;continue;}
    const digest=createHash('sha256').update(json).digest('hex'),count=await activateArtifact(work,{version,digest,out,asOf:snapshot.asOf,requestRevision:revision});const finished=new Date().toISOString();await save({status:'prepared',finishedAt:finished,lastPreparedAt:finished});
    if(automatic&&process.env.RESEARCH_PUBLIC_DEPLOY==='1'){
     phase='upload-failed';await save({status:'uploading',finishedAt:null});const code=await subprocess(process.execPath,[path.join(root,'scripts/public-site-deploy.mjs')],{cwd:root,env:{...process.env,RESEARCH_PUBLIC_LOCK_PARENT:String(db.processID)},stdio:'inherit'},230000);if(code===75){superseded=true;continue;}
     const uploaded=(await db.query("select payload from fx_tracker_cache where key='public:publication'")).rows[0].payload;
     if(code){if(uploaded.requestRevision===revision&&uploaded.status==='failed'){state=uploaded;phase=uploaded.reason??phase;}throw Error('Upload or main-domain verification failed');}state=uploaded;
    }
    console.log(JSON.stringify({status:state.status,version,files:count,policies:snapshot.policies.length,statistics:snapshot.statistics.length,publishedJournalViews:Object.keys(snapshot.journal.views).length,requestRevision:revision}));
   }catch(error){failed=true;await writeFile(path.join(work,'last-error.log'),String(error?.message??error).slice(0,1000),{mode:0o600});await save({status:'failed',finishedAt:new Date().toISOString(),reason:phase});console.error('Public preparation/upload failed; previous deployment retained.');}
   finally{if(!superseded){await lock.release();lock=null;}}
   // Release-before-recheck closes the request/worker-exit race. A concurrent
   // requester either owns the lock already, or this worker drains its newer request.
   const latest=await publicationRequest(db);if(latest.revision>revision){if(!automatic&&process.env.RESEARCH_PUBLIC_DEPLOY==='1')automatic=true;lock=await publicationLock(db);continue;}if(failed)process.exitCode=1;
  }
 }
}catch(error){console.error(String(error?.message??error));process.exitCode=1;}
finally{if(lock)await lock.release().catch(()=>{});await db.end().catch(()=>{});await globalThis.macroPool?.end();}
