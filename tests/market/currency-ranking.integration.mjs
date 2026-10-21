// Isolated retained schema; public facts/Positions/news/calendar remain unchanged.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const base=new pg.Pool({connectionString:process.env.DATABASE_URL});
const schema='ranking_accept_'+randomUUID().replaceAll('-',''),url=new URL(process.env.DATABASE_URL);
url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href});
try {
 await base.query('create schema '+schema);
 for(const table of ['countries','sources','indicators','source_series','observations','macro_series_refresh_state','news_context_versions','economies','economy_source_series','economy_country_memberships','calendar_event_revisions','calendar_release_period_evidence','calendar_refresh_state','news_item_revisions'])await db.query(`create table ${table} (like public.${table} including all)`);
 const identities=JSON.parse(await readFile('data/currency-economies.json','utf8')).economies;
 for(const e of identities.filter(e=>e.slug!=='euro-area')){
  const iso3={us:'USA',gb:'GBR',nz:'NZL',jp:'JPN',au:'AUS',ca:'CAN'}[e.slug];
  await db.query('insert into countries(iso2,iso3,name,currency_code) values($1,$2,$3,$4)',[e.slug.toUpperCase(),iso3,e.name,e.currency]);
 }

 await db.query("insert into economies(slug,name,kind,currency_code,country_id) select lower(iso2),name,'country',currency_code,id from countries");
 await db.query("insert into economies(slug,name,kind,currency_code) values('euro-area','Euro area','currency-union','EUR')");
 const migration=await readFile('database/migrations/051_fundamental_ranking.sql','utf8');await db.query(migration);await db.query(migration);
 const api=await import(moduleUrl(new URL('../../lib/research/currency-ranking.server.ts',import.meta.url)));
 const core=await import(moduleUrl(new URL('../../lib/research/currency-ranking.ts',import.meta.url)));
 const before=(await db.query('select count(*)::int n from fundamental_assessment_runs')).rows[0].n;
 const board=await api.readRankingBoard();assert.equal(board.ratings.length,0);assert.equal(board.pending.length,7);assert.deepEqual(board.pending.map(p=>p.economy),core.rubric.universe);assert.ok(board.pending.every(p=>p.issues.length));
 assert.equal((await db.query('select count(*)::int n from fundamental_assessment_runs')).rows[0].n,before);
 for(const slug of ['gb','nz','jp','au','ca']){
  const issues=board.pending.find(p=>p.economy===slug).issues;
  assert.ok(issues.some(i=>i.code==='source-contract-gap'));
  assert.equal(issues.some(i=>i.code==='missing-series'&&i.detail.includes('EA21')),false);
 }
 // Typed calculations must bind the same known-then observations as the packet.
 const {externalContracts}=await import(moduleUrl(new URL('../../lib/research/external-position.ts',import.meta.url)));
 await db.query("insert into sources(slug,name,tier,source_type,base_url) values('statcan','Fixture StatCan',1,'official','https://example.com')");
 const periods=['2025-07-01','2025-10-01','2026-01-01','2026-04-01'],ends=['2025-09-30','2025-12-31','2026-03-31','2026-06-30'];
 const ids=[];let gdpId;
 for(const [role,d] of Object.entries(externalContracts.ca).filter(([k])=>['gdp','account','position'].includes(k))){
  await db.query("insert into indicators(slug,name,category,unit,frequency) values($1,$1,'growth',$2,'quarterly') on conflict do nothing",[d.indicator,d.unit]);
  const sid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,c.id,$1,$2,'quarterly' from sources s,indicators i,countries c where s.slug='statcan' and i.slug=$3 and c.iso2='CA' returning id",[d.external,d.unit,d.indicator])).rows[0].id;
  await db.query("insert into economy_source_series(source_series_id,economy_id) select $1,id from economies where slug='ca'",[sid]);if(role==='gdp')gdpId=sid;
  for(let j=0;j<4;j++)ids.push((await db.query(`insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,published_at,raw_payload)
   values($1,$2,$3,$4,'2026-09-01','2026-10-15T08:00:00Z','2026-09-01T08:00:00Z',$5) returning id`,[sid,periods[j],ends[j],role==='gdp'?800:role==='account'?-(j+1):400,JSON.stringify({unit:d.unit})])).rows[0].id);
 }
 const initial=await api.readRankingPacket(),external=initial.externalPositions.find(e=>e.economy==='ca');
 assert.equal(external.status,'calculated');assert.equal(external.result.currentAccountGdpPercent,'-1.25');assert.equal(external.result.niipGdpPercent,'50');
 assert.equal(external.inputs.length,9);for(const input of external.inputs){assert.ok(ids.includes(input.observationId));const e=initial.evidence.find(e=>e.id===input.observationId);assert.equal(e.value,input.value);assert.equal(e.unit,input.unit);assert.equal(e.period,input.period);}
 await db.query(`insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,published_at,raw_payload)
 values($1,'2026-04-01','2026-06-30',999,'2026-10-17',clock_timestamp()+interval '1 day','2026-09-01T08:00:00Z',$2)`,[gdpId,JSON.stringify({unit:externalContracts.ca.gdp.unit})]);
 assert.equal((await api.readRankingPacket()).fingerprint,initial.fingerprint);
 // Every requested currency's known calendar revision participates in the common fingerprint.
 let packetBefore=await api.readRankingPacket();
 assert.ok(packetBefore.universe.every(slug=>packetBefore.readiness[slug].some(issue=>issue.code==='history-context-gap')));
 for(const currency of ['GBP','NZD','JPY','AUD','CAD']){
  await db.query(`insert into calendar_event_revisions(occurrence_id,snapshot_id,observed_at,available_at,content_hash,title,currency_code,impact,provider_timestamp,provider_local_date,timing_precision,release_status,raw_payload)
   values($1,$2,clock_timestamp()-interval '1 second',clock_timestamp()-interval '1 second',$3,'Synthetic release',$4,'High',clock_timestamp()+interval '1 day',current_date+1,'unverified','unknown','{}')`,[randomUUID(),randomUUID(),randomUUID(),currency]);
  const next=await api.readRankingPacket();assert.notEqual(next.fingerprint,packetBefore.fingerprint);packetBefore=next;
 }
 // A future-known calendar version cannot enter today's packet.
 await db.query(`insert into calendar_event_revisions(occurrence_id,snapshot_id,observed_at,available_at,content_hash,title,currency_code,impact,provider_timestamp,provider_local_date,timing_precision,release_status,raw_payload)
  values($1,$2,clock_timestamp()+interval '1 day',clock_timestamp()+interval '1 day',$3,'Future synthetic release','GBP','High',clock_timestamp()+interval '2 days',current_date+2,'unverified','unknown','{}')`,[randomUUID(),randomUUID(),randomUUID()]);
 assert.equal((await api.readRankingPacket()).fingerprint,packetBefore.fingerprint);
 const sourceApi=await import(moduleUrl(new URL('../../lib/research/source-audit.server.ts',import.meta.url)));
 const diagnostic=await sourceApi.readSourceAudit();assert.equal(diagnostic.economies.find(e=>e.economy==='nz').externalPosition.status,'blocked');assert.equal(diagnostic.economies.length,7);assert.equal(diagnostic.score.status,'pending');
 assert.equal(diagnostic.economies.find(e=>e.economy==='nz').requiredSeries.find(s=>s.external==='CPIQ.SE9AAC').includedInAssessmentPacket,false);
 const {GET:sourceGET}=await import(moduleUrl(new URL('../../app/api/macro/sources/route.ts',import.meta.url)));
 assert.equal((await sourceGET(new Request('http://localhost/api/macro/sources?refresh=1'))).status,400);
 const response=await sourceGET(new Request('http://localhost/api/macro/sources'));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.equal((await db.query('select count(*)::int n from fundamental_assessment_runs')).rows[0].n,before);
 assert.equal(packetBefore.externalPositions.length,7);assert.ok(packetBefore.externalPositions.filter(p=>p.economy!=='ca').every(p=>p.status==='blocked'&&p.result===null));
 const run=await api.prepareRankingRun();assert.equal(run.evidenceHash,core.hash(run.packet));
 const candidate={version:'currency-candidate-v1',economy:'us',cutoff:run.packet.cutoff,evidenceHash:run.evidenceHash,rubricHash:core.rubricHash,invocation:{promptVersion:core.ANALYST_PROMPT,model:'synthetic-test',contextId:'analyst',invocationId:'analyst-call'},claims:core.rubric.factors.map(f=>({id:f.id,factor:f.id,support:null,mechanism:'Insufficient evidence.',assumptions:[],invalidation:'Verified new evidence.',evidenceIds:[],contraryEvidenceIds:[],quotes:[]}))};
 const {id}=await api.recordCandidate(run.runId,candidate);assert.equal((await api.recordCandidate(run.runId,candidate)).id,id);
 const review={version:'currency-review-v1',evidenceHash:run.evidenceHash,candidateHash:core.hash(candidate),rubricHash:core.rubricHash,invocation:{promptVersion:core.VERIFIER_PROMPT,model:'synthetic-test',contextId:'verifier',invocationId:'verifier-call'},decision:'insufficient_evidence',rubricAccepted:false,claimReviews:candidate.claims.map(c=>({claimId:c.id,disposition:'insufficient_evidence',evidenceIds:[],reason:'Required inputs missing.',requiredLabel:null})),omittedContradictions:[],missingEvidence:['official-release-readiness']};
 const gate=await api.recordReview(id,review);assert.equal(gate.ok,false);assert.ok(gate.issues.includes('source-readiness'));
 await assert.rejects(api.publishRanking(run.runId),/Publication withheld|Incomplete comparison/);
 assert.equal((await db.query('select count(*)::int n from fundamental_ranking_publications')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from fundamental_claim_reviews')).rows[0].n,1);
 for(const table of ['fundamental_assessment_runs','fundamental_analysis_candidates','fundamental_claim_reviews'])await assert.rejects(db.query(`update ${table} set created_at=clock_timestamp()`),/immutable/);
 const {rankingBudget}=await import(moduleUrl(new URL('../../lib/research/fundamental-budget.server.ts',import.meta.url)));
 const config={enabled:true,model:'synthetic-budget-test',dailyUsd:0.0003,runUsd:0.0002,priceValidUntil:'9999-12-31'};
 const budget=rankingBudget(run.runId,config),first=randomUUID();
 await budget.reserve(first,100,{test:true});
 const raced=await Promise.allSettled([budget.reserve(randomUUID(),100,{test:true}),budget.reserve(randomUUID(),100,{test:true})]);
 assert.equal(raced.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(raced.filter(r=>r.status==='rejected').length,1);
 await budget.settle(first,100,null,{status:'synthetic-unknown'});
 await assert.rejects(budget.reserve(randomUUID(),1,{test:true}),/budget exhausted/);
 await assert.rejects(rankingBudget(run.runId,{...config,dailyUsd:0}).reserve(randomUUID(),1,{}),/disabled/);
 const secondRun=await api.prepareRankingRun();
 await assert.rejects(rankingBudget(secondRun.runId,config).reserve(randomUUID(),101,{test:true}),/budget exhausted/);
 await assert.rejects(db.query('update fundamental_ai_budget_events set reserved_microusd=0'),/immutable/);
 assert.equal((await db.query("select count(*)::int n from fundamental_ai_budget_events where phase='reserved'")).rows[0].n,2);
 // A one-run grant uses the same immutable ledger, never a recurring config change.
 const {oneRunConfig}=await import(moduleUrl(new URL('../../lib/research/fundamental-run.ts',import.meta.url)));
 const {rows:[oneRun]}=await db.query("insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values(clock_timestamp(),$1,'synthetic-one-shot',$2) returning id::text",[randomUUID().replaceAll('-','').repeat(2),run.packet]);
 const singleConfig=oneRunConfig({...config,enabled:false,dailyUsd:0,runUsd:0},1);
 const allowance={maxMicrousd:1000000,economies:run.packet.universe};
 const once=rankingBudget(oneRun.id,singleConfig,allowance),purpose={economy:'us',role:'analyst'};
 const firstAttempt=randomUUID(),competingAttempt=randomUUID();
 const oneRace=await Promise.allSettled([once.reserve(firstAttempt,200000,purpose),once.reserve(competingAttempt,200000,purpose)]);
 assert.equal(oneRace.filter(r=>r.status==='fulfilled').length,1);assert.equal(oneRace.filter(r=>r.status==='rejected').length,1);
 const accepted=oneRace[0].status==='fulfilled'?firstAttempt:competingAttempt;
 await once.settle(accepted,200000,null,{status:'synthetic-unknown'});
 await assert.rejects(once.reserve(randomUUID(),1,purpose),/already reserved/);
 await assert.rejects(rankingBudget(oneRun.id,{...singleConfig,dailyUsd:0.5,runUsd:0.5},{...allowance,maxMicrousd:500000}).reserve(randomUUID(),1,{economy:'us',role:'verifier'}),/cannot change/);
 await assert.rejects(rankingBudget(oneRun.id,singleConfig,{...allowance,economies:['us']}).reserve(randomUUID(),1,{economy:'us',role:'verifier'}),/universe/);
 await assert.rejects(once.reserve(randomUUID(),1,{economy:'us',role:'other'}),/purpose/);
 await once.reserve(randomUUID(),200000,{economy:'us',role:'verifier'});
 await once.reserve(randomUUID(),200000,{economy:'euro-area',role:'analyst'});
 await assert.rejects(once.reserve(randomUUID(),500001,{economy:'euro-area',role:'verifier'}),/budget exhausted/);
 await once.reserve(randomUUID(),200000,{economy:'euro-area',role:'verifier'});
 assert.equal((await db.query("select count(*)::int n from fundamental_ai_budget_events where run_id=$1 and phase='reserved'",[oneRun.id])).rows[0].n,4);
 await assert.rejects(once.reserve(randomUUID(),1,{economy:'euro-area',role:'verifier'}),/already reserved/);
 await assert.rejects(rankingBudget(oneRun.id,singleConfig).reserve(randomUUID(),1,purpose),/one-run allowance/i);
 // Per-run spend survives a UTC-day change; the daily window cannot replenish it.
 const {rows:[pastRun]}=await db.query("insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values(clock_timestamp(),$1,'synthetic-past-run',$2) returning id::text",[randomUUID().replaceAll('-','').repeat(2),run.packet]);
 const previousGrant={kind:'one-run',runId:pastRun.id,maxMicrousd:1000000,economies:run.packet.universe};
 await db.query("insert into fundamental_ai_budget_events(run_id,invocation_id,phase,reserved_microusd,metadata,created_at) values($1,$2,'reserved',900000,$3,clock_timestamp()-interval '2 days')",[pastRun.id,randomUUID(),{...purpose,authorization:previousGrant}]);
 await assert.rejects(rankingBudget(pastRun.id,singleConfig,allowance).reserve(randomUUID(),150000,{economy:'euro-area',role:'analyst'}),/budget exhausted/);
 const changed=structuredClone(candidate);changed.claims[0].support=1;await assert.rejects(api.recordCandidate(run.runId,changed),/missing-factor-evidence/);
 await db.query("insert into calendar_refresh_state(source_slug,last_successful_check_at) values('forex-factory',clock_timestamp())");
 await assert.rejects(api.publishRanking(run.runId),/Evidence changed/);
 await db.query("insert into news_context_versions(fingerprint,rule_version,as_of,payload) values('synthetic-truncation','synthetic',clock_timestamp(),'{\"events\":[],\"truncated\":true}')");
 const truncated=await api.readRankingPacket();assert.ok(truncated.universe.every(slug=>truncated.readiness[slug].some(i=>i.code==='news-packet-truncated')));
 assert.equal((await api.readRankingBoard()).ratings.length,0);
 console.log('PASS ranking migration idempotence, common-cutoff packet, zero-write GET, idempotent candidate, retained failed review, abstention, changed evidence and immutable history. Retained schema: '+schema);
}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
