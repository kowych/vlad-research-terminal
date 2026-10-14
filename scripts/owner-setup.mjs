// Run personally in a terminal; no password or hash is printed.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {randomBytes,scryptSync} from 'node:crypto';
import {readFileSync,writeFileSync,chmodSync} from 'node:fs';
if(!process.stdin.isTTY)throw Error('Run owner setup in an interactive terminal.');
let silent=false;const output=new Writable({write(chunk,encoding,callback){if(!silent)process.stdout.write(chunk,encoding);callback();}});
const rl=createInterface({input:process.stdin,output,terminal:true});
async function secret(prompt){process.stdout.write(prompt);silent=true;try{return await rl.question('');}finally{silent=false;process.stdout.write('\n');}}
try{const password=await secret('New owner password (minimum 8 characters): ');const confirm=await secret('Repeat password: ');if(password!==confirm||password.length<8||password.length>1024)throw Error('Passwords must match and contain 8–1024 characters.');
const origin=await rl.question('Application origin [http://localhost:3000]: ');const u=new URL(origin||'http://localhost:3000');if(u.origin!==(origin||'http://localhost:3000')||(u.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('Use the exact HTTPS origin or local development origin.');
const salt=randomBytes(16);const hash=`scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64,{N:65536,r:8,p:2,maxmem:128*1024*1024}).toString('hex')}`;
let text='';try{text=readFileSync('.env.local','utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
for(const [key,value] of [['OWNER_PASSWORD_HASH',hash],['OWNER_ORIGIN',u.origin]]){const line=`${key}='${value.replaceAll('$','\\$')}'`;const expression=new RegExp(`^${key}=.*$`,'m');text=expression.test(text)?text.replace(expression,()=>line):text+'\n'+line+'\n';}
writeFileSync('.env.local',text,{mode:0o600});chmodSync('.env.local',0o600);console.log('Owner credentials saved locally. Restart the app, then open /owner. Existing sessions are invalidated by the new password.');
}finally{rl.close();}
