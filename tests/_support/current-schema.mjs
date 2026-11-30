import './database-test.mjs';
import {readFile,readdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import pg from 'pg';

// schema.sql already contains migrations through066. Keep that baseline intact.
const bootstrapThrough=66;
export async function initializeCurrentSchema(client,connectionString){
 const {rows:[target]}=await client.query('select current_schema() schema');
 const {rows:[state]}=await client.query('select count(*)::int n from pg_tables where schemaname=$1',[target.schema]);
 if(state.n)throw Error('Test schema must be empty; nothing was overwritten.');
 await client.query(await readFile('database/schema.sql','utf8'));
 await client.query(await readFile('database/seed.sql','utf8'));
 const migrations=(await readdir('database/migrations')).filter(name=>/^\d{3}_.+\.sql$/.test(name)&&Number(name.slice(0,3))>bootstrapThrough).sort();
 for(const file of migrations)await client.query(await readFile(path.join('database/migrations',file),'utf8'));
 await new Promise((resolve,reject)=>{
  const code="import sys,runpy;sys.path.insert(0,'tests/_support');from test_database import install;install();runpy.run_path('ingestion/market_catalog.py',run_name='__main__')";
  const child=spawn(process.env.FX_TRACKER_PYTHON||'.venv/bin/python',['-B','-c',code],{
   env:{...process.env,DATABASE_URL:connectionString,RESEARCH_TEST_ISOLATED:'1'},stdio:['ignore','ignore','pipe']});
  child.stderr.resume();child.once('error',()=>reject(Error('Test catalog deployment unavailable')));
  child.once('exit',code=>code===0?resolve():reject(Error('Test catalog deployment failed')));
 });
 return migrations;
}

export async function createCurrentTestDatabase(){
 const schema='market_http_'+randomUUID().replaceAll('-','');
 const url=new URL(process.env.TEST_DATABASE_URL);
 url.searchParams.set('options','-c search_path='+schema+',public');
 url.search=url.search.replaceAll('+','%20');
 const admin=new pg.Client({connectionString:process.env.TEST_DATABASE_URL});
 const pool=new pg.Pool({connectionString:url.href});
 await admin.connect();
 try{
  await admin.query('create schema '+schema);
  const client=await pool.connect();
  try{await initializeCurrentSchema(client,url.href);}finally{client.release();}
 }catch(error){await pool.end();throw error;}finally{await admin.end();}
 return {schema,url:url.href,pool,close:()=>pool.end()};
}
