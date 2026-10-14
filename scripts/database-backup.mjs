// Public operational schema only. Private consistent backup; restore verification into NEW DB only.
import pg from 'pg';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdir,open,readFile,writeFile,stat,mkdtemp} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {tmpdir} from 'node:os';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const mode=process.argv[2];
if(!['backup','verify'].includes(mode))throw Error('Usage: npm run db:backup | npm run db:restore-check -- backups/<file>.dump');
let db,restored,phase="configuration";
const ident=name=>'"'+name.replaceAll('"','""')+'"';
async function hashFile(file){const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');}
async function tableDigests(client){
 const tables=(await client.query("select tablename from pg_tables where schemaname='public' order by tablename")).rows;
 const out={};for(const {tablename} of tables){const result=await client.query(`select count(*)::text n,md5(coalesce(string_agg(md5(to_jsonb(t)::text),'|' order by md5(to_jsonb(t)::text)),'')) digest from public.${ident(tablename)} t`);out[tablename]=result.rows[0];}
 return out;
}
function clientTool(name,url){
 const custom=process.env[name==='pg_dump'?'PG_DUMP_BIN':'PG_RESTORE_BIN'];
 const childEnv={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGSSLMODE:url.searchParams.get('sslmode')||'prefer'};
 // Remote/native use must be explicit; Docker fallback only matches a local published port.
 if(custom)return {exe:custom,prefix:[],env:childEnv};
 if(!['localhost','127.0.0.1'].includes(url.hostname))throw Error('Use PG_DUMP_BIN and PG_RESTORE_BIN for an explicit native PostgreSQL client.');
 const container=process.env.RESEARCH_POSTGRES_CONTAINER||'muklanovich-research-postgres';
 let ports;try{ports=JSON.parse(execFileSync('docker',['inspect','--format','{{json .NetworkSettings.Ports}}',container],{encoding:'utf8',stdio:['ignore','pipe','ignore']}));}catch{throw Error('PostgreSQL Docker container unavailable; configure native client paths.');}
 if(!ports['5432/tcp']?.some(p=>p.HostPort===(url.port||'5432')&&['0.0.0.0','127.0.0.1',''].includes(p.HostIp)))throw Error('Docker PostgreSQL port does not match DATABASE_URL.');
 return {container,exe:'docker',prefix:['exec','-i','-e','PGPASSWORD',container,name,'--host=127.0.0.1','--port=5432','--username='+decodeURIComponent(url.username)],env:childEnv};
}
async function command(tool,args,{output,input}={}){
 const fd=output?await open(output,'wx',0o600):null;
 const child=spawn(tool.exe,[...tool.prefix,...args],{env:tool.env,stdio:[input?'pipe':'ignore',fd?.fd??'ignore','pipe']});
 // Provider/database errors can include private details. Retain no raw stderr in console.
 let errorText='';child.stderr.on('data',b=>{if(errorText.length<32768)errorText+=b.toString();});
 const exited=new Promise((resolve,reject)=>{child.once('error',()=>reject(Error('PostgreSQL client could not start')));child.once('exit',c=>c===0?resolve():reject(Error('PostgreSQL backup/restore client failed'+(errorText.includes('schema \"public\" already exists')?': public schema already exists':errorText.includes('extension')?': extension error':errorText.includes('unrecognized option')?': unsupported client option':errorText.includes('authentication failed')?': authentication failure':'')+'.')));});
 try{const streamed=input?pipeline(createReadStream(input),child.stdin).catch(()=>{}):Promise.resolve();await exited;await streamed;}finally{await fd?.close();}
}
try{
 if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required');
 const url=new URL(process.env.DATABASE_URL);db=new pg.Client({connectionString:url.href});await db.connect();await db.query("set timezone to 'UTC'");
 if(mode==='backup'){
  if(process.argv.length!==3)throw Error('Backup has no arguments; it writes a new private file under backups/.');
  await mkdir('backups',{recursive:true,mode:0o700});
  const file=path.resolve('backups',new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8)+'.dump');
  await db.query('begin isolation level repeatable read read only');
  const snapshot=(await db.query('select pg_export_snapshot() snapshot')).rows[0].snapshot;
  const tables=await tableDigests(db);
  await command(clientTool('pg_dump',url),['--format=custom','--schema=public','--no-owner','--no-acl','--dbname='+decodeURIComponent(url.pathname.slice(1)),'--snapshot='+snapshot],{output:file});
  await db.query('commit');
  const manifest={schemaVersion:1,scope:'public operational schema',createdAt:new Date().toISOString(),sha256:await hashFile(file),tables};
  await writeFile(file+'.json',JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log('Private consistent backup: '+file);console.log('Manifest: '+file+'.json');console.log('Includes database attachments. Excludes test schemas, repository/vault files and environment secrets.');
 }else{
  const file=process.argv[3];if(!file||process.argv.length!==4)throw Error('Specify the dump file produced by db:backup.');
  phase='read manifest';const manifest=JSON.parse(await readFile(file+'.json','utf8'));
  if(manifest.schemaVersion!==1||manifest.scope!=='public operational schema'||!manifest.tables||!Object.keys(manifest.tables).length)throw Error('Unsupported backup manifest.');
  if(manifest.sha256!==await hashFile(file))throw Error('Backup SHA256 mismatch; restore was not attempted.');
  if(!(await stat(file)).size)throw Error('Backup is empty.');
  const name='research_restore_'+Date.now()+'_'+randomUUID().replaceAll('-','').slice(0,8);
  phase='create isolated database';await db.query('create database '+ident(name));
  const target=new URL(url);target.pathname='/'+name;
  phase='connect isolated database';restored=new pg.Client({connectionString:target.href});await restored.connect();
  phase='initialize extensions';await restored.query('create extension if not exists pgcrypto');
  phase='prepare archive list';const tool=clientTool('pg_restore',url),work=await mkdtemp(path.join(tmpdir(),'research-restore-'));
  const originalList=path.join(work,'original.list'),restoreList=path.join(work,'restore.list');
  await command(tool,['--list'],{input:file,output:originalList});
  // A newly created PostgreSQL database already has public. Keep it and restore
  // every contained function/table/index/trigger; omit ONLY its CREATE SCHEMA entry.
  const list=(await readFile(originalList,'utf8')).split('\n').filter(line=>!/^\d+;\s+\d+\s+\d+\s+SCHEMA\s+-\s+public\s/.test(line)).join('\n');
  await writeFile(restoreList,list,{flag:'wx',mode:0o600});let listPath=restoreList;
  if(tool.container){listPath='/tmp/research-restore-'+randomUUID()+'.list';try{execFileSync('docker',['cp',restoreList,tool.container+':'+listPath],{stdio:'ignore'});}catch{throw Error('PostgreSQL client archive-list transfer failed.');}}
  phase='restore archive';await command(tool,['--exit-on-error','--single-transaction','--no-owner','--no-acl','--use-list='+listPath,'--dbname='+name],{input:file});
  phase='compare restored data';await restored.query("set timezone to 'UTC'");const actual=await tableDigests(restored);
  if(JSON.stringify(actual)!==JSON.stringify(manifest.tables))throw Error('Restored table/content digests differ from the source snapshot.');
  const invalid=(await restored.query("select count(*)::int n from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' and not convalidated")).rows[0].n;
  if(invalid)throw Error('Restore contains unvalidated constraints.');
  console.log('PASS restore verification: '+Object.keys(actual).length+' public tables, identical row/content digests, validated constraints.');
  console.log('Retained isolated restore database: '+name);console.log('Working database untouched. No automatic deletion.');
 }
}catch(e){const safe=/^(DATABASE_URL|Use PG_|PostgreSQL Docker|Docker PostgreSQL|PostgreSQL client|PostgreSQL backup|Backup |Restored |Restore |Specify |Unsupported |Backup has)/.test(e.message??'');console.error('Stage: '+phase+(e.code?' · code '+e.code:''));console.error(safe?e.message:'Backup/restore failed. Inspect local database/client configuration; private details are not logged.');process.exitCode=1;}
finally{await restored?.end();await db?.end();}
