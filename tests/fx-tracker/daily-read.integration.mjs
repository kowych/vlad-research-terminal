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
 s.pairResearch['eur-usd'].analysis.scope='price-only';
 s.pairResearch['eur-usd'].analysis.limitations=[{en:'Council RSS unavailable (HTTP 403); no clearance.',ru:'Council RSS недоступен (HTTP 403); риск не исключён.',evidenceIds:['limits:eur-usd'],private:'DO_NOT_PUBLISH'}];
 const displayNow=new Date().toISOString(),future=new Date(Date.parse(displayNow)+2*86400000).toISOString();
 s.dailyRisk['eur-usd']={rules:'daily-news-data-v4',assessedAt:s.observedAt,until:future,flatAt:future,state:'skip',reasons:['red-news'],events:[{occurrenceId:'future-rate',revisionId:'future-rate-r1',currency:'USD',title:'Federal Funds Rate',scheduledAt:future,ambiguous:false}],eventCount:1,snapshotAt:s.observedAt,calendarStatus:'current'};
 const {visibleDailyRisk}=await import(moduleUrl(new URL('../../lib/market/daily-risk.ts',import.meta.url)));
 await publication.saveDailyAttempt(full);await publication.saveDailyDisplay(s,full);
 // Display completion is read-only metadata tied to its producing job, even
 // when a later attempt fails or is still running. No historical status rewrite.
 const producer=randomUUID();
 await db.query("insert into fx_tracker_refresh_jobs(id,status,phase,created_at,updated_at,finished_at) select $1,'succeeded','daily-full:succeeded',generated_at-interval '1 minute',generated_at+interval '1 minute',generated_at+interval '1 minute' from fx_tracker_cache where key='daily:manual:display'",[producer]);
 assert.deepEqual((await publication.readDailyUpdateState()).display,{observedAt:s.observedAt,status:'complete'});
 await publication.saveDailyAttempt({...full,jobId:producer});await db.query("update fx_tracker_refresh_jobs set status='running',phase='daily-full:public-snapshot' where id=$1",[producer]);
 assert.equal((await publication.readDailyUpdateState()).display.status,'complete','Separate public snapshot preparation must not make the saved Daily result incomplete');
 await publication.saveDailyAttempt(full);
 await db.query("update fx_tracker_refresh_jobs set status='partial' where id=$1",[producer]);
 assert.equal((await publication.readDailyUpdateState()).display.status,'incomplete');
 await db.query("update fx_tracker_refresh_jobs set status='succeeded' where id=$1",[producer]);
 const later={...full,jobId:randomUUID(),startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),status:'failed',stages:{news:{status:'failed',reason:'Fixture feed unavailable'}}};
 await db.query("insert into fx_tracker_refresh_jobs(id,status,phase,created_at,updated_at,finished_at) select $1,'failed','daily-full:failed',generated_at+interval '1 second',clock_timestamp(),clock_timestamp() from fx_tracker_cache where key='daily:manual:display'",[later.jobId]);
 await publication.saveDailyAttempt(later);
 assert.equal((await publication.readDailyUpdateState()).attempt.status,'failed');assert.equal((await publication.readDailyUpdateState()).display.status,'complete');
 await db.query("insert into fx_tracker_refresh_jobs(id,status,phase,created_at,updated_at) select $1,'running','daily-full:news',generated_at+interval '2 seconds',clock_timestamp() from fx_tracker_cache where key='daily:manual:display'",[randomUUID()]);
 const working=await publication.readDailyUpdateState();assert.equal(working.attempt.status,'running');assert.equal(working.display.status,'complete');
 await db.query('delete from fx_tracker_refresh_jobs');await publication.saveDailyAttempt(full);
 assert.equal((await publication.readDailyUpdateState()).display.status,null,'Do not fabricate completion for an unassociated retained snapshot');
 const before=(await db.query('select key,payload,generated_at from fx_tracker_cache order by key')).rows;
 for(let i=0;i<3;i++){
  const page=await reader.readDailySnapshotForPage();assert.equal(page.cache,'saved');assert.equal(page.revalidating,false);assert.equal(page.snapshot.observedAt,s.observedAt);assert.equal(page.snapshot.pairResearch['eur-usd'].current,false);assert.equal(page.snapshot.pairResearch['eur-usd'].analysis.priceBias,'long');assert.equal(page.snapshot.pairResearch['eur-usd'].analysis.scope,'price-only','Saved review scope survives SQL/public DTO/read');assert.match(page.snapshot.pairResearch['eur-usd'].analysis.limitations[0].en,/Council RSS unavailable/);assert.equal(page.snapshot.pairResearch['eur-usd'].analysis.limitations[0].private,undefined);assert(!JSON.stringify(page).includes('DO_NOT_PUBLISH'));assert(!JSON.stringify(page).includes('932.17'));
  assert.equal(page.snapshot.dailyRisk['eur-usd'].state,'skip','Original Context risk is retained');assert.equal(page.snapshot.dailyRisk['eur-usd'].events[0].scheduledAt,future);
  assert.notEqual(visibleDailyRisk(page.snapshot.dailyRisk['eur-usd'],displayNow).state,'skip','Saved future event is not a Daily veto today');
 }
 assert.deepEqual((await db.query('select key,payload,generated_at from fx_tracker_cache order by key')).rows,before,'GET does not write or renew saved state');
 assert.equal((await db.query('select count(*)::int n from instrument_context_versions')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from fx_tracker_refresh_jobs')).rows[0].n,0);assert.equal(globalThis.researchDailyThread,undefined);
 const failed={...full,jobId:randomUUID(),status:'partial',finishedAt:'2026-10-22T09:05:00Z',stages:{monetary:{status:'partial',reason:'AI budget exhausted'}}};await publication.saveDailyAttempt(failed);await publication.saveDailyDisplay(s,failed);
 const state=await publication.readDailyUpdateState();assert.equal(state.lastSuccessfulAt,full.finishedAt);assert.equal(state.attempt.status,'partial');assert.equal(state.attempt.stages.monetary.reason,'AI budget exhausted');
 await db.query("insert into fx_tracker_refresh_jobs(status,phase) values('failed','daily-full:worker-start-failed')");
 const crash=await publication.readDailyUpdateState();assert.equal(crash.lastSuccessfulAt,full.finishedAt);assert.equal(crash.attempt.status,'failed');assert.match(crash.attempt.stages.publication.reason,/Worker unavailable/);
 await db.query("insert into daily_pair_research_withdrawals(run_id,pair_id,reason) values($1,'eur-usd','fixture withdrawal')",[s.pairResearch['eur-usd'].runId]);assert.equal((await reader.readDailySnapshot()).snapshot.pairResearch['eur-usd'],undefined);
 // Exercise the retained fallback itself, including malformed newer packets,
 // withdrawals and known-at boundaries. Large packet-only evidence stays in SQL.
 const {readRetainedDailySnapshot}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-retained.server.ts',import.meta.url)));
 const {CONTEXT_RULE_VERSION,CONTEXT_HORIZON}=await import(moduleUrl(new URL('../../lib/market/context-contract.ts',import.meta.url)));
 const at=new Date(),stamp=h=>new Date(+at+h*3600000).toISOString(),contextId=randomUUID();
 await db.query("insert into instrument_context_versions(id,fingerprint,horizon,rule_version,as_of,published_at,manifest,payload) values($1,$2,$3,$4,$5,$6,'{}',$7)",[contextId,randomUUID().replaceAll('-','').repeat(2),CONTEXT_HORIZON,CONTEXT_RULE_VERSION,stamp(-3),stamp(-2),{snapshot:s,analysis:s.assessment,priceLocation:s.priceLocation,dailyRisk:s.dailyRisk}]);
 const ids=Object.keys(s.pairResearch),base=randomUUID(),newer=randomUUID(),withdrawn=randomUUID();
 async function insertRun(id,pairs,accepted,finished){await db.query("insert into daily_pair_research_runs(id,context_id,fingerprint,status,packet,prompts,model,accepted,finished_at) values($1,$2,$3,'reviewed',$4,'{}','fixture',$5,$6)",[id,contextId,id.replaceAll('-','').repeat(2),{cutoff:finished,horizon:'20-sessions',pairs,archive:'PACKET_ONLY_NOT_TRANSFERRED'.repeat(5000)},JSON.stringify(accepted),finished]);}
 const pairs=ids.map(id=>({id,entry:'wait',missing:['fixture']})),analyses=ids.map(id=>s.pairResearch[id].analysis);
 await insertRun(base,pairs,analyses,stamp(-2));
 await insertRun(newer,[{id:'gbp-usd',entry:'ready',missing:[]}],[s.pairResearch['gbp-usd'].analysis],stamp(-1));
 await insertRun(randomUUID(),[],[s.pairResearch['eur-usd'].analysis],stamp(-.5));
 await insertRun(withdrawn,pairs,[s.pairResearch['eur-usd'].analysis],stamp(-.25));
 await db.query("insert into daily_pair_research_withdrawals(run_id,pair_id,reason,created_at) values($1,'eur-usd','fixture withdrawal',$2)",[withdrawn,stamp(-.1)]);
 await insertRun(randomUUID(),pairs,analyses,stamp(1));
 const retained=await readRetainedDailySnapshot(at,(sql,args)=>db.query(sql,args));
 assert.equal(retained.pairResearch['eur-usd'].runId,base);assert.equal(retained.pairResearch['usd-jpy'].runId,base);assert.equal(retained.pairResearch['gbp-usd'].runId,newer);assert.equal(retained.pairResearch['gbp-usd'].entry,'ready');assert.equal(retained.pairResearch['gbp-usd'].current,false);assert(!JSON.stringify(retained).includes('PACKET_ONLY_NOT_TRANSFERRED'));
 const historical=await readRetainedDailySnapshot(new Date(stamp(-1.5)),(sql,args)=>db.query(sql,args));assert.equal(historical.pairResearch['gbp-usd'].runId,base);
 console.log('PASS manual saved Daily SQL: no GET producer/jobs/writes; allowlist; dated expired analysis retained; withdrawal; independent full-success/partial-attempt persistence. Retained '+schema);
}finally{await db.end();await admin.end();await globalThis.macroPool?.end();process.env.DATABASE_URL=original;}
