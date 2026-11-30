import 'server-only';
import {revalidateHtfThesis,HTF_VALIDITY_VERSION,HTF_QUOTE_MAX_AGE_MS} from './pair-research-validity';
import {query} from '@/lib/database';
import {DAILY_MONETARY_METHOD,isDailyPairPaused} from './daily-universe';
import {PAIR_RESEARCH_VERSION} from './pair-research';
import type {PairAnalysis,PairPacket,PairResearch,ResearchStatus} from './pair-research';
import {activeResearchContract} from './pair-research-contract.server';
import {buildPairPacket,type PacketContext} from './pair-packet.server';
import {pairDecisionFingerprint} from './pair-research-fingerprint';
type Reader={query:typeof query};
export async function latestPairResearchStatus(reader:Reader={query}):Promise<ResearchStatus|null>{
 const {rows}=await reader.query<ResearchStatus>("select id::text,case when status='running' and updated_at<clock_timestamp()-interval '10 minutes' then 'failed' when exists(select 1 from daily_pair_research_withdrawals w where w.run_id=daily_pair_research_runs.id) then 'partial' else status end status,reason,updated_at::text \"updatedAt\" from daily_pair_research_runs order by created_at desc,id desc limit 1");return rows[0]??null;
}
export async function readPairResearch(contextId:string,reader:Reader={query},knownAt=new Date().toISOString(),currentPacket?:PairPacket|null):Promise<Record<string,PairResearch>>{
 // Limit per pair, never per run: repeated repairs cannot hide another pair's last-good output.
 const {rows}=await reader.query<{id:string;contextId:string;packet:PairPacket;accepted:PairAnalysis[];publishedAt:string}>(`with latest as (
 select distinct on(p->>'id') r.id,r.context_id,r.packet,p,r.finished_at
 from daily_pair_research_runs r cross join lateral jsonb_array_elements(r.accepted) p
 where r.status in ('reviewed','partial') and r.finished_at<=$1 and not exists(select 1 from daily_pair_research_withdrawals w where w.run_id=r.id and w.pair_id=p->>'id' and w.created_at<=$1)
 order by p->>'id',r.finished_at desc,r.id desc)
 select id::text,context_id::text "contextId",packet,jsonb_agg(p) accepted,finished_at::text "publishedAt" from latest group by id,context_id,packet,finished_at`,[knownAt]);
 if(!rows.length)return {};
 const contract=currentPacket===null?null:await activeResearchContract();
 let current=currentPacket;
 // Explicit null reads retained publication without claiming current validation.
 if(!current&&currentPacket!==null){
  const {rows:[ctx]}=await reader.query<{payload:PacketContext['snapshot']&{snapshot:PacketContext['snapshot'];analysis:PacketContext['snapshot']['assessment']};manifest:PacketContext['manifest'];id:string}>(`select id::text,payload,manifest from instrument_context_versions where id=$1 and published_at<=$2`,[contextId,knownAt]);
  if(ctx&&contract)current=await buildPairPacket(reader,{version:{id:ctx.id},manifest:ctx.manifest,snapshot:{...ctx.payload.snapshot,...ctx.payload,assessment:ctx.payload.analysis}},knownAt,undefined,{},contract);
 }
 const out:Record<string,PairResearch&{validationPolicy?:string;validUntil?:string}>={};
 for(const run of rows)for(const analysis of run.accepted){
  if(out[analysis.id])continue;const pair=run.packet.pairs.find(p=>p.id===analysis.id),now=current?.pairs.find(p=>p.id===analysis.id);if(!pair)continue;
  const sameContract=!isDailyPairPaused(analysis.id)&&run.packet.version===PAIR_RESEARCH_VERSION&&run.packet.monetaryMethod===DAILY_MONETARY_METHOD&&!!contract&&!!now&&!!current&&run.packet.contractHash===contract.hash&&current.contractHash===contract.hash&&run.packet.methodologyHash===contract.methodologyHash&&!!analysis.invalidationCode;
  const renewed=sameContract?revalidateHtfThesis(run.packet,pair,current!,now!,analysis):null;
  const eligible=!!sameContract&&(pairDecisionFingerprint(run.packet,pair)===pairDecisionFingerprint(current!,now!)||!!renewed);
  const quote=current?.facts.find(f=>f.id==='price:'+analysis.id)?.data as {acquiredAt?:string;nativeH4BarEnd?:string}|undefined;
  const until=eligible?Math.min(Date.parse(quote?.acquiredAt??'')+(renewed?HTF_QUOTE_MAX_AGE_MS:3600000),renewed?Date.parse(quote?.nativeH4BarEnd??'')+600000:Infinity):NaN;
  out[analysis.id]={monetaryMethod:run.packet.monetaryMethod,validUntil:Number.isFinite(until)?new Date(until).toISOString():undefined,runId:run.id,contextId:run.contextId,cutoff:run.packet.cutoff,publishedAt:new Date(run.publishedAt).toISOString(),current:eligible,validationPolicy:renewed?HTF_VALIDITY_VERSION:undefined,validatedAt:eligible?knownAt:undefined,validatedContextId:eligible?contextId:undefined,horizon:run.packet.horizon,analysis:renewed??analysis,entry:now?.entry??pair.entry,missing:pair.missing};
 }
 return out;
}
