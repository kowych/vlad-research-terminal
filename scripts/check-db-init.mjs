import '../tests/_support/database-test.mjs';
// CI/bootstrap ONLY: explicit local *_test database, no existing user tables.
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import pg from 'pg';
import {checkEnvironment} from './check-environment.mjs';
const env=checkEnvironment(process.env);
const value=env.TEST_DATABASE_URL;
const db=new pg.Pool({connectionString:value});
try{
 if((await db.query("select count(*)::int n from pg_tables where schemaname='public'")).rows[0].n)throw Error('Test database must be empty; nothing was overwritten.');
 await db.query(await readFile('database/schema.sql','utf8'));
 await db.query(await readFile('database/seed.sql','utf8'));
 await new Promise((resolve,reject)=>{const child=spawn(env.FX_TRACKER_PYTHON||'.venv/bin/python',['ingestion/market_catalog.py'],{env,stdio:'inherit'});child.on('error',reject);child.on('exit',c=>c===0?resolve():reject(Error('Test catalog deployment failed')));});
 console.log('Empty dedicated test database initialized.');
}finally{await db.end();}
