import '../_support/database-test.mjs';
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import pg from 'pg';import {moduleUrl} from '../../scripts/server-module-loader.mjs';import {manualFixture} from './manual-fixture.mjs';
const original=process.env.DATABASE_URL,schema='daily_read_accept_'+randomUUID().replaceAll('-',''),admin=new pg.Pool({connectionString:original}),url=new URL(original);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href});
try{
 await admin.query('create schema '+schema);
 for(const table of ['fx_tracker_cache','fx_tracker_refresh_jobs','daily_pair_research_runs','daily_pair_research_withdrawals','instrument_context_versions'])await db.query(`create table ${table} (like public.${table} including all)`);
 const reader=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-read.server.ts',import.meta.url))),publication=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-publication.server.ts',import.meta.url)));
 await assert.rejects(reader.readDailySnapshot(),/No saved/);assert.equal(globalThis.researchDailyThread,undefined);
 const s=manualFixture(),full={jobId:randomUUID(),startedAt:'2026-10-22T08:00:00Z',finishedAt:'2026-10-22T08:05:00Z',status:'succeeded',stages:{pairs:{status:'rejected'}}};
 await publication.saveDailyAttempt(full);await publication.saveDailyDisplay(s,full);
 const before=(await db.query('select key,payload,generated_at from fx_tracker_cache order by key')).rows;
 for(let i=0;i<3;i++){
  const page=await reader.readDailySnapshotForPage();assert.equal(page.cache,'saved');assert.equal(page.revalidating,false);assert.equal(page.snapshot.observedAt,s.observedAt);assert.equal(page.snapshot.pairResearch['eur-usd'].current,false);assert.equal(page.snapshot.pairResearch['eur-usd'].analysis.priceBias,'long');assert(!JSON.stringify(page).includes('DO_NOT_PUBLISH'));assert(!JSON.stringify(page).includes('932.17'));
 }
 assert.deepEqual((await db.query('select key,payload,generated_at from fx_tracker_cache order by key')).rows,before,'GET does not write or renew saved state');
 assert.equal((await db.query('select count(*)::int n from instrument_context_versions')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from fx_tracker_refresh_jobs')).rows[0].n,0);assert.equal(globalThis.researchDailyThread,undefined);
 const failed={...full,jobId:randomUUID(),status:'partial',finishedAt:'2026-10-22T09:05:00Z',stages:{monetary:{status:'partial',reason:'AI budget exhausted'}}};await publication.saveDailyAttempt(failed);await publication.saveDailyDisplay(s,failed);
 const state=await publication.readDailyUpdateState();assert.equal(state.lastSuccessfulAt,full.finishedAt);assert.equal(state.attempt.status,'partial');assert.equal(state.attempt.stages.monetary.reason,'AI budget exhausted');
 await db.query("insert into fx_tracker_refresh_jobs(status,phase) values('failed','daily-full:worker-start-failed')");
 const crash=await publication.readDailyUpdateState();assert.equal(crash.lastSuccessfulAt,full.finishedAt);assert.equal(crash.attempt.status,'failed');assert.match(crash.attempt.stages.publication.reason,/Worker unavailable/);
 await db.query("insert into daily_pair_research_withdrawals(run_id,pair_id,reason) values($1,'eur-usd','fixture withdrawal')",[s.pairResearch['eur-usd'].runId]);assert.equal((await reader.readDailySnapshot()).snapshot.pairResearch['eur-usd'],undefined);
 console.log('PASS manual saved Daily SQL: no GET producer/jobs/writes; allowlist; dated expired analysis retained; withdrawal; independent full-success/partial-attempt persistence. Retained '+schema);
}finally{await db.end();await admin.end();await globalThis.macroPool?.end();process.env.DATABASE_URL=original;}
