// CI/bootstrap ONLY: explicit local *_test database, no existing user tables.
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import pg from 'pg';
const value=process.env.TEST_DATABASE_URL;
if(!value)throw Error('TEST_DATABASE_URL required');
const url=new URL(value),name=url.pathname.slice(1);
if(!['localhost','127.0.0.1'].includes(url.hostname)||!/^research_test(?:_[a-z0-9]+)?$/.test(name))throw Error('Bootstrap only accepts a local research_test database.');
const db=new pg.Pool({connectionString:value});
try{
 if((await db.query("select count(*)::int n from pg_tables where schemaname='public'")).rows[0].n)throw Error('Test database must be empty; nothing was overwritten.');
 await db.query(await readFile('database/schema.sql','utf8'));
 await db.query(await readFile('database/seed.sql','utf8'));
 await new Promise((resolve,reject)=>{const child=spawn(process.env.FX_TRACKER_PYTHON||'.venv/bin/python',['ingestion/market_catalog.py'],{env:{...process.env,DATABASE_URL:value},stdio:'inherit'});child.on('error',reject);child.on('exit',c=>c===0?resolve():reject(Error('Test catalog deployment failed')));});
 console.log('Empty dedicated test database initialized.');
}finally{await db.end();}
