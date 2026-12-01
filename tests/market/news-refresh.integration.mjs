import '../_support/database-test.mjs';
import assert from 'node:assert/strict';

import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const root=process.cwd();
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error('Database required');
const schema='news_refresh_accept_'+randomUUID().replaceAll('-',''),admin=new pg.Pool({connectionString:url});
await admin.query('create schema '+schema);
const pool=new pg.Pool({connectionString:url,options:'-c search_path='+schema});globalThis.macroPool=pool;
const work=await fs.mkdtemp(path.join(tmpdir(),'news-refresh-'));await fs.mkdir(path.join(work,'scripts'));await fs.mkdir(path.join(work,'ingestion'));
await fs.copyFile(path.join(root,'scripts/news-worker.mjs'),path.join(work,'scripts/news-worker.mjs'));await fs.symlink(path.join(root,'node_modules'),path.join(work,'node_modules'));
await fs.writeFile(path.join(work,'package.json'),'{}');
for(const file of ['scripts/server-module-loader.mjs','lib/news/feed-health.server.ts','lib/database.ts']){await fs.mkdir(path.dirname(path.join(work,file)),{recursive:true});await fs.copyFile(path.join(root,file),path.join(work,file));}
const target=new URL(url);target.searchParams.set('options','-c search_path='+schema);target.search=target.search.replaceAll('+','%20');
const env={DATABASE_URL:process.env.DATABASE_URL,FX_TRACKER_PYTHON:process.env.FX_TRACKER_PYTHON,FX_TRACKER_REFRESH_ENABLED:process.env.FX_TRACKER_REFRESH_ENABLED,OWNER_ORIGIN:process.env.OWNER_ORIGIN,OWNER_PASSWORD_HASH:process.env.OWNER_PASSWORD_HASH,RESEARCH_DAILY_MANUAL:process.env.RESEARCH_DAILY_MANUAL};
process.env.OWNER_ORIGIN='http://localhost:3000';process.env.OWNER_PASSWORD_HASH='scrypt$'+'a'.repeat(32)+'$'+'b'.repeat(128);process.env.RESEARCH_DAILY_MANUAL='1';
process.env.DATABASE_URL=target.href;process.env.FX_TRACKER_PYTHON=path.join(root,'.venv/bin/python');process.env.FX_TRACKER_REFRESH_ENABLED='1';
await fs.writeFile(path.join(work,'ingestion/run_news_pipeline.py'),`import os,time
from pathlib import Path
import psycopg
base=Path(__file__).resolve().parent.parent
mode=(base/'mode.txt').read_text()
with (base/'calls.txt').open('a') as f:f.write('cycle\\n')
time.sleep(.3)
if mode=='failure':raise SystemExit(1)
with psycopg.connect(os.environ['DATABASE_URL']) as db:
 if mode=='partial':db.execute("update news_feeds set last_attempt_at=clock_timestamp(),last_error='fixture-timeout',next_check_at=now()+interval '1 hour'")
 else:db.execute("update news_feeds set last_attempt_at=clock_timestamp(),last_success_at=clock_timestamp(),last_http_status=200,failure_count=0,last_error=null,next_check_at=now()+interval '1 hour'")
`);
let checks=0;const check=label=>{checks++;console.log('PASS '+label);};
try{
 for(const table of ['sources','news_feeds','ingestion_runs','owner_sessions'])await pool.query(`create table ${table}(like public.${table} including all)`);
 await pool.query(await fs.readFile(path.join(root,'database/migrations/047_news_refresh.sql'),'utf8'));
 await pool.query("insert into sources(slug,name,tier,source_type,base_url) values('fixture','Fixture',1,'news','https://example.com')");
 await pool.query("insert into news_feeds(source_id,name,feed_url,content_policy) select id,'Fixture','https://example.com/rss','metadata_only' from sources");
 process.chdir(work);
 const refresh=await import(moduleUrl(new URL('../../lib/news/refresh.server.ts',import.meta.url)));
 const route=await import(moduleUrl(new URL('../../app/api/news/refresh/route.ts',import.meta.url)));
 const mode=async(value)=>fs.writeFile(path.join(work,'mode.txt'),value);
 const state=async()=>(await pool.query('select to_jsonb(t) payload from news_refresh_state t')).rows[0].payload;
 const before=await state();
 assert.equal('startNewsRefresh' in refresh,false,'No exported standalone queue/worker launcher remains');
 const read=await route.GET();assert.equal(read.status,200);const status=await read.json();assert.equal(status.enabled,false);assert.equal(status.refreshPath,'/daily');assert.deepEqual(await state(),before);check('legacy status GET remains read-only and advertises Daily only');
 const token=randomBytes(32).toString('base64url'),digest=s=>createHash('sha256').update(s).digest('hex');
 await pool.query("insert into owner_sessions(token_hash,credential_hash,expires_at) values($1,$2,now()+interval '1 hour')",[digest(token),digest(process.env.OWNER_PASSWORD_HASH)]);
 for(const [headers,expected]of [
  [{origin:process.env.OWNER_ORIGIN},403],
  [{origin:process.env.OWNER_ORIGIN,authorization:'Bearer localhost-cannot-authorize'},403],
  [{origin:'https://foreign.example',cookie:'mr_owner='+token},403],
  [{origin:process.env.OWNER_ORIGIN,cookie:'mr_owner='+token},410]
 ]){const response=await route.POST(new Request('http://localhost:3000/api/news/refresh',{method:'POST',headers}));assert.equal(response.status,expected);if(expected===410)assert.equal((await response.json()).refreshPath,'/daily');}
 assert.deepEqual(await state(),before);await assert.rejects(fs.stat(path.join(work,'calls.txt')),/ENOENT/);check('owner, guest, token and cross-origin POST never queue or start a news worker');
 let summary;const worker=async()=>{const child=spawn(process.execPath,[path.join(work,'scripts/news-worker.mjs'),'--once'],{cwd:work,env:process.env,stdio:['ignore','pipe','ignore']});let out='';child.stdout.on('data',b=>out+=b);return new Promise((ok,no)=>{child.once('error',no);child.once('exit',code=>{summary=JSON.parse(out.trim().split('\n').at(-1));ok(code);});});};
 await mode('success');assert.equal(await worker(),0);assert.equal(summary.pipelineCompleted,true);assert.equal((await fs.readFile(path.join(work,'calls.txt'),'utf8')).trim(),'cycle');const lastGood=(await pool.query('select last_success_at from news_feeds')).rows[0].last_success_at;assert(lastGood);assert.deepEqual(await state(),before);check('existing managed news worker still runs a fixture stage without a standalone job');
 await mode('partial');assert.equal(await worker(),0);assert.equal(summary.pipelineCompleted,true);assert.equal(summary.failed,1);assert.match(summary.blocked[0],/fixture-timeout/);check('partial acquisition is distinct from completed classification/publication');
 await mode('failure');assert.equal(await worker(),1);assert.equal(summary.pipelineCompleted,false);assert.deepEqual((await pool.query('select last_success_at from news_feeds')).rows[0].last_success_at,lastGood);check('internal fixture failure retains the last successful source check');
 const locker=new pg.Client({connectionString:target.href});await locker.connect();await locker.query("select pg_advisory_lock(hashtextextended('news-pipeline',0))");
 try{const calls=await fs.readFile(path.join(work,'calls.txt'),'utf8');assert.equal(await worker(),0);assert.equal(summary.pipelineCompleted,false);assert.equal(summary.reason,'news-pipeline-already-running');assert.equal(await fs.readFile(path.join(work,'calls.txt'),'utf8'),calls);check('existing internal news-pipeline lock still prevents overlap');}finally{await locker.end();}
 await pool.query("update news_refresh_state set status='queued',updated_at=now()-interval '11 minutes'");assert.equal((await refresh.newsRefreshState()).status,'failed');assert.equal((await pool.query('select status from news_refresh_state')).rows[0].status,'queued');check('historical abandoned state is projected without a GET write');
 console.log(`PASS ${checks} news entrypoint/internal-worker cases; fixture providers only; retained ${schema} and ${work}`);
}finally{
 process.chdir(root);for(const [key,value] of Object.entries(env)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 await pool.end();delete globalThis.macroPool;await admin.end();
}
