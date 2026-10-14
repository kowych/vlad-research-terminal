// Isolated minimal observation store; exact same server publication/reads used by the app.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {randomUUID} from 'node:crypto';import {readFileSync} from 'node:fs';import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const base=new pg.Pool({connectionString:process.env.DATABASE_URL});const schema='macro_accept_'+randomUUID().replaceAll('-','');await base.query('create schema '+schema);
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href});
try{
 await db.query('create table countries(id uuid primary key,iso2 text);create table sources(id uuid primary key,slug text,source_type text);create table indicators(id uuid primary key,slug text,unit text,frequency text);create table source_series(id uuid primary key,country_id uuid,source_id uuid,indicator_id uuid,external_id text,unit text,frequency text);create table observations(id uuid primary key,source_series_id uuid,period_start date,period_end date,value numeric,as_of_date date,published_at timestamptz,ingested_at timestamptz)');
 await db.query(readFileSync('database/migrations/040_macro_context_versions.sql','utf8'));
 const country=randomUUID(),source=randomUUID();await db.query("insert into countries values($1,'US');",[country]);await db.query("insert into sources values($1,'fred','official')",[source]);
 const now=new Date(),latestMonth=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1));
 const months=n=>{const d=new Date(latestMonth);d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);};
 const today=now.toISOString().slice(0,10),rateOld=new Date(now.getTime()-90*86400000).toISOString().slice(0,10);
 for(const [key,external,unit,freq,values] of [['core-cpi','CPILFESL','index','monthly',[[months(0),120],[months(-12),100],[months(-3),117],[months(-15),100]]],['unemployment-rate','UNRATE','percent','monthly',[[months(0),5],[months(-3),4.6]]],['policy-rate','DFF','percent','daily',[[today,4],[rateOld,4.5]]]]){
  const indicator=randomUUID(),series=randomUUID();await db.query('insert into indicators values($1,$2,$3,$4)',[indicator,key,unit,freq]);await db.query('insert into source_series values($1,$2,$3,$4,$5,$6,$7)',[series,country,source,indicator,external,unit,freq]);
  for(const [date,value] of values)await db.query("insert into observations values($1,$2,$3,null,$4,$5,null,clock_timestamp()-interval '1 second')",[randomUUID(),series,date,value,today]);
 }
 const server=await import(moduleUrl(new URL('../../lib/market/macro-regime.server.ts',import.meta.url)));
 const computed=await server.computeUsMacro();assert.equal(computed.status,'available');assert.equal((await db.query('select count(*)::int n from macro_context_versions')).rows[0].n,0);
 // Use the database clock for fixture cutoffs, avoiding host/DB sub-millisecond skew.
 const publish=async()=>server.publishUsMacro(new Date((await db.query("select clock_timestamp()-interval '5 milliseconds' captured_at")).rows[0].captured_at));
 const first=await publish();assert.equal(await publish(),first);const saved=await server.readMacroVersion('US',first);assert.equal(await server.readMacroVersion('GB',first),null);const old=JSON.stringify(saved);
 assert.equal((await server.readMacroVersions(new Date(now.getTime()-60000))).length,0);
 await assert.rejects(db.query("update macro_context_versions set rule_version='tampered'"),/immutable/);
 const latest=(await db.query("select o.* from observations o join source_series s on s.id=o.source_series_id where s.external_id='UNRATE' order by period_start desc limit 1")).rows[0];
 await db.query("insert into observations values($1,$2,$3,null,4.0,$4,null,clock_timestamp()-interval '0.1 second')",[randomUUID(),latest.source_series_id,latest.period_start,today]);
 const second=await publish();assert.notEqual(first,second);assert.equal(JSON.stringify(await server.readMacroVersion('US',first)),old);assert.equal((await server.macroVersionHistory('US')).length,2);
 console.log('Macro acceptance passed: read-only compute, explicit idempotent publication, exact version replay, as-of availability, revision isolation and immutable evidence. Retained schema: '+schema);
}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
