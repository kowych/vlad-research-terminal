// Isolated retained SQL fixture; no providers or model calls.
import assert from 'node:assert/strict';import pg from 'pg';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';import {randomUUID} from 'node:crypto';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const schema='monetary_accept_'+randomUUID().replaceAll('-',''),base=new pg.Pool({connectionString:process.env.DATABASE_URL}),u=new URL(process.env.DATABASE_URL);u.searchParams.set('options','-c search_path='+schema+',public');u.search=u.search.replaceAll('+','%20');const db=new pg.Pool({connectionString:u.href});
try{
 await base.query('create schema '+schema);
 for(const t of ['countries','sources','indicators','source_series','observations','macro_series_refresh_state','macro_dataset_snapshots'])await db.query(`create table ${t} (like public.${t} including all)`);
 await db.query("insert into countries(iso2,iso3,name,currency_code) values('US','USA','US','USD'),('GB','GBR','GB','GBP'),('NZ','NZL','NZ','NZD'),('JP','JPN','JP','JPY'),('AU','AUS','AU','AUD'),('CA','CAN','CA','CAD')");
 for(const file of ['050_shared_economies.sql','051_fundamental_ranking.sql','056_bis_policy_history.sql','057_fundamental_agent_responses.sql'])await db.query(await readFile('database/migrations/'+file,'utf8'));
 await db.query("insert into sources(slug,name,tier,source_type,base_url) values('ecb-data-portal','ECB',1,'official','https://data.ecb.europa.eu')");
 const countries=['US','GB','NZ','JP','AU','CA'];
 for(const [i,code] of [...countries,'EUR'].entries()){
  const euro=code==='EUR',source=euro?'ecb-data-portal':'bis-policy-rates';
  await db.query('begin');
  const sid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,(select id from countries where iso2=$1),$2,'percent per annum','daily' from sources s,indicators i where s.slug=$3 and i.slug='policy-benchmark-rate' returning id",[code,euro?'FM.B.U2.EUR.4F.KR.DFR.LEV':'D.'+code,source])).rows[0].id;
  await db.query("insert into economy_source_series(source_series_id,economy_id) select $1,id from economies where slug=$2 on conflict do nothing",[sid,euro?'euro-area':code.toLowerCase()]);await db.query('commit');
  await db.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at) values($1,$2,'updated','2026-10-16T11:00:00Z')",[sid,source+':'+code]);
  const snapshot=(await db.query("insert into macro_dataset_snapshots(dataset_key,source_url,content_hash,payload,known_at) values($1,'https://example.com',$2,'{}','2026-10-15') returning id",[source+':'+code,String(i).repeat(64)])).rows[0].id;
  for(const [j,date] of ['2026-10-16','2026-04-16','2025-10-16'].entries())await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) values($1,$2,$2,$3,'2026-10-15','2026-10-15',$4)",[sid,date,1+i*.5-j*.25,JSON.stringify({snapshotIds:[snapshot]})]);
 }
 const api=await import(moduleUrl(new URL('../../lib/research/monetary-support.server.ts',import.meta.url))),at=new Date('2026-10-16T12:00:00Z');
 const c=await db.connect();try{
  await c.query('begin isolation level repeatable read read only');const p=await api.collectMonetaryPacket(c,at);assert.deepEqual(p.issues,[]);assert.equal(p.rows.length,7);assert.ok(p.rows.every(r=>r.evidence.length===3&&r.score>=0&&r.score<=10));assert.equal(p.calculations.medianRate,2.5);await c.query('commit');
  const run=(await db.query("insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,'monetary-support-v1',$3) returning id",[p.cutoff,api.monetaryHash(p),p])).rows[0].id;
  const payload={kind:'monetary-support',methodHash:p.methodHash,fingerprint:p.fingerprint,rows:p.rows};
  await db.query("insert into fundamental_ranking_publications(run_id,content_hash,payload,published_at) values($1,$2,$3,'2026-10-16T12:00:00Z')",[run,api.monetaryHash(payload),payload]);
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).rows.length,7);
  const sid=(await db.query("select ss.id from source_series ss join countries c on c.id=ss.country_id where c.iso2='US'")).rows[0].id;
  await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at,raw_payload) values($1,'2026-10-16',999,'2026-10-17','2026-10-17','{}')",[sid]);
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).rows.length,7); // Future-known revision cannot invalidate or enter the packet.
  await db.query("update macro_series_refresh_state set status='failed' where source_series_id=$1",[sid]);assert.equal((await api.readMonetaryBoardFromClient(c,at)).status,'pending');
  await db.query("update macro_series_refresh_state set status='updated',checked_at='2026-10-17T13:00:00Z'");
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).status,'pending','Future checks cannot establish historical freshness');
  assert.equal((await api.readMonetaryBoardFromClient(c,new Date('2026-10-17T13:00:00Z'))).status,'pending');
  const id=randomUUID();await db.query("insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation) values($1,$2,'analyst',$3,'{\"invalid\":true}','{}')",[run,id,'a'.repeat(64)]);
  await assert.rejects(db.query("update fundamental_agent_responses set payload='{}' where context_id=$1",[id]),/immutable/);
  console.log('PASS monetary SQL: seven original histories, host medians, reviewed publication, future revisions, failed freshness, expiry and immutable rejected agent output. Retained '+schema);
 }finally{c.release();}
}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
