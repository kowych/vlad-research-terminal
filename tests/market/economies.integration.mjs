// Retained isolated schema. No public facts, contexts or Positions are written.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const base = new pg.Pool({connectionString:process.env.DATABASE_URL});
const schema = 'economy_accept_'+randomUUID().replaceAll('-','');
const url = new URL(process.env.DATABASE_URL);
url.searchParams.set('options','-c search_path='+schema+',public');
url.search=url.search.replaceAll('+','%20');
process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href});
try {
  await base.query('create schema '+schema);
  for(const table of ['countries','sources','indicators','source_series','observations','macro_series_refresh_state','news_context_versions']) {
    await db.query(`create table ${table} (like public.${table} including all)`);
  }
  await db.query("insert into countries(iso2,iso3,name,currency_code) values('US','USA','US','USD'),('FR','FRA','FR','EUR'),('DE','DEU','DE','EUR'),('IT','ITA','IT','EUR'),('ES','ESP','ES','EUR')");
  await db.query("insert into sources(slug,name,tier,source_type,base_url) values('fixture','Fixture',1,'official','https://example.com')");
  await db.query("insert into indicators(slug,name,category,unit,frequency) values('core-cpi','Core CPI','inflation','percent','monthly')");
  const insertSeries=async(country,key)=>(await db.query(`insert into source_series(country_id,source_id,indicator_id,external_id)
    select c.id,s.id,i.id,$2 from sources s cross join indicators i left join countries c on c.iso2=$1 returning id`,[country,key])).rows[0].id;
  const oldId=await insertSeries('FR','national');
  const original=(await db.query('select to_jsonb(s) row from source_series s where id=$1',[oldId])).rows[0].row;
  const migration=await readFile('database/migrations/050_shared_economies.sql','utf8');
  await db.query(migration);
  await db.query(migration);
  assert.deepEqual((await db.query('select to_jsonb(s) row from source_series s where id=$1',[oldId])).rows[0].row,original);
  assert.equal((await db.query('select count(*)::int n from countries where active')).rows[0].n,5);
  assert.equal((await db.query("select count(*)::int n from economy_country_memberships where valid_from<='2025-12-31'")).rows[0].n,20);
  assert.equal((await db.query('select count(*)::int n from economy_country_memberships')).rows[0].n,21);
  const euro=(await db.query("select id from economies where slug='euro-area'")).rows[0].id;
  const client=await db.connect();
  let aggregate;
  try {
    await client.query('begin');
    aggregate=(await client.query("insert into source_series(country_id,source_id,indicator_id,external_id) select null,s.id,i.id,'aggregate:EA21' from sources s,indicators i where i.slug='core-cpi' returning id")).rows[0].id;
    await client.query("insert into economy_source_series(source_series_id,economy_id,definition) values($1,$2,'{\"geography\":\"EA21\"}')",[aggregate,euro]);
    await client.query('commit');
    await client.query('begin');
    await client.query("insert into source_series(country_id,source_id,indicator_id,external_id) select null,s.id,i.id,'orphan' from sources s,indicators i where i.slug='core-cpi'");
    await assert.rejects(client.query('commit'),/economy scope/);
    await client.query('rollback');
  } finally {client.release();}
  await assert.rejects(db.query('update economy_source_series set economy_id=$1 where source_series_id=$2',[euro,oldId]),/reassigned/);
  const known=(await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at) values($1,'2026-09-01',2.5,'2026-10-01',clock_timestamp()-interval '1 second') returning id",[aggregate])).rows[0].id;
  await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at) values($1,'2026-09-01',99,'2026-10-15',clock_timestamp()+interval '1 day')",[aggregate]);
  const {readEconomyProfile}=await import(moduleUrl(new URL('../../lib/market/economies.server.ts',import.meta.url)));
  const before=(await db.query('select count(*)::int n from observations')).rows[0].n;
  const profile=await readEconomyProfile('euro-area');
  assert.equal(profile.kind,'currency-union');
  assert.equal(profile.currency,'EUR');
  assert.equal(profile.href,'/macro/economies/euro-area');
  assert.equal(profile.members.length,21);
  assert.equal(profile.facts.length,1);
  assert.equal(profile.facts[0].observationId,known);
  assert.equal(profile.facts[0].value,'2.5');
  assert.equal(profile.releaseReadiness,'not-verified');
  assert.equal(profile.interpretation,null);
  const national=await readEconomyProfile('fr');
  assert.equal(national.facts[0].seriesId,oldId);
  assert.equal(national.facts.length,1);
  assert.equal(await readEconomyProfile('../US'),null);
  assert.equal((await db.query('select count(*)::int n from observations')).rows[0].n,before);
  const at=new Date(),released=new Date(at.getTime()-60000).toISOString();
  const revised=(await db.query(`insert into observations(source_series_id,period_start,value,as_of_date,ingested_at,published_at,raw_payload)
   values($1,'2026-09-01',3.1,$2,$3,$4,'{"unit":"native percent, SA","sourceMetadata":{"publicationPrecision":"minute"}}') returning id`,[aggregate,at.toISOString().slice(0,10),at.toISOString(),released])).rows[0].id;
  const updated=await readEconomyProfile('euro-area',at),fact=updated.facts[0];
  assert.equal(fact.observationId,revised);assert.equal(fact.unit,'native percent, SA');
  assert.equal(fact.lineage.retainedVersions,2);assert.equal(fact.lineage.distinctValues,2);
  assert.equal(fact.lineage.firstObservation.id,known);assert.equal(Date.parse(fact.lineage.firstSameValueAvailableAt),at.getTime());
  const {sourceTiming}=await import(moduleUrl(new URL('../../lib/research/source-provenance.ts',import.meta.url)));
  assert.equal(sourceTiming(fact).selectedVersionDelaySeconds,60);assert.equal(sourceTiming(fact).firstObservationDelaySeconds,null);
  const prior=await readEconomyProfile('euro-area',new Date(at.getTime()-1));
  assert.equal(prior.facts[0].observationId,known);assert.equal(prior.facts[0].lineage.retainedVersions,1);
  assert.equal(prior.facts[0].lineage.distinctValues,1);
  await db.query("insert into macro_dataset_snapshots(dataset_key,source_url,content_hash,payload) values('fixture','https://example.com','hash','{}')");
  await assert.rejects(db.query("update macro_dataset_snapshots set content_hash='changed'"),/immutable/);
  console.log('PASS shared economy identities,21/20members,idempotent migration,preserved national series,scope constraints,read-only/as-of profiles. Retained schema: '+schema);
} finally {
  await db.end();await base.end();await globalThis.macroPool?.end();
}
