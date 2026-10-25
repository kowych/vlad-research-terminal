import 'server-only';
import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';
import {query,databaseTransaction} from '@/lib/database';
import {PositionError} from './contracts';
const derive=(password:string,salt:Buffer)=>new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024},(error,key)=>error?reject(error):resolve(key)));
export const OWNER_COOKIE='mr_owner';
export const SESSION_SECONDS=30*24*60*60;
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
export function ownerConfigured(){return /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(process.env.OWNER_PASSWORD_HASH??'');}
export function requireOwnerOrigin(request:Request){
 const origin=request.headers.get('origin');let expected=process.env.OWNER_ORIGIN;
 if(!expected&&process.env.NODE_ENV==='development'){
  const u=new URL(request.url);const host=request.headers.get('host')??u.host;
  const direct=new URL(`${u.protocol}//${host}`);
  if(['localhost','127.0.0.1','[::1]'].includes(direct.hostname))expected=direct.origin;
 }
 if(!expected||origin!==expected||!['same-origin',null].includes(request.headers.get('sec-fetch-site')))throw new PositionError(403,'Same-origin owner request required.');
 const u=new URL(expected);if(u.origin!==expected||u.username||u.password||(u.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw new PositionError(403,'Owner origin is not configured securely.');
}
export function requestOwnerToken(request:Request){return request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(`${OWNER_COOKIE}=`))?.slice(OWNER_COOKIE.length+1)??'';}
export async function validOwnerToken(token:string){
 if(!ownerConfigured()||!/^[-_a-zA-Z0-9]{43}$/.test(token))return false;
 return Boolean((await query('select 1 from owner_sessions where token_hash=$1 and credential_hash=$2 and revoked_at is null and expires_at>clock_timestamp()',[digest(token),digest(process.env.OWNER_PASSWORD_HASH!)])).rowCount);
}
export async function isOwner(){try{return await validOwnerToken((await cookies()).get(OWNER_COOKIE)?.value??'');}catch{return false;}}
export async function ownerLogin(password:unknown){
 if(!ownerConfigured())throw new PositionError(503,'Owner login is not configured.');
 // Persistent global budget: cannot be bypassed with forged proxy/IP headers.
 const allowed=await databaseTransaction(async c=>{await c.query("select pg_advisory_xact_lock(736036)");const n=Number((await c.query("select count(*) n from owner_login_attempts where attempted_at>clock_timestamp()-interval '15 minutes'")).rows[0].n);if(n>=20)return false;await c.query('insert into owner_login_attempts default values');return true;});
 if(!allowed)throw new PositionError(429,'Too many login attempts. Try again in 15 minutes.');
 if(typeof password!=='string'||password.length>1024)throw new PositionError(401,'Invalid password.');
 const [,salt,expected]=process.env.OWNER_PASSWORD_HASH!.split('$');const key=await derive(password,Buffer.from(salt,'hex'));
 if(!timingSafeEqual(key,Buffer.from(expected,'hex')))throw new PositionError(401,'Invalid password.');
 const token=randomBytes(32).toString('base64url');await query("insert into owner_sessions(token_hash,credential_hash,expires_at) values($1,$2,clock_timestamp()+$3::integer*interval '1 second')",[digest(token),digest(process.env.OWNER_PASSWORD_HASH!),SESSION_SECONDS]);return token;
}
export async function revokeOwner(token:string){if(token)await query('update owner_sessions set revoked_at=clock_timestamp() where token_hash=$1',[digest(token)]);}
export function ownerCookie(token:string){return `${OWNER_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token?SESSION_SECONDS:0}${process.env.OWNER_ORIGIN?.startsWith('https:')?'; Secure':''}`;}
