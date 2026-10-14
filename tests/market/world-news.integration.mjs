import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {randomUUID} from 'node:crypto';import pg from 'pg';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const url=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;if(!url)throw Error('Database required');
const schema='world_news_accept_'+randomUUID().replaceAll('-',''),admin=new pg.Pool({connectionString:url});
await admin.query('create schema '+schema);
const pool=new pg.Pool({connectionString:url,options:'-c search_path='+schema});globalThis.macroPool=pool;
try{
 await pool.query(`create table sources(id text primary key,name text,source_type text);create table raw_documents(id text primary key,source_id text,original_url text,source_published_at timestamptz,retrieved_at timestamptz);create table news_articles(id text primary key,raw_document_id text,headline text,summary text,published_at timestamptz,normalized_at timestamptz,review_status text);create table news_item_revisions(id text primary key,article_id text,headline text,summary text,original_url text,published_at timestamptz,known_at timestamptz,date_quality text);insert into sources values('s','BBC','news');`);
 for(const [id,title,date] of [['a','Student protests spread in France','2026-10-06T10:00:00Z'],['b','School protesters clash with police in France','2026-10-07T10:00:00Z'],['c','Students protest in London','2026-10-06T09:00:00Z'],['future','France protests tomorrow','2026-10-08T10:00:00Z'],['unknown','France school protesters','2026-10-07T09:00:00Z']]){
  await pool.query('insert into raw_documents values($1,\'s\',$2,$3,$4)',[id,'https://example.com/'+id,id==='unknown'?null:date,'2026-10-06T08:00:00Z']);
  await pool.query('insert into news_articles values($1,$1,$2,\'Mutable future summary\',$3,\'2026-10-06T08:00:00Z\',\'unreviewed\')',[id,title,date]);
  await pool.query('insert into news_item_revisions values($1,$1,$2,null,$3,$4,\'2026-10-06T08:00:00Z\',\'publisher\')',[id,title,'https://example.com/'+id,id==='unknown'?null:date]);
 }
 await pool.query("insert into news_item_revisions values('future-revision','a','Later France budget revision','Later facts','https://example.com/a','2026-10-08T10:00:00Z','2026-10-08T10:00:00Z','publisher')");
 await pool.query("insert into sources values('o','OFAC','official'); insert into raw_documents values('license','o','https://ofac.treasury.gov/fixture','2026-10-07T09:00:00Z','2026-10-07T10:00:00Z'); insert into news_articles values('license','license','Diesel license',null,'2026-10-07T09:00:00Z','2026-10-07T10:00:00Z','approved')");
 await pool.query("insert into sources values('i','IEA','international'); insert into raw_documents values('international','i','https://www.iea.org/fixture','2026-10-07T09:00:00Z','2026-10-07T10:00:00Z'); insert into news_articles values('international','international','Energy supply review',null,'2026-10-07T09:00:00Z','2026-10-07T10:00:00Z','approved')");
 const {readWorldNews,mentionedCountries}=await import(moduleUrl(new URL('../../lib/news/world.server.ts',import.meta.url)));
 const before=(await pool.query('select count(*)::int n from news_item_revisions')).rows[0].n;
 const read=await readWorldNews({country:'FR',asOf:'2026-10-07T12:00:00Z'});assert.equal(read.topics.length,1);const reports=read.topics[0].articles;assert.equal(reports.length,3);assert.ok(reports.every(a=>a.summary===null));assert.equal(reports.find(a=>a.id==='unknown').publishedAt,null);assert.ok(!reports.some(a=>a.id==='future'));assert.match(reports.find(a=>a.id==='a').title,/Student protests/);assert.deepEqual(mentionedCountries('French students in Paris'),['FR']);assert.deepEqual(mentionedCountries('USUAL school timetable'),[]);
 const search=await readWorldNews({search:'London',asOf:'2026-10-07T12:00:00Z'});assert.equal(search.topics.length,1);assert.equal(search.topics[0].articles[0].id,'c');
 const international=await readWorldNews({search:'Energy supply',asOf:'2026-10-07T12:00:00Z'});assert.equal(international.topics[0].articles[0].id,'international');
 const official=await readWorldNews({search:'Diesel',asOf:'2026-10-07T12:00:00Z'});assert.equal(official.topics[0].articles[0].id,'license');
 await assert.rejects(readWorldNews({country:'ZZ'}));await assert.rejects(readWorldNews({period:'invalid'}));assert.equal((await pool.query('select count(*)::int n from news_item_revisions')).rows[0].n,before);
 console.log('PASS World saved-revision/country/search/unknown-date/future-cutoff/topic/read-only acceptance in '+schema);
}finally{await pool.end();delete globalThis.macroPool;await admin.end();}
