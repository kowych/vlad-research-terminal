// Immutable original observations, revision cutoffs and no writes; isolated retained schema.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFile} from 'node:fs/promises';import {randomUUID} from 'node:crypto';import pg from 'pg';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const schema='history_accept_'+randomUUID().replaceAll('-',''),base=new pg.Pool({connectionString:process.env.DATABASE_URL});const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;const db=new pg.Pool({connectionString:url.href});
try{
 await base.query('create schema '+schema);
 for(const table of ['countries','sources','indicators','source_series','observations'])await db.query(`create table ${table} (like public.${table} including all)`);
 await db.query("insert into countries(iso2,iso3,name,currency_code) values('JP','JPN','Fixture JP','JPY')");await db.query("insert into sources(slug,name,tier,source_type,base_url) values('fixture','Fixture',1,'official','https://example.com')");await db.query("insert into indicators(slug,name,category,unit,frequency) values('cpi','CPI','inflation','index','monthly')");
 const sid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id) select s.id,i.id,c.id,'fixture-cpi' from sources s,indicators i,countries c returning id")).rows[0].id;
 await db.query(await readFile('database/migrations/050_shared_economies.sql','utf8'));await db.query("update economies set created_at='2020-01-01'");
 const point=async(period,end,value,vintage,known,published=null,unit='index')=>(await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,published_at,raw_payload) values($1,$2,$3,$4,$5,$6,$7,$8) returning id",[sid,period,end,value,vintage,known,published,JSON.stringify({unit})])).rows[0].id;
 await point('2023-09-01','2023-09-30','90','2023-10-01','2026-10-14');
 const older=await point('2025-02-01','2025-02-28','100','2026-10-01','2026-10-14');
 const revision=await point('2025-02-01','2025-02-28','101','2026-10-16','2026-10-16T08:00:00Z',null,'index, explicit native base');
 await point('2025-02-01','2025-02-28','999','2026-10-17','2026-10-17');
 const recent=await point('2026-08-01','2026-08-31','105','2026-09-01','2026-10-14');
 await point('2026-09-01','2026-09-30','9999','2026-10-01','2026-10-14','2026-10-17');
 await point('2026-07-01','2026-07-31','8888','2026-10-17','2026-10-14');
 await point('2026-10-01',null,'7777','2026-10-01','2026-10-14');
 const annualSid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,frequency) select s.id,i.id,c.id,'fixture-yearly','annual' from sources s,indicators i,countries c where s.slug='fixture' and i.slug='cpi' and c.iso2='JP' returning id")).rows[0].id;
 await db.query("insert into economy_source_series(source_series_id,economy_id) select $1,id from economies where slug='jp' on conflict do nothing",[annualSid]);
 const annual=(await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at) values($1,'2025-01-01',150,'2026-10-01','2026-10-14') returning id",[annualSid])).rows[0].id;
 const digest=async()=>(await db.query("select md5(string_agg(to_jsonb(o)::text,'|' order by id)) d from observations o")).rows[0].d,before=await digest();
 const {readEconomyHistory}=await import(moduleUrl(new URL('../../lib/research/economy-history.server.ts',import.meta.url)));
 const at=new Date('2026-10-16T12:00:00Z'),read=await readEconomyHistory('jp',36,at);
 assert.deepEqual(read.series[0].points.map(p=>p.id),[revision,recent]);assert.equal(read.series[0].points[0].unit,'index, explicit native base');assert.equal(read.series[0].points[0].unitBasis,'observation-payload');assert.equal(read.basis,'latest-known-vintage');assert.equal(read.assessmentUse,'not-yet-bound');
 assert.deepEqual((await readEconomyHistory('jp',12,at)).series[0].points.map(p=>p.id),[recent]);assert.deepEqual((await readEconomyHistory('jp',12,at)).series.find(s=>s.seriesId===annualSid).points.map(p=>p.id),[annual]);assert.equal((await readEconomyHistory('jp',36,new Date('2026-10-15T12:00:00Z'))).series[0].points[0].id,older);
 assert.equal((await readEconomyHistory('jp',36,new Date('2026-10-13T12:00:00Z'))).series[0].points.length,0);assert.equal(await readEconomyHistory('../jp'),null);assert.equal(await readEconomyHistory('unknown'),null);
 const historyApi=await import(moduleUrl(new URL('../../lib/research/economy-history.server.ts',import.meta.url)));
 const hc=await db.connect();try{assert.deepEqual((await historyApi.readEconomyHistoryFromClient(hc,'jp',36,at,[])).series,[]);assert.deepEqual((await historyApi.readEconomyHistoryFromClient(hc,'jp',36,at,[sid])).series.map(s=>s.seriesId),[sid]);}finally{hc.release();}
 const {GET}=await import(moduleUrl(new URL('../../app/api/macro/economies/[economy]/history/route.ts',import.meta.url)));
 const response=async(q,economy='jp')=>GET(new Request('http://localhost/api/macro/economies/'+economy+'/history'+q),{params:Promise.resolve({economy})});
 for(const query of ['?months=48','?months=12&months=24','?cutoff=2025-01-01','?months=12.0'])assert.equal((await response(query)).status,400);
 assert.equal((await response('?months=36','unknown')).status,404);assert.equal((await response('?months=36')).status,200);
 assert.equal(await digest(),before);console.log('PASS history: windows, immutable revisions, publication/known/vintage cutoff, partial-period withholding, native units, strict API and read-only access. Retained schema: '+schema);
}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
