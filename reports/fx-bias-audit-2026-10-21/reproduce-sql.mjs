// Creates and retains a separate audit schema. Reads production budget/source status; never changes it.
import '../../scripts/macro-worker-env.mjs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {randomUUID} from 'node:crypto';import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
const root=new URL('../../',import.meta.url);
const schema='fx_bias_audit_'+randomUUID().replaceAll('-',''),url=new URL(process.env.DATABASE_URL);
const admin=new pg.Pool({connectionString:url.href});url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href});
try{
 await admin.query('create schema '+schema);
 for(const table of ['observations','economy_source_series','economies','sources','news_feeds','news_item_revisions','fundamental_assessment_runs','fx_tracker_refresh_jobs','instrument_context_versions'])await db.query(`create table ${table} (like public.${table} including all)`);
 await db.query("create function preserve_fundamental_evidence() returns trigger language plpgsql as $$begin raise exception 'Immutable evidence';end $$");
 await db.query(await readFile(new URL('database/migrations/062_daily_pair_research.sql',root),'utf8'));
 const {readPairResearch}=await import(moduleUrl(new URL('lib/research/pair-research-store.server.ts',root)));
 const plan=JSON.parse(await readFile(new URL('evidence.json',import.meta.url),'utf8')).plan;
 const contextId=randomUUID(),cutoff='2026-10-21T08:00:00Z';
 await db.query("insert into instrument_context_versions(id,fingerprint,horizon,rule_version,as_of,manifest,payload) values($1,$2,'audit','audit',$3,'{}','{}')",[contextId,randomUUID().replaceAll('-','').repeat(2),cutoff]);
 const accepted=plan.packet.pairs.map(p=>({id:p.id,priceBias:'neutral',monetary:p.monetary,invalidationCode:'d1-state-changes'}));
 async function seed(pairs,rows,index){
 const id=randomUUID(),fingerprint=randomUUID().replaceAll('-','').repeat(2),at=new Date(Date.parse(cutoff)+index*1000).toISOString();
 await db.query("insert into fundamental_assessment_runs(id,cutoff,evidence_hash,rubric_version,packet) values($1,$2,$3,'audit','{}')",[id,cutoff,fingerprint]);
 await db.query("insert into daily_pair_research_runs(id,context_id,fingerprint,status,packet,prompts,model,accepted,created_at,finished_at) values($1,$2,$3,'reviewed',$4,'{}','synthetic-audit',$5,$6,$6)",[id,contextId,fingerprint,{...plan.packet,cutoff,contextId,pairs},JSON.stringify(rows),at]);return id;}
 const original=await seed(plan.packet.pairs,accepted,0);
 const before=await readPairResearch(contextId,{query:(...args)=>db.query(...args)});
 for(let i=1;i<=31;i++)await seed(plan.packet.pairs.filter(p=>p.id==='gbp-usd'),accepted.filter(p=>p.id==='gbp-usd'),i);
 const after=await readPairResearch(contextId,{query:(...args)=>db.query(...args)});
 const budget=(await admin.query("with calls as (select coalesce(t.actual_microusd,r.reserved_microusd) cost from fundamental_ai_budget_events r left join fundamental_ai_budget_events t on t.invocation_id=r.invocation_id and t.phase in ('completed','failed') where r.phase='reserved' and (r.created_at at time zone 'UTC')::date=(clock_timestamp() at time zone 'UTC')::date) select coalesce(sum(cost),0)::int spent from calls")).rows[0];
 const refresh=(await admin.query('select st.*,s.slug source_slug,x.external_id from macro_series_refresh_state st join source_series x on x.id=st.source_series_id join sources s on s.id=x.source_id')).rows;
 const result={schema,original,counts:{before:Object.keys(before).length,after:Object.keys(after).length,storedRuns:32},missing:Object.keys(before).filter(k=>!after[k]),spentMicrousd:budget.spent,remainingMicrousd:250000-budget.spent,fullChainBound:plan.bounds.total,refresh};
 await writeFile('/private/tmp/fx-bias-audit-sql-recheck-'+Date.now()+'.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify({...result,refresh:refresh.length},null,2));
}finally{await db.end();await admin.end();await globalThis.macroPool?.end();}
