import {createHash} from 'node:crypto';

// Readback only: never retries an upload, changes cache policy or starts work.
// The exact main-domain URL (not an immutable deployment URL) is the witness.
export async function verifyPublicSnapshot(candidate,{publicUrl,fetch:request=globalThis.fetch,latestRequest=async()=>candidate.requestRevision??0,attempts=6,delayMs=2000,timeoutMs=5000,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const url=new URL('/snapshot.json',publicUrl);
 if(url.protocol!=='https:'||url.username||url.password||!/^[a-f0-9]{64}$/.test(candidate.digest??''))throw Error('Invalid public verification target or digest');
 const superseded=async()=>Number(await latestRequest())>Number(candidate.requestRevision??0);
 let result={status:'unavailable',attempts:0,expectedDigest:candidate.digest,observedDigest:null,error:null};
 const limit=Math.max(1,Math.min(6,attempts));
 for(let n=1;n<=limit;n++){
  if(await superseded())return {...result,status:'superseded',checkedAt:new Date().toISOString()};
  try{
   const response=await request(url.href,{cache:'no-store',headers:{'cache-control':'no-cache'},redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(5000,timeoutMs)))});
   if(!response.ok)throw Error('http-'+response.status);
   const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>25*1024*1024)throw Error('response-too-large');
   const digest=createHash('sha256').update(bytes).digest('hex');
   result={...result,status:digest===candidate.digest?'verified':'mismatch',attempts:n,observedDigest:digest,error:null};
  }catch(error){result={...result,status:'unavailable',attempts:n,error:/^(http-\d{3}|response-too-large)$/.test(error.message)?error.message:'network-error'};}
  if(await superseded())return {...result,status:'superseded',checkedAt:new Date().toISOString()};
  if(result.status==='verified')return {...result,checkedAt:new Date().toISOString()};
  if(n<limit)await wait(Math.max(0,Math.min(2000,delayMs)));
 }
 return {...result,checkedAt:new Date().toISOString()};
}
