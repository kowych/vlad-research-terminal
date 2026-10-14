import 'server-only';
import {createHash} from 'node:crypto';
import {query} from '@/lib/database';
import type {NewsEvent, NewsInput} from './context';
import type {Developments, NewsCase, NewsOccurrence, TimelineEvidence} from './developments';

type Body = Omit<NewsOccurrence, 'id' | 'revisionId' | 'knownAt' | 'previousRevisionId'>;
type Review = {id: string; occurrence_id: string; payload: Body; known_at: string};
type Revision = {id: string; occurrence_id: string; previous_revision_id: string | null; payload: Body; known_at: string};
const dbIso=(value:string)=>value.replace(' ','T').replace(/([+-]\d{2})$/, '$1:00');
const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function sourceEvidence(input: NewsInput, at: string, run: typeof query): Promise<TimelineEvidence | null> {
 const row = (await run<{title: string; summary: string | null; revision_id: string | null; review_id: string | null; known_at: string; published_at: string | null; url: string}>(`
  select coalesce(er.payload->>'title',rv.headline,a.headline) title,
   coalesce(er.payload->>'brief',rv.summary,a.summary) summary,
   rv.id::text revision_id,er.id::text review_id,
   coalesce(er.checked_at,rv.known_at,a.normalized_at)::text known_at,
   coalesce((er.payload->>'publisherTime')::timestamptz,rv.published_at,a.published_at)::text published_at,
   coalesce(er.payload->>'citationUrl',rv.original_url,raw.original_url) url
  from news_articles a join raw_documents raw on raw.id=a.raw_document_id
  left join news_item_revisions rv on rv.id=$2 and rv.article_id=a.id
  left join news_editorial_reviews er on er.id=$3 and er.article_id=a.id
  where a.id=$1 and a.normalized_at<=$4 and raw.retrieved_at<=$4
   and (rv.known_at is null or rv.known_at<=$4) and (er.checked_at is null or er.checked_at<=$4)`,
  [input.articleId, input.revisionId ?? null, input.reviewId ?? null, at])).rows[0];
 if (!row || (input.revisionId && !row.revision_id) || (input.reviewId && !row.review_id)) return null;
 // Feed check times belong to publication health, not immutable semantic inputs.
 const {feedCheckedAt: _check, ...reference} = input; void _check;
 return {...reference, title: row.title, summary: row.summary, url: row.url,
  publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  knownAt: new Date(row.known_at).toISOString(), basis: row.review_id ? 'editorial-review' : row.revision_id ? 'item-revision' : 'legacy-snapshot'};
}

async function saveRevision(id: string, body: Body, reviewId: string | null, run: typeof query) {
 const hash = fingerprint({body, reviewId});
 const previous = (await run<{id: string}>('select id::text from news_occurrence_revisions where occurrence_id=$1 order by known_at desc,id desc limit 1', [id])).rows[0];
 await run(`insert into news_occurrence_revisions(occurrence_id,review_id,previous_revision_id,fingerprint,payload)
  values($1,$2,$3,$4,$5) on conflict(occurrence_id,fingerprint) do nothing`, [id,reviewId,previous?.id ?? null,hash,body]);
}

// Called only by the explicit publisher, inside its consistent transaction.
export async function persistDevelopments(events: NewsEvent[], at: string, run: typeof query): Promise<void> {
 const links = (await run<{thread_id: string; occurrence_id: string}>('select thread_id::text,occurrence_id::text from news_occurrence_legacy_links where known_at<=$1',[at])).rows;
 const mapped = new Map(links.map(r => [r.thread_id,r.occurrence_id]));
 const reviews = (await run<Review>(`select distinct on(occurrence_id) id::text,occurrence_id::text,payload,known_at::text
  from news_occurrence_reviews where known_at<=$1 order by occurrence_id,known_at desc,id desc`,[at])).rows;
 // A classifier version changes thread IDs, not the exact retained source
 // occurrence already reviewed by the operator. Rebind only identical evidence
 // to one unambiguous reviewed occurrence; changed facts require another review.
 for (const event of events) {
  if (mapped.has(event.id)) continue;
  const inputs: TimelineEvidence[] = [];
  for (const input of event.inputs) {const captured=await sourceEvidence(input,at,run);if(captured)inputs.push(captured);}
  if (inputs.length !== event.inputs.length || !inputs.length) continue;
  const matches=reviews.filter(review=>inputs.every(input=>review.payload.evidence.some(old=>
   old.articleId===input.articleId && old.revisionId===input.revisionId && old.reviewId===input.reviewId &&
   (old.revisionId||old.reviewId||old.title===input.title&&old.summary===input.summary&&old.url===input.url)
  )));
  if (matches.length!==1) continue;
  const id=matches[0].occurrence_id;
  await run('insert into news_occurrence_legacy_links(occurrence_id,thread_id) values($1,$2) on conflict(thread_id) do nothing',[id,event.id]);
  mapped.set(event.id,id);
 }
 const reviewed = new Set(reviews.map(r => r.occurrence_id));
 for (const review of reviews) {
  const essential = events.some(e => mapped.get(e.id) === review.occurrence_id && e.relevance === 'MARKET_MOVING');
  const legacyThreadIds=[...new Set([...review.payload.legacyThreadIds,...[...mapped].filter(([,id])=>id===review.occurrence_id).map(([thread])=>thread)])].sort();
  await saveRevision(review.occurrence_id, {...review.payload,legacyThreadIds,channel:essential?'essential':review.payload.channel}, review.id, run);
 }
 for (const event of events) {
  let id = mapped.get(event.id);
  if (id && reviewed.has(id)) continue;
  if (!id) {
   // Retain the supported exact thread grouping; do not invent a fuzzy identity.
   const key = 'thread:' + event.id;
   await run('insert into news_occurrences(identity_key) values($1) on conflict(identity_key) do nothing',[key]);
   id = (await run<{id: string}>('select id::text from news_occurrences where identity_key=$1',[key])).rows[0].id;
   await run('insert into news_occurrence_legacy_links(occurrence_id,thread_id) values($1,$2) on conflict(thread_id) do nothing',[id,event.id]);
  }
  const evidence: TimelineEvidence[] = [];
  for (const input of event.inputs) {const captured = await sourceEvidence(input,at,run); if (captured) evidence.push(captured);}
  if (!evidence.length) continue;
  const body: Body = {title: event.title,summary: event.editorial?.brief ?? '',actionType: event.eventType,phase: event.editorial?.phase ?? 'report',
   date: event.editorial?.reviewId&&event.editorial.actionDate ? {precision:'date',day:event.editorial.actionDate,basis:'Explicit retained editorial review'} : {precision:'unknown',day:null,basis:'Source publication time does not establish occurrence time'},
   reportedAt: event.timeBasis === 'unknown' ? null : event.occurredAt,
   channel: event.relevance === 'MARKET_MOVING' ? 'essential' : 'context',state:'reported',caseSlugs:[],
   countries:event.countryIso2,roles:[],claims:evidence.map(e => ({key:e.articleId,speaker:e.source,text:e.title,state:'reported',articleIds:[e.articleId]})),
   evidence,legacyThreadIds:[event.id],reviewed:false,
   ...(event.editorial?.calendarOccurrenceId ? {calendarOccurrenceId:event.editorial.calendarOccurrenceId} : {})};
  await saveRevision(id,body,null,run);
 }
}

export async function readDevelopments(at: string, run: typeof query = query, activeThreads?: string[]): Promise<Developments> {
 const caseRows = (await run<{id:string;slug:string;revision_id:string;payload:Omit<NewsCase,'id'|'slug'|'revisionId'|'knownAt'>;known_at:string}>(`
  select c.id::text,c.slug,r.id::text revision_id,r.payload,r.known_at::text
  from news_cases c join lateral(select * from news_case_revisions where case_id=c.id and known_at<=$1 order by known_at desc,id desc limit 1) r on true
  where c.created_at<=$1 order by c.slug`,[at])).rows;
 const cases: NewsCase[] = caseRows.map(r => ({...r.payload,id:r.id,slug:r.slug,revisionId:r.revision_id,knownAt:dbIso(r.known_at)}));
 const rows = (await run<Revision>(`select * from (select distinct on(occurrence_id) id::text,occurrence_id::text,previous_revision_id::text,payload,known_at::text
  from news_occurrence_revisions where known_at<=$1 order by occurrence_id,known_at desc,id desc) current
  where (payload->>'reportedAt' is null or (payload->>'reportedAt')::timestamptz >= $1::timestamptz-interval '45 days')
  order by known_at desc,occurrence_id limit 501`,[at])).rows;
 const occurrences: NewsOccurrence[] = rows.slice(0,500).map(r => ({...r.payload,id:r.occurrence_id,revisionId:r.id,
  previousRevisionId:r.previous_revision_id,knownAt:dbIso(r.known_at)}));
 const selected=activeThreads?occurrences.filter(e=>e.reviewed||e.legacyThreadIds.some(id=>activeThreads.includes(id))):occurrences;
 return {schemaVersion:1,cases,occurrences:selected,truncated:rows.length>500,windowDays:45};
}

export function attachOccurrenceIds(events: NewsEvent[], developments: Developments): NewsEvent[] {
 const byThread = new Map(developments.occurrences.flatMap(e => e.legacyThreadIds.map(id => [id,e] as const)));
 const projected=events.map(event => {
  const occurrence = byThread.get(event.id);
  if (!occurrence) return event;
  // Reviewed action roles replace legacy keyword geography for that occurrence.
  return {...event,occurrenceId:occurrence.id,...(occurrence.reviewed ? {
   title:occurrence.title,countryIso2:occurrence.countries,
   countryScopes:Object.fromEntries(occurrence.countries.map(c => [c,occurrence.roles.some(r=>r.country===c&&['actor','target','location'].includes(r.role))?'direct' as const:'spillover' as const])),
   ...(event.editorial?{editorial:{...event.editorial,brief:occurrence.summary}}:{})
  } : {})};
 });
 const grouped=new Map<string,NewsEvent>();
 for(const event of projected){
  const key=event.occurrenceId??event.id,previous=grouped.get(key);
  if(!previous){grouped.set(key,event);continue;}
  const inputs=[...previous.inputs,...event.inputs].filter((input,index,list)=>list.findIndex(i=>i.articleId===input.articleId)===index);
  grouped.set(key,{...previous,inputs,sourceCount:new Set(inputs.map(i=>i.sourceId)).size,
   sourceName:[...new Set(inputs.map(i=>i.source))].join(' · '),clusterIds:[...new Set([...previous.clusterIds,...event.clusterIds])],
   relevance:previous.relevance==='MARKET_MOVING'||event.relevance==='MARKET_MOVING'?'MARKET_MOVING':'RESEARCH_SIGNAL'});
 }
 return [...grouped.values()];
}
