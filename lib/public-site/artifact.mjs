import {readFile,readdir,stat,writeFile,rename} from 'node:fs/promises';import path from 'node:path';
import {verifyPublicSnapshot} from './verify.mjs';
export async function validateArtifact(out){let count=0;for(const entry of await readdir(out,{withFileTypes:true})){const file=path.join(out,entry.name);if(entry.isDirectory()){count+=await validateArtifact(file);continue;}count++;if((await stat(file)).size>25*1024*1024)throw Error('Pages asset limit');if(/\.(html|json|txt)$/.test(file)){const body=await readFile(file,'utf8');if(/https?:\/\/(localhost|127\.0\.0\.1)|postgres(?:ql)?:\/\/|OWNER_PASSWORD_HASH|OPENAI_API_KEY|TWELVE_DATA_API_KEY|DO_NOT_PUBLISH/.test(body))throw Error('Public artifact privacy check');}}return count;}
export async function activateArtifact(work,candidate){const files=await validateArtifact(candidate.out);if(files>20000)throw Error('Pages file limit');await writeFile(path.join(work,'current.tmp'),JSON.stringify(candidate));await rename(path.join(work,'current.tmp'),path.join(work,'current.json'));return files;}

// The uploader is supplied by the local CLI; tests never contact Cloudflare.
export async function confirmArtifactPublication(candidate,previous,save,options={}){
 let confirmation;
 try{confirmation=await verifyPublicSnapshot(candidate,{publicUrl:previous.publicUrl,...options});}
 catch{confirmation={status:'unavailable',expectedDigest:candidate.digest??'',observedDigest:null,attempts:0,checkedAt:new Date().toISOString(),error:'verification-unavailable'};}
 const base={...previous,version:candidate.version,confirmation};
 if(confirmation.status==='superseded'){
  const result={...base,status:'prepared',reason:'snapshot-superseded',finishedAt:confirmation.checkedAt};await save(result);return result;
 }
 if(confirmation.status!=='verified'){
  if(await save({...base,status:'failed',reason:'verification-failed',finishedAt:confirmation.checkedAt})===false)return {...base,status:'prepared',reason:'snapshot-superseded',confirmation:{...confirmation,status:'superseded'}};
  throw Error('Main public snapshot could not be confirmed');
 }
 const at=confirmation.checkedAt,result={...base,status:'published',finishedAt:at,lastPublishedAt:at,publishedRevision:candidate.requestRevision??base.publishedRevision,reason:undefined,
  ...(previous.confirmedPublication?{previousConfirmedPublication:previous.confirmedPublication}:{}),
  confirmedPublication:{version:candidate.version,digest:candidate.digest,revision:candidate.requestRevision??0,at}};
 // A guarded save can refuse if a newer request/state won the race after GET.
 if(await save(result)===false)return {...base,status:'prepared',reason:'snapshot-superseded',confirmation:{...confirmation,status:'superseded'}};
 return result;
}

export async function publishArtifact(candidate,previous,upload,save,options={}){
 const base={...previous,version:candidate.version};let reason='build-failed';
 try{await validateArtifact(candidate.out);reason='upload-failed';if(await save({...base,status:'uploading',finishedAt:null,reason:undefined})===false)return {...base,status:'prepared',reason:'snapshot-superseded'};await upload();}
 catch(error){if(await save({...base,status:'failed',finishedAt:new Date().toISOString(),reason})===false)return {...base,status:'prepared',reason:'snapshot-superseded'};throw error;}
 return confirmArtifactPublication(candidate,base,save,options);
}
