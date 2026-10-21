import 'server-only';
import type {PoolClient} from 'pg';
import {databaseTransaction} from '@/lib/database';
import {readEconomyProfileFromClient,type EconomyProfile} from '@/lib/market/economies.server';
import economies from '@/data/currency-economies.json';
import aiConfig from '@/data/fundamental-ai-config.json';
import {budgetEnabled} from './fundamental-ai';
import type {ReleaseWatch} from './release-readiness';
import {readEconomyHistoryFromClient} from './economy-history.server';
import {calculateExternalPosition,type ExternalPosition} from './external-position';
import {historyGap,type RankingHistory} from './ranking-history';
import {requiredSeries,economySourceReadiness} from './currency-source-readiness';
import {readMonetaryBoardFromClient,type MonetaryBoard} from './monetary-support.server';
import {hash,rubric,rubricHash,checkCandidate,reviewGate,rankRatings,type Packet,type Evidence,type ReadinessIssue,type Candidate,type Review,type Rating} from './currency-ranking';

export async function collectRankingPacket(client:PoolClient,at=new Date()):Promise<Packet> {
  const cutoff=at.toISOString();
  const profiles:(EconomyProfile|null)[]=[];
  for(const slug of rubric.universe)profiles.push(await readEconomyProfileFromClient(client,slug,at));
  const {rows:events}=await client.query<ReleaseWatch>(`with latest as (
    select distinct on(occurrence_id) * from calendar_event_revisions where observed_at<=$1 and available_at<=$1
    order by occurrence_id,observed_at desc,available_at desc,id desc)
    select r.id::text "revisionId",r.currency_code currency,r.title,r.provider_timestamp::text "scheduledAt",
    greatest(r.observed_at,r.available_at)::text "knownAt",p.period_start::text period
    from latest r left join lateral(select period_start from calendar_release_period_evidence p
      where p.matched_revision_id=r.id and p.observed_at<=$1 and p.available_at<=$1
      order by p.observed_at desc,p.available_at desc,p.id desc limit 1) p on true
    where r.currency_code=any($2::text[]) and r.provider_timestamp between $1::timestamptz-interval '120 days' and $1::timestamptz+interval '14 days'
    order by r.provider_timestamp,r.id`,[cutoff,economies.economies.filter(e=>rubric.universe.includes(e.slug)).map(e=>e.currency)]);
  const {rows:[calendar]}=await client.query<{checkedAt:string|null}>(`select last_successful_check_at::text "checkedAt" from calendar_refresh_state
    where source_slug='forex-factory' and updated_at<=$1 and last_successful_check_at<=$1`,[cutoff]);
  const {rows:[news]}=await client.query<{id:string;publishedAt:string;payload:{truncated?:boolean;events:{id:string;inputs:{revisionId?:string|null}[]}[]}}>(`select id::text,published_at::text "publishedAt",payload from news_context_versions
    where as_of<=$1 and published_at<=$1 order by published_at desc,id desc limit 1`,[cutoff]);
  const history:RankingHistory={version:'ranking-history-v1',months:36,basis:'latest-known-vintage',series:[]};
  const externalPositions:ExternalPosition[]=[];
  const evidence:Evidence[]=[],readiness:Record<string,ReadinessIssue[]>={};
  for(let i=0;i<rubric.universe.length;i++){
    const slug=rubric.universe[i],profile=profiles[i];readiness[slug]=[];
    if(!profile){readiness[slug].push({code:'missing-economy',detail:'Economy profile unavailable.'});continue;}
    if(profile.currency!==economies.economies.find(e=>e.slug===slug)?.currency)readiness[slug].push({code:'economy-currency-gap',detail:'Shared economy and ranking currency identities differ.'});
    readiness[slug].push(...economySourceReadiness(slug,profile.currency,profile.facts,cutoff,events));
    for(const fact of profile.facts){
      if(fact.observationId&&fact.value!==null&&fact.period&&fact.availableAt)evidence.push({id:fact.observationId,economies:[slug],kind:'observation',value:fact.value,unit:fact.unit,period:fact.period,availableAt:fact.availableAt,payload:fact});
    }
    if(!calendar?.checkedAt||at.getTime()-Date.parse(calendar.checkedAt)>3600000)readiness[slug].push({code:'calendar-gap',detail:'Shared release schedule has not been checked within one hour.'});
    if(!news||at.getTime()-Date.parse(news.publishedAt)>3600000)readiness[slug].push({code:'news-review-gap',detail:'Current geopolitical channel review is unavailable.'});
    const contracts=requiredSeries[slug]??[];
    const selected=profile.facts.filter(f=>contracts.some(c=>c.source===f.sourceSlug&&c.external===f.externalId));
    const retained=await readEconomyHistoryFromClient(client,slug,36,at,selected.map(f=>f.seriesId));
    const historical=retained?.series??[];
    for(const series of historical){
      history.series.push({economy:slug,seriesId:series.seriesId,externalId:series.externalId,frequency:series.frequency,observationIds:series.points.map(p=>p.id)});
      const gap=historyGap(series);
      if(gap)readiness[slug].push({code:'history-context-gap',detail:series.name+': '+gap,seriesId:series.seriesId});
      for(const p of series.points){
        if(evidence.some(e=>e.id===p.id))continue;
        evidence.push({id:p.id,economies:[slug],kind:'observation',value:p.value,unit:p.unit,period:p.period,availableAt:p.knownAt,
          payload:{...p,sourceSlug:series.sourceSlug,sourceUrl:series.sourceUrl,seriesId:series.seriesId,externalId:series.externalId,indicator:series.indicator,frequency:series.frequency,historical:true,basis:'latest-known-vintage'}});
      }
    }
    if(historical.length!==contracts.length)readiness[slug].push({code:'history-context-gap',detail:'Required historical series are missing.'});
    const external=calculateExternalPosition(slug,historical,cutoff);externalPositions.push(external);
    readiness[slug].push({code:'external-position-gap',detail:external.status==='blocked'?external.issues.join(' '):'Native-basis external calculations are retained; cross-economy comparability still requires review.'});
  }
  // Retain original publisher revision payloads, not the analyst summary, for separate review.
  const requestedNewsIds=[...new Set((news?.payload.events??[]).flatMap(e=>e.inputs.map(i=>i.revisionId).filter((id):id is string=>!!id)))].sort();
  const newsIds=requestedNewsIds.slice(0,200);
  if(requestedNewsIds.length>200||news?.payload.truncated)for(const slug of rubric.universe)readiness[slug].push({code:'news-packet-truncated',detail:'The retained news input set is incomplete.'});
  if(newsIds.length){
    const {rows}=await client.query<{id:string;knownAt:string;payload:unknown}>(`select id::text,known_at::text "knownAt",raw_payload payload
      from news_item_revisions where id=any($1::uuid[]) and known_at<=$2 order by id`,[newsIds,cutoff]);
    if(rows.length!==newsIds.length)for(const slug of rubric.universe)readiness[slug].push({code:'news-evidence-gap',detail:'Original news revisions are missing at this cutoff.'});
    for(const r of rows)evidence.push({id:r.id,economies:[...rubric.universe],kind:'news',availableAt:r.knownAt,payload:r.payload});
  }
  evidence.sort((a,b)=>a.id.localeCompare(b.id));
  const state={externalPositions,profiles:profiles.map(p=>p?{slug:p.slug,facts:p.facts.map(fact=>Object.fromEntries(Object.entries(fact).filter(([key])=>!['checkedAt','nextCheckAt','collectionStatus'].includes(key)))),members:p.members}:null),events,calendar,newsVersion:news?.id??null,history,historicalEvidence:evidence.filter(e=>(e.payload as {historical?:boolean})?.historical),readiness};
  return {version:'currency-evidence-v1',externalPositions,history,cutoff,rubricHash,universe:[...rubric.universe],evidence,readiness,fingerprint:hash(state)};
}
export async function readRankingPacket(){return databaseTransaction(async client=>{
  await client.query('set transaction isolation level repeatable read read only');return collectRankingPacket(client);
});}
export type RankingBoard={cutoff:string;aiEnabled:boolean;rubric:typeof rubric;publicationId:string|null;ratings:(Rating&{rank:number})[];pending:{economy:string;issues:ReadinessIssue[]}[];historicalAvailable:boolean;monetary:MonetaryBoard};
export async function readRankingBoard():Promise<RankingBoard> {return databaseTransaction(async client=>{
  await client.query('set transaction isolation level repeatable read read only');
  const packet=await collectRankingPacket(client);
  const {rows:[published]}=await client.query<{id:string;payload:{fingerprint:string;ratings:Rating[]};publishedAt:string}>(`select id::text,payload,published_at::text "publishedAt" from fundamental_ranking_publications where published_at<=$1 and coalesce(payload->>'kind','currency-support')='currency-support' order by published_at desc,id desc limit 1`,[packet.cutoff]);
  const current=!!published&&published.payload.fingerprint===packet.fingerprint&&Date.parse(packet.cutoff)-Date.parse(published.publishedAt)<=3600000;
  const ratings=current?rankRatings(published.payload.ratings):[];
  return {cutoff:packet.cutoff,aiEnabled:budgetEnabled(aiConfig),rubric,publicationId:current?published.id:null,ratings,
    pending:packet.universe.filter(slug=>!ratings.some(r=>r.economy===slug)).map(economy=>({economy,issues:packet.readiness[economy].length?packet.readiness[economy]:[{code:'review-pending',detail:'Separate analyst and verifier review required.'}]})),historicalAvailable:!!published,monetary:await readMonetaryBoardFromClient(client,new Date(packet.cutoff))};
});}
export async function prepareRankingRun(){return databaseTransaction(async client=>{
  await client.query('set transaction isolation level repeatable read');
  const packet=await collectRankingPacket(client),evidenceHash=hash(packet);
  const {rows:[run]}=await client.query<{id:string}>(`insert into fundamental_assessment_runs(cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,$4) on conflict(evidence_hash) do nothing returning id::text`,[packet.cutoff,evidenceHash,rubric.version,packet]);
  return {runId:run?.id??(await client.query<{id:string}>('select id::text from fundamental_assessment_runs where evidence_hash=$1',[evidenceHash])).rows[0].id,evidenceHash,packet};
});}
export async function recordCandidate(runId:string,payload:unknown){return databaseTransaction(async client=>{
  const {rows:[run]}=await client.query<{packet:Packet}>('select packet from fundamental_assessment_runs where id=$1',[runId]);
  if(!run)throw Error('Unknown assessment run.');
  const issues=checkCandidate(run.packet,payload);
  if(issues.length)throw Error('Candidate rejected: '+issues.join(', '));
  const c=payload as Candidate,h=hash(c);
  await client.query('insert into fundamental_analysis_candidates(run_id,economy_slug,candidate_hash,payload) values($1,$2,$3,$4) on conflict do nothing',[runId,c.economy,h,c]);
  return (await client.query<{id:string}>('select id::text from fundamental_analysis_candidates where run_id=$1 and economy_slug=$2 and candidate_hash=$3',[runId,c.economy,h])).rows[0];
});}
export async function recordReview(candidateId:string,payload:unknown){return databaseTransaction(async client=>{
  const {rows:[row]}=await client.query<{packet:Packet;candidate:Candidate}>(`select r.packet,c.payload candidate from fundamental_analysis_candidates c join fundamental_assessment_runs r on r.id=c.run_id where c.id=$1`,[candidateId]);
  if(!row)throw Error('Unknown candidate.');
  const gate=reviewGate(row.packet,row.candidate,payload);
  await client.query('insert into fundamental_claim_reviews(candidate_id,review_hash,payload,gate_result) values($1,$2,$3,$4) on conflict do nothing',[candidateId,hash(payload),payload,gate]);
  return gate;
});}
export async function publishRanking(runId:string){return databaseTransaction(async client=>{
  await client.query('set transaction isolation level repeatable read');
  await client.query("select pg_advisory_xact_lock(hashtextextended('fundamental-ranking-publication',0))");
  const {rows:[run]}=await client.query<{packet:Packet}>('select packet from fundamental_assessment_runs where id=$1',[runId]);
  if(!run)throw Error('Unknown assessment run.');
  const current=await collectRankingPacket(client);
  if(current.fingerprint!==run.packet.fingerprint||Date.parse(current.cutoff)-Date.parse(run.packet.cutoff)>3600000)throw Error('Evidence changed or run expired. Prepare a new run.');
  const {rows}=await client.query<{candidateId:string;candidate:Candidate;reviewId:string;review:Review}>(`with latest as(select distinct on(economy_slug) * from fundamental_analysis_candidates where run_id=$1 order by economy_slug,created_at desc,id desc)
    select c.id::text "candidateId",c.payload candidate,v.id::text "reviewId",v.payload review from latest c
    left join lateral(select * from fundamental_claim_reviews where candidate_id=c.id order by created_at desc,id desc limit 1) v on true order by economy_slug`,[runId]);
  const ratings:Rating[]=[],bindings=[];
  for(const economy of run.packet.universe){
    const row=rows.find(r=>r.candidate.economy===economy);if(!row)throw Error('Incomplete comparison universe.');
    const gate=reviewGate(run.packet,row.candidate,row.review);if(!gate.ok)throw Error('Publication withheld: '+gate.issues.join(', '));
    ratings.push(gate.rating!);bindings.push({candidateId:row.candidateId,reviewId:row.reviewId});
  }
  const payload={fingerprint:current.fingerprint,cutoff:run.packet.cutoff,rubricVersion:rubric.version,rubricHash,ratings:rankRatings(ratings),bindings};
  await client.query('insert into fundamental_ranking_publications(run_id,content_hash,payload) values($1,$2,$3) on conflict do nothing',[runId,hash(payload),payload]);
  return {published:true,ratings:rankRatings(ratings)};
});}
