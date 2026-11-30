import './macro-worker-env.mjs';
import {readFile} from 'node:fs/promises';import {spawn} from 'node:child_process';import pg from 'pg';
import {publishArtifact} from '../lib/public-site/artifact.mjs';import {publicationLock,publicationRequest} from '../lib/public-site/coordination.mjs';
if(process.env.RESEARCH_PUBLIC_DEPLOY!=='1')throw Error('External publication requires explicit RESEARCH_PUBLIC_DEPLOY=1 after local review.');
const project=process.env.CLOUDFLARE_PAGES_PROJECT||'muklanovich-research';if(!/^[a-z0-9-]{1,63}$/.test(project))throw Error('Invalid Pages project');
const db=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});let lock,current;
try{
 await db.connect();lock=await publicationLock(db,process.env.RESEARCH_PUBLIC_LOCK_PARENT);if(!lock)throw Error('Publication build/upload already active');
 current=JSON.parse(await readFile('var/public-site/current.json','utf8'));
 if((await publicationRequest(db)).revision!==(current.requestRevision??0)){process.exitCode=75;console.error('Snapshot superseded; previous deployment retained.');}
 else{
  const previous=(await db.query("select payload from fx_tracker_cache where key='public:publication'")).rows[0]?.payload??{};
  const save=async state=>{const r=await db.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload)
   select 'public:publication',clock_timestamp(),'Research','static-publication',$1::jsonb
   where coalesce((select (payload->>'revision')::bigint from fx_tracker_cache where key='public:request'),0)=$2
   on conflict(key) do update set generated_at=clock_timestamp(),payload=excluded.payload
   where coalesce((fx_tracker_cache.payload->>'requestRevision')::bigint,0)<=$2`,[JSON.stringify(state),current.requestRevision??0]);return r.rowCount>0;};
  const result=await publishArtifact(current,{...previous,requestRevision:current.requestRevision,workerBackendPid:Number(process.env.RESEARCH_PUBLIC_LOCK_PARENT)||db.processID,publicUrl:`https://${project}.pages.dev`},()=>new Promise((resolve,reject)=>{
   const cliEnv=Object.fromEntries(['PATH','HOME','USER','LANG','TMPDIR','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS','CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
   const child=spawn('npx',['--yes','wrangler@4.154.0','pages','deploy',current.out,'--project-name',project,'--branch','main'],{cwd:process.cwd(),env:{...cliEnv,WRANGLER_SEND_METRICS:'false'},stdio:'inherit',detached:true});
   const kill=signal=>{try{if(child.pid)process.kill(-child.pid,signal);}catch{}};let force;const stop=()=>{kill('SIGTERM');force=setTimeout(()=>kill('SIGKILL'),5000);};process.once('SIGTERM',stop);const timer=setTimeout(stop,180000);
   const done=error=>{clearTimeout(timer);clearTimeout(force);process.removeListener('SIGTERM',stop);if(error)reject(error);else resolve();};child.once('error',done);child.once('exit',code=>done(code===0?null:Error('Pages upload failed')));
  }),save,{latestRequest:async()=>Number((await publicationRequest(db)).revision)});
  if(result.reason==='snapshot-superseded')process.exitCode=75;
 }
}catch{console.error('Public publication not confirmed; previous confirmed publication metadata is retained.');process.exitCode=1;}
finally{
 const inherited=lock?.inherited;if(lock)await lock.release().catch(()=>{});
 // A Journal request arriving during a standalone upload must not be lost.
 if(lock&&!inherited&&current){const latest=await publicationRequest(db).catch(()=>null);if(latest?.revision>(current.requestRevision??0)){const worker=spawn(process.execPath,['scripts/public-site-build.mjs','--pending'],{cwd:process.cwd(),env:process.env,detached:true,stdio:'ignore'});worker.on('error',()=>{});worker.unref();}}
 await db.end().catch(()=>{});
}
