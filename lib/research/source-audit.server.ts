import 'server-only';
import {readRateExpectationsFromClient} from './rate-expectations.server';
import type {PoolClient} from 'pg';
import {databaseTransaction} from '@/lib/database';
import economies from '@/data/currency-economies.json';
import {collectRankingPacket} from './currency-ranking.server';
import {requiredSeries} from './currency-source-readiness';
import {readMonetaryBoardFromClient,type MonetaryBoard} from './monetary-support.server';
import {sourceTiming} from './source-provenance';
import {readEconomyProfileFromClient,type EconomyFact,type EconomyProfile} from '@/lib/market/economies.server';
import type {Packet} from './currency-ranking';

// This is a view of shared evidence, not another data catalogue or publication.
export function buildSourceAudit(packet:Packet,board:MonetaryBoard,profiles:EconomyProfile[]=[]){
 const observations=packet.evidence.filter(e=>e.kind==='observation');
 return {version:'currency-source-status-v1',cutoff:packet.cutoff,readOnly:true,
  historyBasis:packet.history?.basis??null,packetFingerprint:packet.fingerprint,
  sourceStateBasis:'current-operational-checkpoints',
  score:{status:board.status,scope:board.method.scope,publicationId:board.publicationId,issues:board.issues,review:board.review??null},
  economies:economies.economies.map(e=>{
   const issues=packet.readiness[e.slug]??[],score=board.rows.find(r=>r.economy===e.slug);
   return {economy:e.slug,currency:e.currency,profileApi:'/api/macro/economies/'+e.slug,externalPosition:packet.externalPositions?.find(p=>p.economy===e.slug)??null,assessmentInputStatus:issues.length?'blocked':'ready',issues,
    // Exact IDs establish use. A row in the archive alone never means scored.
    currentScoreExpectation:score?.expectation??null,
    currentScoreInputs:(score?.evidence??[]).map(p=>({...p,source:score!.source,sourceUrl:score!.sourceUrl})),
    requiredSeries:(requiredSeries[e.slug]??[]).map(contract=>{
     const evidence=observations.find(o=>o.economies.includes(e.slug)&&!(o.payload as {historical?:boolean}).historical&&(o.payload as EconomyFact).sourceSlug===contract.source&&(o.payload as EconomyFact).externalId===contract.external);
     const fact=profiles.find(p=>p.slug===e.slug)?.facts.find(f=>f.sourceSlug===contract.source&&f.externalId===contract.external)??evidence?.payload as EconomyFact|undefined;
     const history=packet.history?.series.find(s=>s.economy===e.slug&&s.seriesId===fact?.seriesId);
     const ids=history?.observationIds??[],points=observations.filter(o=>ids.includes(o.id)).sort((a,b)=>(a.period??'').localeCompare(b.period??''));
     return {...contract,seriesId:fact?.seriesId??null,observationId:fact?.observationId??null,sourceUrl:fact?.officialRelease?.proof.sourceUrl??fact?.sourceUrl??null,
      unit:fact?.unit??null,value:fact?.value??null,period:fact?.period??null,periodEnd:fact?.periodEnd??null,
      publishedAt:fact?.publishedAt??null,availableAt:fact?.availableAt??null,vintage:fact?.vintage??null,
      checkedAt:fact?.checkedAt??null,nextCheckAt:fact?.nextCheckAt??null,collectionStatus:fact?.collectionStatus??null,errorCode:fact?.errorCode??null,
      officialCheckId:fact?.officialRelease?.id??null,officialCheckValidUntil:fact?.officialRelease?.validUntil??null,
      snapshotIds:fact?.snapshotIds??[],lineage:fact?.lineage??null,
      timing:sourceTiming({availableAt:fact?.availableAt??null,publishedAt:fact?.publishedAt??null,sourceMetadata:fact?.sourceMetadata??null,lineage:fact?.lineage??null}),
      history:{periods:ids.length,firstPeriod:points[0]?.period??null,lastPeriod:points.at(-1)?.period??null,
       issues:issues.filter(i=>i.code==='history-context-gap'&&i.seriesId===fact?.seriesId)},
      includedInAssessmentPacket:!!evidence&&evidence.id===fact?.observationId,usedInCurrentScore:!!fact?.observationId&&!!score?.evidence.some(p=>p.id===fact.observationId),
      issues:issues.filter(i=>!!fact&&i.seriesId===fact.seriesId||i.code==='missing-series'&&i.detail===contract.source+':'+contract.external)};
    })};
  })};
}
export async function collectSourceAudit(client:PoolClient,at=new Date()){
 const packet=await collectRankingPacket(client,at),board=await readMonetaryBoardFromClient(client,at);
 const profiles:EconomyProfile[]=[];
 for(const economy of economies.economies){const profile=await readEconomyProfileFromClient(client,economy.slug,at);if(profile)profiles.push(profile);}
 return {...buildSourceAudit(packet,board,profiles),rateExpectations:await readRateExpectationsFromClient(client,at)};
}
export async function readSourceAudit(){return databaseTransaction(async client=>{
 await client.query('set transaction isolation level repeatable read read only');
 await client.query("set local statement_timeout='30s'");
 return collectSourceAudit(client);
});}
