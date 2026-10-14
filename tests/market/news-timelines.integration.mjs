// Full-schema fixtures remain in an isolated schema; no provider calls.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const base=new pg.Pool({connectionString:process.env.DATABASE_URL});
const schema='timeline_accept_'+randomUUID().replaceAll('-','');
await base.query('create schema '+schema);
const target=new URL(process.env.DATABASE_URL);target.searchParams.set('options','-c search_path='+schema+',public');target.search=target.search.replaceAll('+','%20');
process.env.DATABASE_URL=target.href;
const db=new pg.Pool({connectionString:target.href});
const work=mkdtempSync(path.join(tmpdir(),'research-case-fixtures-'));
let phase='bootstrap';
try{
 await db.query(readFileSync('database/schema.sql','utf8'));await db.query(readFileSync('database/seed.sql','utf8'));
 const batch=JSON.parse(readFileSync('data/news-case-review-2026-10-07.json','utf8'));
 batch.reviewer='Isolated acceptance fixture';
 const source=randomUUID();await db.query("insert into sources(id,slug,name,source_type,tier,base_url) values($1,'timeline-fixture','Fixture publisher','news',2,'https://example.com')",[source]);
 const articleIds=[...new Set(batch.occurrences.flatMap(e=>e.claims.flatMap(c=>c.articleIds)))];
 const mapped=new Map(),threads=[];
 for(let index=0;index<articleIds.length;index++){
  const old=articleIds[index],article=randomUUID(),raw=randomUUID(),revision=randomUUID(),cluster=randomUUID(),thread=randomUUID();mapped.set(old,article);threads.push(thread);
  const headline='Retained fixture report '+index;
  await db.query("insert into raw_documents(id,source_id,original_url,canonical_url,content_hash,raw_payload,retrieved_at) values($1,$2,$3,$3,$4,'{}',clock_timestamp()-interval '1 hour')",[raw,source,'https://example.com/report/'+index,'fixture-'+index]);
  await db.query("insert into news_articles(id,raw_document_id,headline,summary,published_at,normalized_at) values($1,$2,$3,'Retained fixture metadata',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour')",[article,raw,headline]);
  // Keep one legacy input without a revision to exercise honest adoption.
  if(index!==1){await db.query("insert into news_item_revisions(id,article_id,original_url,headline,summary,published_at,date_quality,content_hash,raw_payload,known_at) values($1,$2,$3,$4,'Retained fixture metadata',clock_timestamp()-interval '2 hours','publisher',$5,'{}',clock_timestamp()-interval '1 hour')",[revision,article,'https://example.com/report/'+index,headline,'revision-'+index]);await db.query('update news_articles set current_revision_id=$1 where id=$2',[revision,article]);}
  await db.query("insert into news_event_clusters(id,title,event_type,occurred_at,materiality,created_at,updated_at) values($1,$2,'security',clock_timestamp()-interval '2 hours',3,clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')",[cluster,headline]);
  await db.query("insert into news_event_threads(id,thread_key,title,event_type,occurred_at,last_occurred_at,materiality,method,created_at,updated_at) values($1,$2,$3,'security',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '2 hours',3,'manual',clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')",[thread,'fixture-'+index,headline]);
  await db.query('insert into news_event_thread_clusters values($1,$2)',[thread,cluster]);await db.query('insert into news_event_articles values($1,$2)',[cluster,article]);
  await db.query("insert into news_event_scores(event_id,source_quality,event_significance,systemic_reach,freshness,total_score,market_moving,research_relevant,rationale,calculated_at) values($1,2,3,3,5,3,false,true,'Fixture retained report',clock_timestamp()-interval '1 hour')",[cluster]);
  await db.query("insert into news_editorial_assessments(event_id,rule_version,payload,assessed_at) values($1,'essential-news-v1.6',$2,clock_timestamp()-interval '1 hour')",[cluster,{disposition:'watch',reason:'Fixture security context',channel:'security',phase:'report'}]);
 }
 for(const event of batch.occurrences)for(const claim of event.claims)claim.articleIds=claim.articleIds.map(id=>mapped.get(id));
 const fixture=path.join(work,'review.json');
 function review(value){writeFileSync(fixture,JSON.stringify(value));const result=spawnSync(process.env.FX_TRACKER_PYTHON||'.venv/bin/python',['-B','ingestion/news_cases.py',fixture],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},encoding:'utf8'});assert.equal(result.status,0,'Isolated importer failed; private connection details withheld');}
 const oldId=randomUUID();await db.query("insert into news_context_versions(id,fingerprint,rule_version,as_of,published_at,payload) values($1,$2,'shared-news-evidence-v4',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '1 hour',$3)",[oldId,oldId,{rules:'shared-news-evidence-v4',events:[],health:[],truncated:false,limitations:['Old retained wording']}]);
 const server=await import(moduleUrl(new URL('../../lib/news/context.server.ts',import.meta.url)));
 const old=JSON.stringify(await server.readNewsVersion(oldId));
 // Adopt one pre-existing metadata occurrence; its review key must survive replacement evidence.
 const adoptedId=randomUUID();await db.query('insert into news_occurrences(id,identity_key) values($1,$2)',[adoptedId,'thread:'+threads[3]]);await db.query('insert into news_occurrence_legacy_links values($1,$2,clock_timestamp())',[adoptedId,threads[3]]);
 // The factual review is distinct from sparse publisher metadata.
 const reviewedArticle=mapped.get(articleIds[0]),editorialId=randomUUID();
 await db.query('insert into news_editorial_reviews(id,article_id,fingerprint,reviewer,payload) values($1,$2,$3,$4,$5)',[editorialId,reviewedArticle,editorialId,'Isolated primary review',{title:'Reviewed decision facts',brief:'Reviewed exact factual proposition, absent from feed summary.',citationUrl:'https://example.com/reviewed'}]);
 phase='review and publication';review(batch);
 const first=await server.publishNewsContext(),snapshot=await server.readNewsVersion(first),saved=JSON.stringify(snapshot);
 assert.equal(snapshot.payload.developments.cases.length,2);assert.equal(snapshot.payload.developments.occurrences.length,4);
 assert.equal(snapshot.payload.developments.occurrences.find(e=>e.reviewKey===batch.occurrences[2].key).id,adoptedId);
 const reviewedInput=snapshot.payload.developments.occurrences.find(e=>e.reviewKey===batch.occurrences[0].key).evidence[0];
 assert.equal(reviewedInput.reviewId,editorialId);assert.equal(reviewedInput.basis,'editorial-review');assert.equal(reviewedInput.summary,'Reviewed exact factual proposition, absent from feed summary.');
 assert.equal(snapshot.payload.events.length,4,'Same reviewed bridge occurrence must not duplicate in global readers');
 assert.equal(new Set(snapshot.payload.events.map(e=>e.occurrenceId)).size,4);
 const bridge=snapshot.payload.developments.occurrences.find(e=>e.title.includes('Northern Bridge'));
 assert.equal(bridge.evidence.length,2);assert.equal(new Set(bridge.evidence.map(e=>e.sourceId)).size,1);assert.equal(bridge.legacyThreadIds.length,2);assert.ok(bridge.evidence.some(e=>e.basis==='legacy-snapshot'));
 const tanker=snapshot.payload.developments.occurrences.find(e=>e.title.includes('El Gaia'));
 assert.equal(tanker.state,'contested');assert.equal(tanker.roles.some(r=>r.role==='actor'),false);
 assert.equal(snapshot.payload.events.find(e=>e.occurrenceId===tanker.id).countryScopes.IR,'spillover');
 assert.ok(snapshot.payload.developments.occurrences.every(e=>Date.parse(e.knownAt)<=Date.parse(snapshot.asOf)));
 assert.ok(snapshot.payload.developments.cases.every(e=>Date.parse(e.knownAt)<=Date.parse(snapshot.asOf)));
 assert.equal(JSON.stringify(await server.readNewsVersion(oldId)),old);
 phase='idempotency';const counts=async()=> (await db.query('select (select count(*) from news_occurrence_reviews)::int reviews,(select count(*) from news_occurrence_revisions)::int revisions,(select count(*) from news_context_versions)::int publications')).rows[0];
 const before=await counts();review(batch);assert.equal(await server.publishNewsContext(),first);assert.deepEqual(await counts(),before);
 phase='classifier thread identity churn';
 const reviewedBridgeId=bridge.id;
 const replacementThread=randomUUID(),replacementCluster=randomUUID();
 const bridgeArticle=mapped.get(articleIds[1]);
 await db.query("update news_event_clusters set status='resolved',updated_at=clock_timestamp() where id in (select cluster_id from news_event_thread_clusters where thread_id=$1)",[threads[1]]);
 await db.query("insert into news_event_clusters(id,title,event_type,occurred_at,materiality,created_at,updated_at) values($1,'New classifier thread same exact input','security',clock_timestamp()-interval '2 hours',3,clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')",[replacementCluster]);
 await db.query("insert into news_event_threads(id,thread_key,title,event_type,occurred_at,last_occurred_at,materiality,method,created_at,updated_at) values($1,$2,'New classifier thread same exact input','security',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '2 hours',3,'manual',clock_timestamp()-interval '1 hour',clock_timestamp()-interval '1 hour')",[replacementThread,replacementThread]);
 await db.query('insert into news_event_thread_clusters values($1,$2)',[replacementThread,replacementCluster]);await db.query('insert into news_event_articles values($1,$2)',[replacementCluster,bridgeArticle]);
 await db.query("insert into news_event_scores(event_id,source_quality,event_significance,systemic_reach,freshness,total_score,market_moving,research_relevant,rationale,calculated_at) values($1,2,3,3,5,3,false,true,'Changed classifier; unchanged evidence',clock_timestamp()-interval '1 hour')",[replacementCluster]);
 await db.query("insert into news_editorial_assessments(event_id,rule_version,payload,assessed_at) values($1,'essential-news-v1.7',$2,clock_timestamp()-interval '1 hour')",[replacementCluster,{disposition:'watch',reason:'Fixture classifier churn',channel:'security',phase:'report'}]);
 const churn=await server.readNewsVersion(await server.publishNewsContext());
 assert.equal(churn.payload.events.length,4);assert.equal(churn.payload.events.find(e=>e.inputs.some(i=>i.articleId===bridgeArticle)).occurrenceId,reviewedBridgeId);
 assert.equal((await db.query('select occurrence_id::text id from news_occurrence_legacy_links where thread_id=$1',[replacementThread])).rows[0].id,reviewedBridgeId);
 assert.equal(JSON.stringify(await server.readNewsVersion(first)),saved);
 phase='immutable evidence';for(const table of ['news_cases','news_case_revisions','news_occurrences','news_occurrence_reviews','news_occurrence_revisions','news_occurrence_legacy_links'])await assert.rejects(db.query('delete from '+table),/immutable/);
 // A later editorial correction is not silently applied to earlier case claims.
 await db.query('insert into news_editorial_reviews(article_id,fingerprint,reviewer,payload) values($1,$2,$3,$4)',[reviewedArticle,randomUUID(),'Later isolated correction',{title:'Later changed facts',brief:'New review content',citationUrl:'https://example.com/reviewed'}]);
 assert.equal((await server.readNewsVersion(first)).payload.developments.occurrences.find(e=>e.reviewKey===batch.occurrences[0].key).evidence[0].reviewId,editorialId);
 phase='corrected source/review and old cutoffs';const corrected=structuredClone(batch);corrected.occurrences[1].title='Corrected retained bridge report';corrected.occurrences[1].claims[0].text='Corrected proposition from a new retained fixture revision.';corrected.occurrences[1].claims[0].state='corrected';corrected.occurrences[1].correctionReason='New retained fixture evidence corrects the earlier proposition.';
 const article=corrected.occurrences[1].claims[0].articleIds[0],revision=randomUUID();
 await db.query("insert into news_item_revisions(id,article_id,original_url,headline,summary,published_at,date_quality,content_hash,raw_payload) values($1,$2,'https://example.com/corrected','Corrected fixture report','Corrected proposition',clock_timestamp()-interval '1 hour','publisher',$3,'{}')",[revision,article,'corrected-'+revision]);await db.query('update news_articles set current_revision_id=$1 where id=$2',[revision,article]);
 review(corrected);const second=await server.publishNewsContext(),newer=await server.readNewsVersion(second);assert.notEqual(second,first);
 const next=newer.payload.developments.occurrences.find(e=>e.id===bridge.id);assert.equal(next.previousRevisionId,churn.payload.developments.occurrences.find(e=>e.id===bridge.id).revisionId);assert.equal(next.state,'corrected');assert.equal(next.correctionReason,corrected.occurrences[1].correctionReason);assert.ok(next.evidence.some(e=>e.revisionId===revision));
 assert.equal(JSON.stringify(await server.readNewsVersion(first)),saved);assert.equal(JSON.stringify(await server.readNewsVersion(oldId)),old);
 const {readDevelopments}=await import(moduleUrl(new URL('../../lib/news/developments.server.ts',import.meta.url)));
 const historical=await readDevelopments(snapshot.asOf);assert.equal(historical.occurrences.find(e=>e.id===bridge.id).title,bridge.title);
 phase='adopted stable key with replacement evidence';
 const replacement=structuredClone(corrected),replacementArticle=randomUUID(),replacementRaw=randomUUID();
 await db.query("insert into raw_documents(id,source_id,original_url,canonical_url,content_hash,raw_payload) values($1,$2,'https://example.com/replacement','https://example.com/replacement',$3,'{}')",[replacementRaw,source,'replacement-'+replacementRaw]);
 await db.query("insert into news_articles(id,raw_document_id,headline,summary) values($1,$2,'Replacement retained report','Replacement fixture proposition')",[replacementArticle,replacementRaw]);
 replacement.occurrences[2].claims[0].articleIds=[replacementArticle];replacement.occurrences[2].claims[0].state='corrected';replacement.occurrences[2].correctionReason='Replacement retained evidence for the same reviewed occurrence.';review(replacement);
 const third=await server.publishNewsContext(),replaced=await server.readNewsVersion(third);assert.equal(replaced.payload.developments.occurrences.length,4);assert.equal(replaced.payload.developments.occurrences.find(e=>e.reviewKey===batch.occurrences[2].key).id,adoptedId);
 phase='failure and read-only behavior';const bad=structuredClone(batch);bad.cases[0].countries=['XX'];writeFileSync(fixture,JSON.stringify(bad));const failed=spawnSync('.venv/bin/python',['-B','ingestion/news_cases.py',fixture],{env:process.env,encoding:'utf8'});assert.notEqual(failed.status,0);assert.equal((await server.readNewsContext()).id,third);
 const readCounts=await counts();await server.readNewsContext();await server.readNewsVersion(first);await readDevelopments(newer.asOf);assert.deepEqual(await counts(),readCounts);
 console.log('PASS timeline acceptance: fresh 66-table schema, 4 distinct occurrences/2 cases, supported exact evidence, same-origin duplicates, disputed accounts, immutable history/as-of, correction, retry, failure and pure reads. Retained schema: '+schema);
}catch(error){console.error('Timeline acceptance failed at '+phase+': '+error.message);process.exitCode=1;}
finally{await db.end();await base.end();await globalThis.macroPool?.end();}
