import '../_support/database-test.mjs';
// Isolated PostgreSQL source-generation + real thread/cache acceptance. No providers/models.
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import pg from 'pg';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const original=process.env.DATABASE_URL,schema='daily_read_accept_'+randomUUID().replaceAll('-',''),admin=new pg.Pool({connectionString:original}),url=new URL(original);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;process.env.AUTO_DATA_REFRESH_ENABLED='0';
const db=new pg.Pool({connectionString:url.href});
try{
 await admin.query('create schema '+schema);
 for(const table of ['market_input_revisions','market_bar_revisions','market_interval_bar_revisions','observations','macro_series_refresh_state','macro_official_release_checks','calendar_source_snapshots','calendar_result_source_snapshots','calendar_event_revisions','calendar_refresh_state','calendar_release_period_evidence','news_context_versions','daily_pair_research_runs','daily_pair_research_withdrawals','instrument_context_versions','macro_context_versions'])await db.query(`create table ${table} (like public.${table} including all)`);
 const {dailySourceKey,readDailySnapshot}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-read.server.ts',import.meta.url)));
 const startKey=(await dailySourceKey()).key;
 const first=await Promise.all([readDailySnapshot(),readDailySnapshot()]);assert.equal(first.filter(r=>r.cache==='miss').length,1);assert.deepEqual(first[0].snapshot,first[1].snapshot);
 const cached=await readDailySnapshot();assert.equal(cached.cache,'hit');assert.equal(cached.snapshot.observedAt,first[0].snapshot.observedAt);
 await db.query("insert into observations(source_series_id,period_start,value,as_of_date) values($1,'2026-10-01',1,'2026-10-22')",[randomUUID()]);assert.notEqual((await dailySourceKey()).key,startKey);
 const changed=await readDailySnapshot();assert.equal(changed.cache,'miss');assert.notEqual(changed.snapshot.observedAt,cached.snapshot.observedAt);
 const before=(await dailySourceKey()).key;await db.query("insert into daily_pair_research_withdrawals(run_id,pair_id,reason) values($1,'eur-usd','fixture withdrawal')",[randomUUID()]);assert.notEqual((await dailySourceKey()).key,before);
 const healthy=globalThis.macroPool;globalThis.macroPool={async query(){throw Error('fixture database offline');}};try{await assert.rejects(readDailySnapshot(),/fixture database offline/);}finally{globalThis.macroPool=healthy;}
 // This task is allowed to retain only ordinary context versions in the fixture.
 assert.equal((await db.query('select count(*)::int n from daily_pair_research_runs')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from market_input_revisions')).rows[0].n,0);
 console.log('PASS Daily cache SQL/thread: coalesced cold read, identical warm snapshot, macro/withdrawal invalidation, no source/model acquisition. Retained '+schema);
}finally{await db.end();await admin.end();await globalThis.macroPool?.end();process.env.DATABASE_URL=original;}
