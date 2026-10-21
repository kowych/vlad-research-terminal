// Retained isolated schema. No source calls or production writes.
import assert from 'node:assert/strict';
import pg from 'pg';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const schema='ois_accept_'+randomUUID().replaceAll('-',''),base=new pg.Pool({connectionString:process.env.DATABASE_URL});
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');const pool=new pg.Pool({connectionString:url.href});
try{
 await base.query('create schema '+schema);
 for(const t of ['countries','sources','indicators','source_series','economies','economy_source_series','observations','macro_series_refresh_state','macro_dataset_snapshots','news_context_versions'])await pool.query(`create table ${t} (like public.${t} including all)`);
 const migration=await readFile('database/migrations/059_ois_zero_rates.sql','utf8');await pool.query(migration);await pool.query(migration);
 assert.equal((await pool.query("select count(*)::int n from indicators where slug='ois-zero-rate'")).rows[0].n,1);
 const country=(await pool.query("insert into countries(iso2,iso3,name,currency_code) values('GB','GBR','Britain','GBP') returning id")).rows[0].id;
 const economy=(await pool.query("insert into economies(slug,name,kind,country_id,currency_code,created_at) values('gb','Britain','country',$1,'GBP','2026-01-01') returning id",[country])).rows[0].id;
 await pool.query("insert into sources(slug,name,tier,source_type,base_url) values('bank-of-england','BoE',1,'official','https://www.bankofengland.co.uk')");
 const {rateExpectationsMethod:m}=await import(moduleUrl(new URL('../../lib/research/rate-expectations.ts',import.meta.url)));
 const c=await pool.connect();try{
 const ids=[];
 for(const month of m.tenorMonths){
  const sid=(await c.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,$1,$2,$3,'daily' from sources s,indicators i where s.slug='bank-of-england' and i.slug='ois-zero-rate' returning id",[country,`BOE:OIS:SPOT:${month}M`,m.inputUnit])).rows[0].id;ids.push({month,sid});
  await c.query("insert into economy_source_series(source_series_id,economy_id) values($1,$2)",[sid,economy]);
  await c.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at) values($1,'boe:sonia-ois','updated','2026-10-20T09:00:00Z')",[sid]);
  for(let i=0;i<30;i++){const d=new Date('2026-09-21T00:00:00Z');d.setUTCDate(d.getUTCDate()+i);const date=d.toISOString().slice(0,10),metadata={method:m.sourceContract,marketDate:date,benchmark:'SONIA',curve:'OIS zero',tenorMonths:month,compounding:'continuous',dayCount:'ACT/365F',curveContentHash:i.toString(16).padStart(64,'0')};await c.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) values($1,$2,$2,4,'2026-10-20','2026-10-20T09:00:00Z',$3)",[sid,date,{unit:m.inputUnit,snapshotIds:[randomUUID()],sourceMetadata:metadata}]);}
 }
 const at=new Date('2026-10-20T10:00:00Z'),{readRateExpectationsFromClient:read}=await import(moduleUrl(new URL('../../lib/research/rate-expectations.server.ts',import.meta.url)));
 const before=(await c.query('select id,value,raw_payload from observations order by id')).rows,board=await read(c,at);assert.equal(board.gbp.status,'calculated');assert.equal(board.gbp.changes.length,2);assert.ok(board.gbp.changes.every(c=>c.sameWindowBp!==null));assert.equal(board.scoreUse,true);
 const {readEconomyProfileFromClient}=await import(moduleUrl(new URL('../../lib/market/economies.server.ts',import.meta.url))),profile=await readEconomyProfileFromClient(c,'gb',at);assert.equal(profile.facts.length,7);assert.ok(board.gbp.evidenceIds.every(id=>profile.facts.some(f=>f.observationId===id)));
 assert.deepEqual((await c.query('select id,value,raw_payload from observations order by id')).rows,before,'Read-only arithmetic does not rewrite sources');
 const six=ids.find(r=>r.month===6).sid;
 const revised=async(sid,value,hash,known='2026-10-20T09:30:00Z')=>c.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,revision_no,raw_payload) select source_series_id,period_start,period_end,$2,'2026-10-20',$4,revision_no+1,jsonb_set(raw_payload,'{sourceMetadata,curveContentHash}',to_jsonb($3::text)) from observations where source_series_id=$1 and period_start='2026-10-20' order by ingested_at desc limit 1",[sid,value,hash,known]);
 await revised(six,4.25,'f'.repeat(64));assert.ok((await read(c,at)).gbp.issues.includes('mixed-curve-revisions'));
 for(const {month,sid} of ids)if(month!==6)await revised(sid,4,'f'.repeat(64));
 const corrected=await read(c,at);assert.equal(corrected.gbp.status,'calculated');assert.notEqual(corrected.gbp.forwardPercent,board.gbp.forwardPercent);
 await revised(six,999,'e'.repeat(64),'2026-10-21T09:00:00Z');assert.deepEqual((await read(c,at)).gbp,corrected.gbp,'Future-known revision excluded');
 await c.query("update macro_series_refresh_state set status='failed' where source_series_id=$1",[six]);assert.equal((await read(c,at)).gbp.status,'blocked');
 assert.deepEqual((await c.query('select id,value,raw_payload from observations where id=any($1::uuid[]) order by id',[before.map(r=>r.id)])).rows,before,'All original revisions remain');
 const dfMigration=await readFile('database/migrations/060_eurex_overnight_discounts.sql','utf8');await c.query(dfMigration);await c.query(dfMigration);
 const {rateExpectationsDiscountMethod:dm}=await import(moduleUrl(new URL('../../lib/research/rate-expectations.ts',import.meta.url)));
 for(const [currency,def] of Object.entries(dm.curves)){
  let countryId=null;
  if(currency!=='EUR')countryId=(await c.query('insert into countries(iso2,iso3,name,currency_code) values($1,$2,$3,$4) returning id',[currency==='USD'?'US':'JP',currency==='USD'?'USA':'JPN',currency,currency])).rows[0].id;
  const eid=(await c.query("insert into economies(slug,name,kind,country_id,currency_code) values($1,$2,$3,$4,$2) returning id",[def.economy,currency,currency==='EUR'?'currency-union':'country',countryId])).rows[0].id;
  for(const n of dm.offsetDays){
   const sid=(await c.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,$1,$2,'discount factor','daily' from sources s,indicators i where s.slug='eurex-clearing' and i.slug='ois-discount-factor' returning id",[countryId,`EUREX:${def.curve}:S:${n}D`])).rows[0].id;
   await c.query('insert into economy_source_series(source_series_id,economy_id) values($1,$2)',[sid,eid]);
   await c.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at) values($1,'eurex:overnight-discounts','updated','2026-10-20T09:00:00Z')",[sid]);
   const metadata={method:dm.sourceContract,marketDate:'2026-10-20',curve:def.curve,benchmark:def.benchmark,offsetDays:n,valueType:'S',valuationTimestamp:'2026-10-20 23:59:00',fileSha256:'a'.repeat(64),curveContentHash:'a'.repeat(64)};
   await c.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) values($1,'2026-10-20','2026-10-20',$2,'2026-10-20','2026-10-20T09:00:00Z',$3)",[sid,Math.exp(-.04*n/365),{unit:'discount factor',snapshotIds:[randomUUID()],sourceMetadata:metadata}]);
  }
 }
 const all=await read(c,at);for(const currency of ['USD','EUR','JPY']){assert.equal(all.currencies[currency].status,'calculated');assert.ok(Math.abs(all.currencies[currency].forwardPercent-400*Math.expm1(.01))<1e-9);assert.ok(all.currencies[currency].changes.every(x=>x.sameWindowBp===null));}
 assert.equal(all.gbp.status,'blocked','GBP failure cannot hide valid other curves');
 await c.query("update macro_series_refresh_state set status='failed' where source_series_id in(select ss.id from source_series ss join economy_source_series x on x.source_series_id=ss.id join economies e on e.id=x.economy_id where e.slug='jp')");
 const failed=await read(c,at);assert.equal(failed.currencies.JPY.status,'blocked');assert.equal(failed.currencies.USD.status,'calculated');assert.equal(failed.currencies.EUR.status,'calculated');
 console.log('PASS OIS SQL: idempotent identity migration; Macro/research observation parity; zero-write reads; coherent curve revisions; future cutoffs; failed sources. Retained '+schema);
 }finally{c.release();}
}finally{await pool.end();await base.end();await globalThis.macroPool?.end();}
