import '../_support/database-test.mjs';
// Isolated retained SQL fixture; no providers or model calls.
import assert from 'node:assert/strict';import pg from 'pg';import {readFile} from 'node:fs/promises';import {randomUUID} from 'node:crypto';import {moduleUrl} from '../../scripts/server-module-loader.mjs';

const schema='monetary_accept_'+randomUUID().replaceAll('-',''),base=new pg.Pool({connectionString:process.env.DATABASE_URL}),u=new URL(process.env.DATABASE_URL);u.searchParams.set('options','-c search_path='+schema+',public');u.search=u.search.replaceAll('+','%20');const db=new pg.Pool({connectionString:u.href});
try{
 await base.query('create schema '+schema);
 for(const t of ['countries','sources','indicators','source_series','observations','macro_series_refresh_state','macro_dataset_snapshots'])await db.query(`create table ${t} (like public.${t} including all)`);
 await db.query("insert into countries(iso2,iso3,name,currency_code) values('US','USA','US','USD'),('GB','GBR','GB','GBP'),('NZ','NZL','NZ','NZD'),('JP','JPN','JP','JPY'),('AU','AUS','AU','AUD'),('CA','CAN','CA','CAD'),('CH','CHE','CH','CHF'),('PL','POL','PL','PLN')");
 for(const file of ['050_shared_economies.sql','051_fundamental_ranking.sql','056_bis_policy_history.sql','057_fundamental_agent_responses.sql'])await db.query(await readFile('database/migrations/'+file,'utf8'));
 await db.query("insert into sources(slug,name,tier,source_type,base_url) values('ecb-data-portal','ECB',1,'official','https://data.ecb.europa.eu'),('reserve-bank-australia-data','RBA',1,'official','https://www.rba.gov.au')");
 const countries=['US','GB','NZ','JP','AU','CA','CH','PL'];
 for(const [i,code] of [...countries,'EUR'].entries()){
  const euro=code==='EUR',source=euro?'ecb-data-portal':code==='AU'?'reserve-bank-australia-data':'bis-policy-rates';
  await db.query('begin');
  const sid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,(select id from countries where iso2=$1),$2,'percent per annum','daily' from sources s,indicators i where s.slug=$3 and i.slug='policy-benchmark-rate' returning id",[code,euro?'FM.B.U2.EUR.4F.KR.DFR.LEV':code==='AU'?'FIRMMCRTD':'D.'+code,source])).rows[0].id;
  await db.query("insert into economy_source_series(source_series_id,economy_id) select $1,id from economies where slug=$2 on conflict do nothing",[sid,euro?'euro-area':code.toLowerCase()]);await db.query('commit');
  await db.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at) values($1,$2,'updated','2026-10-16T11:00:00Z')",[sid,source+':'+code]);
  const snapshot=(await db.query("insert into macro_dataset_snapshots(dataset_key,source_url,content_hash,payload,known_at) values($1,'https://example.com',$2,'{}','2026-10-15') returning id",[source+':'+code,String(i).repeat(64)])).rows[0].id;
  for(const [j,date] of ['2026-10-16','2026-04-16','2025-10-16'].entries())await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) values($1,$2,$2,$3,'2026-10-15','2026-10-15',$4)",[sid,date,1+i*.5-j*.25,JSON.stringify({snapshotIds:[snapshot]})]);
 }
 const api=await import(moduleUrl(new URL('../../lib/research/monetary-support.server.ts',import.meta.url))),at=new Date('2026-10-16T12:00:00Z');
 const c=await db.connect();try{
  await c.query('begin isolation level repeatable read read only');const p=await api.collectMonetaryPacket(c,at);assert.deepEqual(p.issues,[]);assert.equal(p.rows.length,8);assert.ok(p.rows.every(r=>r.evidence.length===3&&r.score>=0&&r.score<=10));assert.equal(p.calculations.medianRate,3.25);await c.query('commit');
  const run=(await db.query("insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,'monetary-support-v1',$3) returning id",[p.cutoff,api.monetaryHash(p),p])).rows[0].id;
  assert.equal(p.rows.find(r=>r.currency==='AUD').source,'reserve-bank-australia-data');
  // A recent BIS check with stale daily data must not replace the native AUD target.
  await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,c.id,'D.AU','percent per annum','daily' from sources s,indicators i,countries c where s.slug='bis-policy-rates' and i.slug='policy-benchmark-rate' and c.iso2='AU'");
  await db.query("insert into economy_source_series(source_series_id,economy_id) select ss.id,e.id from source_series ss,economies e where ss.external_id='D.AU' and e.slug='au' on conflict do nothing");
  assert.deepEqual((await api.collectMonetaryPacket(c,at)).rows,p.rows);
  await c.query('begin');
  await c.query("update observations set period_start=period_start-interval '12 days' where source_series_id in(select id from source_series where external_id='FIRMMCRTD')");
  assert.ok((await api.collectMonetaryPacket(c,at)).issues.includes('AUD: reference gap'));
  await c.query('rollback');
  const initial=await api.readMonetaryBoardFromClient(c,at);assert.equal(initial.status,'calculated');assert.equal(initial.rows.length,8);assert.equal(initial.review.status,'missing');assert.equal(initial.publicationId,null);
  const payload={kind:'monetary-support',methodHash:p.methodHash,fingerprint:p.fingerprint,rows:p.rows};
  await db.query("insert into fundamental_ranking_publications(run_id,content_hash,payload,published_at) values($1,$2,$3,'2026-10-16T12:00:00Z')",[run,api.monetaryHash(payload),payload]);
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).rows.length,8);assert.equal((await api.readMonetaryBoardFromClient(c,at)).review.status,'current');
  const publicationBefore=(await db.query('select id,payload from fundamental_ranking_publications')).rows;
  const {monetaryHeadroomIssues,reviewHeadroomMs}=await import(moduleUrl(new URL('../../lib/research/review-headroom.ts',import.meta.url)));
  const near=new Date('2026-10-17T10:59:40Z'),until=+near+reviewHeadroomMs(14,true);
  const nearBoard=await api.readMonetaryBoardFromClient(c,near);
  assert.equal(nearBoard.review.status,'current');assert.equal(nearBoard.policyChecks.length,8);
  assert(nearBoard.policyChecks.every(check=>check.validUntil==='2026-10-17T11:00:00.000Z'));
  assert.equal(monetaryHeadroomIssues(nearBoard,until,true).filter(s=>s.includes('policy check expires')).length,8);
  await c.query('begin');
  await c.query("update macro_series_refresh_state set checked_at=$1,status='unchanged'",[near.toISOString()]);
  const renewed=await api.readMonetaryBoardFromClient(c,near);
  assert.deepEqual(monetaryHeadroomIssues(renewed,until,true),[]);
  assert.equal((await api.collectMonetaryPacket(c,near)).fingerprint,p.fingerprint,'Check deadlines are provenance; unchanged observations retain the reviewed monetary fingerprint');
  await c.query('rollback');
  // The BIS reference gate expires at UTC midnight even with a fresh source check.
  await c.query('begin');
  await c.query("update macro_series_refresh_state set checked_at='2026-10-26T23:49:00Z',status='unchanged'");
  const midnight=new Date('2026-10-26T23:50:00Z'),nextDay=+midnight+reviewHeadroomMs(14,true);
  const boundary=await api.readMonetaryBoardFromClient(c,midnight);
  assert.deepEqual(boundary.issues,[]);
  assert.equal(boundary.policyChecks.find(check=>check.currency==='USD').validUntil,'2026-10-27T00:00:00.000Z');
  assert(monetaryHeadroomIssues(boundary,nextDay).some(issue=>issue.startsWith('USD: policy check expires')));
  const referenceExpired=await api.collectMonetaryPacket(c,new Date('2026-10-27T00:00:00Z'));
  assert(referenceExpired.issues.includes('USD: reference gap'));
  assert(!referenceExpired.issues.includes('USD: source check due'),'Fresh source check and missing daily coverage are different gates');
  assert(!referenceExpired.issues.includes('EUR: reference gap'),'The direct ECB effective-change contract remains separate');
  // Repeated, unchanged daily levels extend BIS coverage without a rate move.
  const stableSeries=p.rows.find(row=>row.currency==='USD');
  await c.query("insert into observations(source_series_id,period_start,value,ingested_at,raw_payload) select source_series_id,case period_start when '2026-10-16' then date '2026-10-26' when '2026-04-16' then date '2026-04-27' else date '2025-10-27' end,value,'2026-10-26T23:45:00Z',raw_payload from observations where id=any($1::uuid[])",[stableSeries.evidence.map(point=>point.id)]);
  const unchangedCovered=await api.collectMonetaryPacket(c,new Date('2026-10-27T00:00:00Z'));
  assert.deepEqual(unchangedCovered.policyChecks.find(check=>check.currency==='USD').issues,[]);
  assert.equal(unchangedCovered.rows.find(row=>row.currency==='USD').rate,stableSeries.rate);
  await c.query("update macro_series_refresh_state set checked_at='2026-10-23' where dataset_key='ecb-data-portal:EUR'");
  assert((await api.collectMonetaryPacket(c,new Date('2026-10-27T00:00:00Z'))).issues.includes('EUR: source check due'),'An unchanged ECB rate still requires a fresh independent source check');

  await c.query('rollback');
  // Adding display-only monthly history cannot invalidate the exact core approval.
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).monthlyTrend.rows.length,0);
  const trendSeries=(await db.query("select ss.id,e.currency_code currency from source_series ss join economy_source_series x on x.source_series_id=ss.id join economies e on e.id=x.economy_id where ss.external_id<>'D.AU' and e.slug<>'nz'")).rows;
  for(const series of trendSeries){
   const rate=p.rows.find(r=>r.currency===series.currency).rate;
   for(const [date,value] of [['2026-09-16',series.currency==='USD'?1.25:rate-.125],['2026-03-16',series.currency==='USD'?.5:rate-.375]]){
    await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) select source_series_id,$2,$2,$3,'2026-10-15','2026-10-15',raw_payload from observations where source_series_id=$1 and period_start='2026-10-16'",[series.id,date,value]);
   }
  }
  const monthly=await api.readMonetaryBoardFromClient(c,at);assert.equal(monthly.status,'reviewed');assert.equal(monthly.review.status,'current');assert.deepEqual(monthly.rows,p.rows);assert.equal((await api.collectMonetaryPacket(c,at)).fingerprint,p.fingerprint);
  assert.equal(monthly.monthlyTrend.referenceDate,'2026-09-16');assert.equal(monthly.monthlyTrend.lookbackDate,'2026-03-16');assert.equal(monthly.monthlyTrend.rows.length,8);
  assert.equal(monthly.monthlyTrend.rows.find(r=>r.currency==='USD').scoreChange,-.8);assert.equal(monthly.rows.find(r=>r.currency==='USD').scoreChange,0);
  const usdSeries=trendSeries.find(r=>r.currency==='USD').id;
  await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at,raw_payload) values($1,'2026-09-16',999,'2026-10-18','2026-10-18','{}')",[usdSeries]);
  assert.deepEqual((await api.readMonetaryBoardFromClient(c,at)).monthlyTrend,monthly.monthlyTrend,'Future monthly revision is excluded');
  await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at,raw_payload,revision_no) values($1,'2026-03-16',.5,'2026-10-15','2026-10-16T11:15:00Z','{}',1)",[usdSeries]);
  const missingMonthly=await api.readMonetaryBoardFromClient(c,at);assert.equal(missingMonthly.status,'reviewed');assert.deepEqual(missingMonthly.rows,p.rows);assert.equal(missingMonthly.monthlyTrend.rows.length,0);assert.ok(missingMonthly.monthlyTrend.issues.includes('USD: policy history missing'));
  await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at,raw_payload,revision_no) select source_series_id,'2026-03-16',.5,'2026-10-15','2026-10-16T11:30:00Z',raw_payload,2 from observations where source_series_id=$1 and period_start='2026-10-16'",[usdSeries]);
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).monthlyTrend.rows.length,8);

  const sid=(await db.query("select ss.id from source_series ss join countries c on c.id=ss.country_id where c.iso2='US'")).rows[0].id;
  await db.query("insert into observations(source_series_id,period_start,value,as_of_date,ingested_at,raw_payload) values($1,'2026-10-16',999,'2026-10-18','2026-10-18','{}')",[sid]);
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).rows.length,8); // Future-known revision cannot invalidate or enter the packet.
  await db.query("update macro_series_refresh_state set status='failed' where source_series_id=$1",[sid]);assert.equal((await api.readMonetaryBoardFromClient(c,at)).status,'pending');
  await db.query("update macro_series_refresh_state set status='updated',checked_at='2026-10-17T13:00:00Z'");
  assert.equal((await api.readMonetaryBoardFromClient(c,at)).status,'pending','Future checks cannot establish historical freshness');
  const expired=await api.readMonetaryBoardFromClient(c,new Date('2026-10-17T13:00:00Z'));
  assert.equal(expired.status,'calculated');assert.equal(expired.rows.length,8);assert.equal(expired.review.status,'expired');assert.equal(expired.publicationId,null);assert.deepEqual(expired.rows,p.rows);
  // Advancing the calendar can select new daily IDs with the same rate values.
  const series=(await db.query("select ss.id,e.slug from source_series ss join economy_source_series x on x.source_series_id=ss.id join economies e on e.id=x.economy_id where e.slug<>'euro-area' and ss.external_id<>'D.AU'")).rows;
  for(const row of series)for(const [oldDate,newDate] of [['2026-04-16','2026-04-17'],['2025-10-16','2025-10-17']])await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) select source_series_id,$2,$2,value,as_of_date,'2026-10-16',raw_payload from observations where source_series_id=$1 and period_start=$3",[row.id,newDate,oldDate]);
  const rolled=await api.readMonetaryBoardFromClient(c,new Date('2026-10-17T13:00:00Z'));assert.equal(rolled.status,'calculated');assert.equal(rolled.review.status,'inputs-changed');assert.equal(rolled.rows.length,8);
  assert.deepEqual(rolled.rows.map(r=>[r.currency,r.rate,r.change,r.score,r.scoreChange]),p.rows.map(r=>[r.currency,r.rate,r.change,r.score,r.scoreChange]));assert.notDeepEqual(rolled.rows.find(r=>r.currency==='USD').evidence,p.rows.find(r=>r.currency==='USD').evidence);
  // Real input changes update current arithmetic, without borrowing old approval.
  await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) select source_series_id,'2026-10-17','2026-10-17',2.5,'2026-10-17','2026-10-17T12:00:00Z',raw_payload from observations where source_series_id=$1 and period_start='2026-10-16' and value=1",[sid]);
  const changed=await api.readMonetaryBoardFromClient(c,new Date('2026-10-17T13:00:00Z'));assert.equal(changed.status,'calculated');assert.equal(changed.publicationId,null);assert.equal(changed.rows.find(r=>r.currency==='USD').rate,2.5);assert.notEqual(changed.rows.find(r=>r.currency==='USD').unroundedScore,p.rows.find(r=>r.currency==='USD').unroundedScore);
  const {currencyBias}=await import(moduleUrl(new URL('../../lib/market/currency-bias.ts',import.meta.url))),{resolveInstrument}=await import(moduleUrl(new URL('../../lib/market/catalog.ts',import.meta.url)));const pair=currencyBias(resolveInstrument('eur-usd'),changed,'Bias - Long');assert.equal(pair.status,'calculated');assert.equal(pair.policy,null);assert.equal(pair.publicationId,null);assert.equal(pair.quote.score,changed.rows.find(r=>r.currency==='USD').score);assert.ok(pair.evidenceIds.includes(changed.rows.find(r=>r.currency==='USD').evidence[0].id));
  const tableCounts=async()=>(await db.query('select (select count(*) from observations) observations,(select count(*) from fundamental_ranking_publications) publications,(select count(*) from fundamental_assessment_runs) runs')).rows;
  const beforeRead=await tableCounts();await api.readMonetaryBoardFromClient(c,new Date('2026-10-17T13:00:00Z'));assert.deepEqual(await tableCounts(),beforeRead);assert.deepEqual((await db.query('select id,payload from fundamental_ranking_publications')).rows,publicationBefore);
  const stale=await api.readMonetaryBoardFromClient(c,new Date('2026-10-18T14:00:00Z'));assert.equal(stale.status,'pending');assert.equal(stale.rows.length,0);assert.equal(stale.review.status,'source-blocked');
  await db.query("update macro_series_refresh_state set status='failed' where source_series_id=$1",[sid]);const failed=await api.readMonetaryBoardFromClient(c,new Date('2026-10-17T13:00:00Z'));assert.equal(failed.status,'pending');assert.deepEqual(failed.rows,[]);assert.ok(failed.issues.includes('USD: source check due'));

  // Connect native curves to the same board and numeric pair comparison.
  for(const file of ['059_ois_zero_rates.sql','060_eurex_overnight_discounts.sql'])await db.query(await readFile('database/migrations/'+file,'utf8'));
  await db.query("insert into sources(slug,name,tier,source_type,base_url) values('bank-of-england','BoE fixture',1,'official','https://www.bankofengland.co.uk')");
  await db.query("update macro_series_refresh_state set status='updated',checked_at='2026-10-16T11:00:00Z'");
  const {rateExpectationsMethod:gm,rateExpectationsDiscountMethod:dm}=await import(moduleUrl(new URL('../../lib/research/rate-expectations.ts',import.meta.url)));
  const configs=[{currency:'GBP',economy:'gb',source:'bank-of-england',indicator:'ois-zero-rate',unit:gm.inputUnit,nodes:gm.tenorMonths},...Object.entries(dm.curves).map(([currency,d])=>({currency,economy:d.economy,source:'eurex-clearing',indicator:'ois-discount-factor',unit:'discount factor',nodes:dm.offsetDays}))];
  await db.query('begin');
  for(const config of configs)for(const n of config.nodes){
   const gbp=config.currency==='GBP',def=dm.curves[config.currency],external=gbp?`BOE:OIS:SPOT:${n}M`:`EUREX:${def.curve}:S:${n}D`;
   const sid=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,(select country_id from economies where slug=$5),$1,$2,'daily' from sources s,indicators i where s.slug=$3 and i.slug=$4 returning id",[external,config.unit,config.source,config.indicator,config.economy])).rows[0].id;
   await db.query('insert into economy_source_series(source_series_id,economy_id) select $1,id from economies where slug=$2 on conflict do nothing',[sid,config.economy]);
   const metadata=gbp?{method:gm.sourceContract,marketDate:'2026-10-16',benchmark:'SONIA',curve:'OIS zero',tenorMonths:n,compounding:'continuous',dayCount:'ACT/365F',curveContentHash:'a'.repeat(64)}:{method:dm.sourceContract,marketDate:'2026-10-16',curve:def.curve,benchmark:def.benchmark,offsetDays:n,valueType:'S',valuationTimestamp:'2026-10-16 23:59:00',fileSha256:'a'.repeat(64),curveContentHash:'a'.repeat(64)};
   await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date,ingested_at,raw_payload) values($1,'2026-10-16','2026-10-16',$2,'2026-10-16','2026-10-16T10:00:00Z',$3)",[sid,gbp?4:Math.exp(-.04*n/365),{snapshotIds:[randomUUID()],sourceMetadata:metadata,unit:config.unit}]);
   await db.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at) values($1,'fixture-ois','updated','2026-10-16T11:00:00Z')",[sid]);
  }
  await db.query('commit');
  const forwardBoard=await api.readMonetaryBoardFromClient(c,at);assert.equal(forwardBoard.status,'calculated');assert.equal(forwardBoard.method.version,'monetary-support-v5');assert.equal(forwardBoard.rows.length,8);assert.equal(forwardBoard.review.status,'inputs-changed');assert.deepEqual(forwardBoard.rows.map(r=>r.unroundedScore),p.rows.map(r=>r.unroundedScore));assert(forwardBoard.rows.every(r=>Number.isFinite(r.scoreChange)));assert.equal(forwardBoard.monthlyTrend.rows.length,8);
  assert.equal(forwardBoard.rows.filter(r=>r.expectation).length,4);
  const forwardPair=currencyBias(resolveInstrument('eur-usd'),forwardBoard,'Bias - Long');assert.equal(forwardPair.status,'calculated');assert.equal(forwardPair.policy,null);for(const row of forwardBoard.rows.filter(r=>['EUR','USD'].includes(r.currency)))assert.ok(row.expectation.evidenceIds.every(id=>forwardPair.evidenceIds.includes(id)));
  for(const id of ['usd-chf','eur-chf','usd-pln']){const b=currencyBias(resolveInstrument(id),forwardBoard);assert.equal(b.status,'calculated');assert.notEqual(b.rawGap,null);assert(b.comparison.some(m=>m.metric==='rate'));assert(b.comparison.some(m=>m.metric==='change6m'));}
  await db.query("update macro_series_refresh_state set status='failed' where source_series_id in(select id from source_series where external_id='EUREX:USD.FEDFUNDS.1D:S:182D')");
  const noForward=await api.readMonetaryBoardFromClient(c,at);assert.equal(noForward.status,'calculated','An optional failed forward cannot hide valid common policy scores');assert.equal(noForward.rows.find(r=>r.currency==='USD').expectation,undefined);assert.deepEqual(noForward.rows.map(r=>r.unroundedScore),p.rows.map(r=>r.unroundedScore));

  // The approved v5 fixed exclusion changes no source/history records.
  await db.query(await readFile('database/migrations/061_rbnz_daily_policy.sql','utf8'));
  const nzNative=(await db.query("insert into source_series(source_id,indicator_id,country_id,external_id,unit,frequency) select s.id,i.id,c.id,'INM.DP1.N','percent per annum','daily' from sources s,indicators i,countries c where s.slug='reserve-bank-new-zealand-data' and i.slug='policy-benchmark-rate' and c.iso2='NZ' returning id")).rows[0].id;
  await db.query("insert into economy_source_series(source_series_id,economy_id) select $1,id from economies where slug='nz' on conflict do nothing",[nzNative]);
  for(const [date,value]of [['2026-10-16',2.75],['2026-04-16',2.5],['2025-10-16',2.25]])await db.query("insert into observations(source_series_id,period_start,period_end,value,ingested_at,raw_payload) values($1,$2,$2,$3,'2026-10-16T10:00Z',$4)",[nzNative,date,value,{snapshotIds:[randomUUID()]}]);
  await db.query("insert into macro_series_refresh_state(source_series_id,dataset_key,status,checked_at,error_code) values($1,'rbnz:b2-daily-ocr','failed','2026-10-14','http-403')",[nzNative]);
  const nzBefore=(await db.query("select o.* from observations o join source_series s on s.id=o.source_series_id where s.external_id in ('INM.DP1.N','D.NZ') order by o.id")).rows;
  const packet=await api.collectMonetaryPacket(c,at);assert.deepEqual(packet.issues,[]);assert.equal(packet.rows.length,8);assert(!packet.policyChecks.some(r=>r.currency==='NZD'));assert(!packet.rows.some(r=>r.currency==='NZD'));assert.equal(packet.method.version,'monetary-support-v5');
  await c.query('begin');try{
   await c.query("update macro_series_refresh_state set status='failed',checked_at='2026-10-01' where source_series_id in(select id from source_series where external_id in ('INM.DP1.N','D.NZ'))");
   assert.equal((await api.collectMonetaryPacket(c,at)).fingerprint,packet.fingerprint,'Unavailable NZD cannot alter fixed-eight scores or evidence');
  }finally{await c.query('rollback');}
  for(const row of packet.rows){await c.query('begin');try{
   await c.query("update macro_series_refresh_state set status='failed' where source_series_id=(select source_series_id from observations where id=$1)",[row.evidence[0].id]);
   const blocked=await api.readMonetaryBoardFromClient(c,at);assert.equal(blocked.review.status,'source-blocked');assert(blocked.issues.includes(row.currency+': source check due'));assert.equal(blocked.rows.length,0,'No dynamic peer exclusion');
  }finally{await c.query('rollback');}}
  const oldMethod=JSON.parse(await readFile('data/monetary-support-v4.json','utf8'));
  const historical={kind:'monetary-support',methodHash:api.monetaryHash(oldMethod),fingerprint:'old-nine-peer-fingerprint',rows:[...packet.rows,{currency:'NZD',rate:2.75}],rubricVersion:oldMethod.version};
  const oldId=(await db.query("insert into fundamental_ranking_publications(run_id,content_hash,payload,published_at) values($1,$2,$3,'2026-10-16T12:05Z') returning id",[run,randomUUID().replaceAll('-','').repeat(2),historical])).rows[0].id;
  const oldBoard=await api.readMonetaryBoardFromClient(c,new Date('2026-10-16T12:06Z'));assert.equal(oldBoard.status,'calculated');assert.equal(oldBoard.review.status,'method-changed');assert.equal(oldBoard.publicationId,null);
  assert.deepEqual((await db.query('select payload from fundamental_ranking_publications where id=$1',[oldId])).rows[0].payload,JSON.parse(JSON.stringify(historical)));
  assert.deepEqual((await db.query("select o.* from observations o join source_series s on s.id=o.source_series_id where s.external_id in ('INM.DP1.N','D.NZ') order by o.id")).rows,nzBefore);
  const id=randomUUID();await db.query("insert into fundamental_agent_responses(run_id,context_id,role,prompt_hash,payload,invocation) values($1,$2,'analyst',$3,'{\"invalid\":true}','{}')",[run,id,'a'.repeat(64)]);
  await assert.rejects(db.query("update fundamental_agent_responses set payload='{}' where context_id=$1",[id]),/immutable/);
  console.log('PASS monetary SQL: fixed eight currencies/common median; RBNZ403/stale BIS NZD excluded; all eight remaining checks mandatory; old nine-currency review invalidated; NZD history/publication evidence preserved. Retained '+schema);
 }finally{c.release();}
}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
