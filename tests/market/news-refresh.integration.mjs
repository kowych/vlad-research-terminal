import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const root=process.cwd();createRequire(import.meta.url)('@next/env').loadEnvConfig(root,false,{info(){},error(){}});
const url=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;if(!url)throw Error('Database required');
const schema='news_refresh_accept_'+randomUUID().replaceAll('-',''),admin=new pg.Pool({connectionString:url});
await admin.query('create schema '+schema);
const pool=new pg.Pool({connectionString:url,options:'-c search_path='+schema});globalThis.macroPool=pool;
const work=await fs.mkdtemp(path.join(tmpdir(),'news-refresh-'));await fs.mkdir(path.join(work,'scripts'));await fs.mkdir(path.join(work,'ingestion'));
await fs.copyFile(path.join(root,'scripts/news-worker.mjs'),path.join(work,'scripts/news-worker.mjs'));await fs.symlink(path.join(root,'node_modules'),path.join(work,'node_modules'));
await fs.writeFile(path.join(work,'package.json'),'{}');
const target=new URL(url);target.searchParams.set('options','-c search_path='+schema);target.search=target.search.replaceAll('+','%20');
const env={DATABASE_URL:process.env.DATABASE_URL,FX_TRACKER_PYTHON:process.env.FX_TRACKER_PYTHON,FX_TRACKER_REFRESH_ENABLED:process.env.FX_TRACKER_REFRESH_ENABLED};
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
 else:db.execute("update news_feeds set last_attempt_at=clock_timestamp(),last_success_at=clock_timestamp(),last_error=null,next_check_at=now()+interval '1 hour'")
`);
let checks=0;const check=label=>{checks++;console.log('PASS '+label);};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 for(const table of ['sources','news_feeds'])await pool.query(`create table ${table}(like public.${table} including all)`);
 await pool.query(await fs.readFile(path.join(root,'database/migrations/047_news_refresh.sql'),'utf8'));
 await pool.query("insert into sources(slug,name,tier,source_type,base_url) values('fixture','Fixture',1,'news','https://example.com')");
 await pool.query("insert into news_feeds(source_id,name,feed_url,content_policy) select id,'Fixture','https://example.com/rss','metadata_only' from sources");
 process.chdir(work);
 const refresh=await import(moduleUrl(new URL('../../lib/news/refresh.server.ts',import.meta.url)));
 const route=await import(moduleUrl(new URL('../../app/api/news/refresh/route.ts',import.meta.url)));
 const due=async()=>{await pool.query("update news_refresh_state set next_allowed_at='epoch';update news_feeds set next_check_at='epoch'");};
 const mode=async(value)=>fs.writeFile(path.join(work,'mode.txt'),value);
 async function done(id){for(let i=0;i<100;i++){const state=await refresh.newsRefreshState();if(state.jobId===id&&!['queued','running'].includes(state.status))return state;await wait(100);}throw Error('Fixture job timed out');}
 const before=(await pool.query('select to_jsonb(t) payload from news_refresh_state t')).rows[0].payload;
 await refresh.newsRefreshState();assert.equal((await route.GET()).status,200);assert.deepEqual((await pool.query('select to_jsonb(t) payload from news_refresh_state t')).rows[0].payload,before);check('status GET reads without queueing or mutating');
 const forbidden=await route.POST(new Request('http://localhost:3000/api/news/refresh',{method:'POST',headers:{origin:'https://example.com'}}));assert.equal(forbidden.status,403);check('cross-origin acquisition is denied');
 await mode('success');const requests=await Promise.all([refresh.startNewsRefresh(),refresh.startNewsRefresh()]);assert.equal(requests.filter(r=>r.created).length,1);assert.equal(requests[0].jobId,requests[1].jobId);const result=await done(requests[0].jobId);assert.equal(result.status,'completed');assert.equal(result.result.checked,1);assert.equal(result.result.failed,0);check('concurrent starts share one persisted job and fixture cycle');
 const calls=await fs.readFile(path.join(work,'calls.txt'),'utf8');assert.equal(calls.trim(),'cycle');assert.equal((await refresh.startNewsRefresh()).created,false);assert.equal(await fs.readFile(path.join(work,'calls.txt'),'utf8'),calls);check('source cooldown suppresses duplicate provider cycles');
 const lastGood=(await pool.query('select last_success_at from news_feeds')).rows[0].last_success_at;
 await due();await mode('partial');const partial=await done((await refresh.startNewsRefresh()).jobId);assert.equal(partial.status,'partial');assert.equal(partial.result.failed,1);assert.deepEqual((await pool.query('select last_success_at from news_feeds')).rows[0].last_success_at,lastGood);check('partial feed failure retains the last successful check');
 await due();await mode('failure');assert.equal((await done((await refresh.startNewsRefresh()).jobId)).status,'failed');assert.deepEqual((await pool.query('select last_success_at from news_feeds')).rows[0].last_success_at,lastGood);check('pipeline failure preserves previous source success');
 await due();process.env.FX_TRACKER_PYTHON=path.join(work,'missing-python');assert.equal((await done((await refresh.startNewsRefresh()).jobId)).status,'failed');check('missing runtime finishes visibly without losing data');process.env.FX_TRACKER_PYTHON=path.join(root,'.venv/bin/python');
 const locker=new pg.Client({connectionString:target.href});await locker.connect();await locker.query("select pg_advisory_lock(hashtextextended('news-pipeline',0))");
 try{await due();await mode('success');const blocked=await done((await refresh.startNewsRefresh()).jobId);assert.equal(blocked.errorCode,'cycle-already-running');assert.equal(blocked.status,'partial');check('existing CLI cycle prevents overlapping UI collection');}finally{await locker.end();}
 await pool.query("update news_refresh_state set status='queued',updated_at=now()-interval '11 minutes'");assert.equal((await refresh.newsRefreshState()).status,'failed');assert.equal((await pool.query('select status from news_refresh_state')).rows[0].status,'queued');check('abandoned job is reported without a GET write');
 await pool.query("update news_refresh_state set status='idle';update news_feeds set active=false");assert.equal((await refresh.startNewsRefresh()).created,false);assert.equal((await refresh.newsRefreshState()).cooling,true);check('empty source universe cannot create a false successful refresh');
 console.log(`PASS ${checks} news refresh cases; fixture providers only; retained ${schema} and ${work}`);
}finally{
 process.chdir(root);for(const [key,value] of Object.entries(env)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 await pool.end();delete globalThis.macroPool;await admin.end();
}
