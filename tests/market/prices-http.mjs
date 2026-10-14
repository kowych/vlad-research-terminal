// Explicit local read-only acceptance; compares API/consumers against published Daily.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import pg from 'pg';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const origin=process.env.MARKET_TEST_ORIGIN;
if(!origin||!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))throw Error('MARKET_TEST_ORIGIN must be a local preview');
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
async function read(path){const r=await fetch(origin+path);assert.equal(r.status,200,path);return r.json();}
try{
 const daily=await read('/api/fx-tracker');
 const count=async()=> (await db.query('select count(*)::text as n from instrument_context_versions')).rows[0].n;
 const before=await count();
 const responses=await Promise.all(Array.from({length:4},()=>fetch(origin+'/api/market/prices')));
 for(const r of responses){assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const quotes=await r.json();
  assert.equal('assessment' in quotes,false);assert.equal('calendar' in quotes,false);
  for(const card of daily.assessment.cards){const p=quotes.prices[card.instrumentId];assert.equal(p.price,card.latest.c);assert.equal(p.date,card.latest.date);assert.equal('bars' in p,false);assert.ok(p.inputRevisionIds.length>0);}
 }
 assert.equal((await fetch(origin+'/positions')).status,200);
 assert.equal((await fetch(origin+'/api/macro/gb')).status,200);
 assert.equal(await count(),before,'Quote reads, Positions and Macro must not publish context versions');
 console.log('Market HTTP acceptance passed: exact Daily parity, compact response, concurrent reads, no version writes by price consumers.');
}finally{await db.end();}
