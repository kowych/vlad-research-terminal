
import I18nText from "@/components/I18nText";
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {query} from '@/lib/database';
import {safeNewsUrl} from '@/lib/news/context';
import {occurrenceDateLabel, decisionOccurrences, isUuid, type NewsOccurrence} from '@/lib/news/developments';
import {selectedNewsVersion, NewsReadError} from '@/lib/news/read.server';
import NewsAssetTags from '@/components/NewsAssetTags';
import styles from '@/components/NewsTimeline.module.css';
export const dynamic='force-dynamic';
export default async function EventPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{publication?:string}>}) {
 const {id}=await params;if(!isUuid(id))notFound();
 const {publication}=await searchParams;
 let version;
 try {version=await selectedNewsVersion(publication);}catch(error){if(error instanceof NewsReadError)notFound();throw error;}
 const event=decisionOccurrences(version).find(e=>e.id===id);
 if(!event||!version)notFound();
 const cases=version.payload.developments!.cases.filter(c=>event.caseSlugs.includes(c.slug));
 const history=(await query<{id:string;known_at:string;payload:Omit<NewsOccurrence,'id'|'revisionId'|'knownAt'|'previousRevisionId'>}>(
  'select id::text,known_at::text,payload from news_occurrence_revisions where occurrence_id=$1 and known_at<$2 order by known_at desc,id desc limit 10',[id,event.knownAt])).rows;
 return <section className={`page-shell ${styles.detail}`}>
  <Link href={cases[0]?`/macro/cases/${cases[0].slug}?publication=${version.id}`:'/macro'}><I18nText>{"← "}</I18nText><I18nText>{cases[0]?.title??'Macro'}</I18nText></Link>
  <h1>{event.title}</h1><p className={styles.meta}><I18nText>{occurrenceDateLabel(event)}</I18nText><I18nText>{" · "}</I18nText><I18nText>{event.channel==='essential'?'Essential':'Context'}</I18nText><I18nText>{" · "}</I18nText><I18nText>{event.state[0].toUpperCase()+event.state.slice(1)}</I18nText></p>
  <NewsAssetTags decision={event.decision} explain/>
  {event.summary&&<p>{event.summary}</p>}
  {event.date.precision==='unknown'&&<p className={styles.notice}><I18nText>{"The source report date is shown where known. The action date has not been established."}</I18nText></p>}
  <div className={styles.navigation}>{cases.map(c=><Link key={c.id} href={`/macro/cases/${c.slug}?publication=${version.id}`}><I18nText>{c.title}</I18nText><I18nText>{" case →"}</I18nText></Link>)}{event.countries.map(c=><Link key={c} href={`/macro/${c.toLowerCase()}`}><I18nText>{c}</I18nText><I18nText>{" country →"}</I18nText></Link>)}</div>
  <h2><I18nText>{"Attributed claims"}</I18nText></h2>
  {event.claims.map(claim=><article className={styles.claim} key={claim.key} id={`claim-${claim.key}`}>
   <p className={styles.meta}><I18nText>{claim.speaker}</I18nText><I18nText>{" · "}</I18nText><I18nText>{claim.state}</I18nText></p><p><I18nText>{claim.text}</I18nText></p>
   <div className={styles.navigation}>{claim.articleIds.map((articleId,index)=><a href={`#source-${articleId}`} key={articleId}><I18nText>{"Evidence "}</I18nText><I18nText>{claim.articleIds.length>1?index+1:''}</I18nText><I18nText>{" ↓"}</I18nText></a>)}{claim.contradicts&&<a href={`#claim-${claim.contradicts}`}><I18nText>{"Contrary account ↓"}</I18nText></a>}</div>
  </article>)}
  {event.roles.length>0&&<><h2><I18nText>{"Roles supported by these reports"}</I18nText></h2><dl className={styles.roles}>{event.roles.map((role,index)=><div style={{display:'contents'}} key={index}><dt><I18nText>{role.role.replaceAll('-',' ')}</I18nText></dt><dd><I18nText>{role.label}</I18nText> <a href={`#claim-${role.claimKey}`} aria-label={`Evidence for ${role.label}`}><I18nText>{"↗"}</I18nText></a></dd></div>)}</dl></>}
  <h2><I18nText>{"Sources"}</I18nText></h2><p className={styles.notice}><I18nText>{"Publisher links establish provenance. Multiple reports from one publisher do not establish independent corroboration."}</I18nText></p>
  {event.evidence.map(e=><article className={styles.source} key={e.articleId} id={`source-${e.articleId}`}>
   {safeNewsUrl(e.url)?<a href={safeNewsUrl(e.url)!} target="_blank" rel="noreferrer"><I18nText>{e.source}</I18nText><I18nText>{" — "}</I18nText><I18nText>{e.title}</I18nText><I18nText>{" ↗"}</I18nText></a>:<p><I18nText>{e.source}</I18nText><I18nText>{" — "}</I18nText><I18nText>{e.title}</I18nText></p>}
   <p><I18nText>{"Publication time: "}</I18nText><I18nText>{e.publishedAt?new Date(e.publishedAt).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'}):'unknown'}</I18nText><I18nText>{e.publishedAt?' Warsaw':''}</I18nText></p>
   {e.basis==='editorial-review'&&<><p><I18nText>{e.summary}</I18nText></p><p><I18nText>{"Facts reviewed "}</I18nText><I18nText>{new Date(e.knownAt).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText><I18nText>{" Warsaw. The review date is when these facts became known locally."}</I18nText></p></>}
   {e.basis==='legacy-snapshot'&&<p><I18nText>{"Retained legacy metadata snapshot; the original input revision is unavailable."}</I18nText></p>}
  </article>)}
  {event.calendarOccurrenceId&&<p><Link href={`/calendar/${event.calendarOccurrenceId}?asOf=${encodeURIComponent(version.asOf)}`}><I18nText>{"Shared calendar release →"}</I18nText></Link></p>}
  {event.correctionReason&&<p className={styles.notice}><I18nText>{"Review correction: "}</I18nText><I18nText>{event.correctionReason}</I18nText></p>}
  <details className={styles.details}><summary><I18nText>{"Retained version and history"}</I18nText></summary>
   <p><I18nText>{"View frozen as of "}</I18nText><I18nText>{new Date(version.asOf).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText><I18nText>{" Warsaw. This occurrence version became known locally on "}</I18nText><I18nText>{new Date(event.knownAt).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText><I18nText>{" Warsaw."}</I18nText></p>
   <p><I18nText>{event.reviewed?'Claims and roles were reviewed from the cited retained source evidence.':'This occurrence retains admitted source metadata; its actor and target roles have not been reviewed.'}</I18nText></p>
   {history.map(h=><article key={h.id}><p className={styles.meta}><I18nText>{"Earlier version · known "}</I18nText><I18nText>{new Date(h.known_at).toLocaleString('en-GB',{timeZone:'Europe/Warsaw'})}</I18nText></p><p><I18nText>{h.payload.title}</I18nText></p>{h.payload.claims.map(c=><p key={c.key}><I18nText>{c.speaker}</I18nText><I18nText>{": "}</I18nText><I18nText>{c.text}</I18nText><I18nText>{" ("}</I18nText><I18nText>{c.state}</I18nText><I18nText>{")"}</I18nText></p>)}</article>)}
   {!history.length&&<p><I18nText>{"No earlier occurrence version has been retained."}</I18nText></p>}
   <Link href={`/macro/news/${version.id}`}><I18nText>{"Original shared publication →"}</I18nText></Link>
  </details>
 </section>;
}
