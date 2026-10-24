import '../_support/database-test.mjs';
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {readFileSync} from 'node:fs';import pg from 'pg';import {moduleUrl} from '../../scripts/server-module-loader.mjs';

const base=new pg.Pool({connectionString:process.env.DATABASE_URL}),schema='news_accept_'+randomUUID().replaceAll('-','');await base.query('create schema '+schema);
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;const db=new pg.Pool({connectionString:url.href});
try{
 for(const t of ['sources','countries','indicators','market_instruments','news_feeds','ingestion_runs','raw_documents','news_articles','news_event_clusters','news_event_threads','news_event_thread_clusters','news_event_articles','news_event_scores','news_event_countries','news_event_indicators','news_event_market_impacts','news_event_market_reactions','news_item_revisions'])await db.query('create table '+t+' (like public.'+t+' including defaults including constraints including indexes)');
 await db.query(readFileSync('database/migrations/041_news_context_versions.sql','utf8'));
 await db.query('create table news_classification_state (like public.news_classification_state including all)');
 await db.query(readFileSync('database/migrations/043_news_quality.sql','utf8'));
 await db.query(readFileSync('database/migrations/044_news_case_timelines.sql','utf8'));
 const source=randomUUID(),country=randomUUID(),raw=randomUUID(),article=randomUUID(),cluster=randomUUID(),thread=randomUUID();
 await db.query("insert into sources(id,slug,name,source_type,tier,base_url) values($1,'fixture-official','Fixture official','official',1,'https://example.com')",[source]);
 await db.query("insert into countries(id,iso2,iso3,name) values($1,'US','USA','United States')",[country]);
 await db.query("insert into raw_documents(id,source_id,original_url,canonical_url,content_hash,raw_payload,retrieved_at) values($1,$2,'https://example.com/policy','https://example.com/policy','fixture','{}',clock_timestamp()-interval '1 hour')",[raw,source]);
 await db.query("insert into news_articles(id,raw_document_id,headline,published_at,normalized_at) values($1,$2,'Policy statement',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour')",[article,raw]);
 await db.query("insert into news_event_clusters(id,title,event_type,materiality,created_at,updated_at) values($1,'Policy statement','policy',4,clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')",[cluster]);
 await db.query("insert into news_event_threads(id,thread_key,title,event_type,occurred_at,last_occurred_at,materiality,method,created_at,updated_at) values($1,'fixture','Policy statement','policy',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '2 hours',4,'manual',clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')",[thread]);
 await db.query('insert into news_event_thread_clusters values($1,$2)',[thread,cluster]);await db.query('insert into news_event_articles values($1,$2)',[cluster,article]);
 await db.query("insert into news_event_countries(event_id,country_id,relevance,impact_scope) values($1,$2,4,'direct')",[cluster,country]);
 await db.query("insert into news_event_scores(event_id,source_quality,event_significance,systemic_reach,freshness,total_score,market_moving,research_relevant,rationale,calculated_at) values($1,5,4,4,5,4,true,true,'Official classified evidence',clock_timestamp()-interval '1 hour')",[cluster]);
 await db.query("insert into news_editorial_assessments(event_id,rule_version,payload,assessed_at) values($1,'essential-news-v1',$2,clock_timestamp()-interval '1 hour')",[cluster,{disposition:'essential',reason:'Concrete policy decision',channel:'monetary-policy',caseKey:null,occurrenceKey:null,phase:'decision'}]);
 const server=await import(moduleUrl(new URL('../../lib/news/context.server.ts',import.meta.url)));
 const empty=await server.readNewsContext();assert.equal(empty,null);const computed=await server.computeNewsContext();assert.equal(computed.events.length,1);assert.equal(computed.events[0].verification,'OFFICIAL');assert.equal(computed.events[0].inputs[0].rawId,raw);
 assert.equal((await db.query('select count(*)::int n from news_context_versions')).rows[0].n,0);
 const before=new Date(Date.now()-1000),first=await server.publishNewsContext();assert.equal(await server.publishNewsContext(),first);
 const saved=await server.readNewsVersion(first),original=JSON.stringify(saved);assert.equal(saved.payload.events[0].countryScopes.US,'direct');assert.equal(await server.readNewsContext(before),null);
 await assert.rejects(db.query("update news_context_versions set rule_version='tampered'"),/immutable/);
 await db.query("update news_event_threads set materiality=5,updated_at=clock_timestamp()-interval '1 millisecond' where id=$1",[thread]);
 const second=await server.publishNewsContext();assert.notEqual(second,first);assert.equal(JSON.stringify(await server.readNewsVersion(first)),original);assert.equal((await server.readNewsContext(new Date(Date.parse((await server.readNewsVersion(second)).publishedAt)+1))).id,second);
 console.log('News acceptance passed: read-only computation, explicit publication, raw/article/thread identities, scope, known cutoffs, deduplication, immutable retained classifications and revision isolation. Retained schema: '+schema);
}catch(e){console.error(e.message);process.exitCode=1;}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
