import 'server-only';
import {DAILY_MONETARY_METHOD,DAILY_CURRENCIES,PAUSED_DAILY_PAIRS,NZD_ANALYSIS_PAUSED} from '../research/daily-universe';
import {createHash} from 'node:crypto';
import {imagePublicationAllowed} from '../journal/media';
import type {query} from '../database';
import {readJournal,readJournalOverview,readJournalFile} from '../journal/repository.server';
import {JOURNAL_KIND} from '../journal/contracts';
import {publicIdea} from '../journal/public';
import {researchPosts,dailyNotes} from '../content';
import {journalMonth} from '../journal/model';
import type {Idea,AuthorVersion} from '../journal/model';
import {allowedEcbStatistic} from './statistics';
import type {PublicSnapshot,PublicPolicy,PublicStatistic} from './snapshot';
import {savedPublication} from '../translation/author.server';
// Only current, explicitly published author content. Raw private revisions are never traversed.
export function exportIdea(input:Idea,months:string[],media:Record<string,string>={}):Idea{
 const current={...input,history:undefined,translationHistory:undefined,entries:input.entries.map(e=>({...e,history:undefined,translationHistory:undefined})),followUps:input.followUps.map(f=>({...f,history:undefined,translationHistory:undefined}))};
 const idea=publicIdea(current),allowed=idea.months.filter(m=>months.includes(m));
 const images=(items:Idea['images'],recordId:string)=>items.flatMap(i=>{const url=media[recordId+'|'+i.id]??media[i.id];return url?[{id:i.id,name:i.name,url}]:[];});
 const author=(a:AuthorVersion)=>{delete a.translationHistory;if(a.translation?.sourceRevision!==(a.revision??1))delete a.translation;};
 if(idea.review){delete idea.review.history;author(idea.review);}
 for(const event of idea.activity??[])if(event.kind==='review'){delete event.review.history;author(event.review);}
 idea.months=allowed;delete idea.history;author(idea);idea.images=images(idea.images,idea.id);
 for(const e of idea.entries){e.riskR=input.entries.find(old=>old.id===e.id)?.riskR===1||e.riskR===1?1:null;delete e.history;author(e);e.images=images(e.images,e.id);e.daily={state:'unavailable',signal:null,explanation:null,asOf:null,sourceId:null,reason:'Market evidence is not included in this public snapshot.'};}
 for(const f of idea.followUps){delete f.history;author(f);f.images=images(f.images,f.id);}
 return idea;
}
export async function createPublicSnapshot(client:{query:typeof query},at=new Date(),writeMedia?:(bytes:Buffer,hash:string,mime:string)=>Promise<string>):Promise<PublicSnapshot>{
 const asOf=at.toISOString(),month=journalMonth(asOf),run:typeof query=(...args)=>client.query(...args);
 const {rows:months}=await client.query<{month:string}>(`select distinct to_char(m.month,'YYYY-MM') as "month" from journal_months m join journal_memberships j on j.month_id=m.id join position_dashboards d on d.id=j.dashboard_id where m.is_public and m.owner_key='local-owner' and d.owner_key=m.owner_key and d.instrument_slug=m.instrument_slug and d.content->>'kind'=$1 and d.content->'idea'->>'isPublic'='true' and d.content->'idea'->'months' ? to_char(m.month,'YYYY-MM') order by 1`,[JOURNAL_KIND]);
 const overviews:PublicSnapshot['journal']['overviews']={},views:PublicSnapshot['journal']['views']={};
 const byIdea=new Map<string,string[]>();
 for(const m of months){const overview=await readJournalOverview(m.month,false,run);for(const row of overview.instruments)if(row.summary){delete row.summary.translationHistory;if(row.summary.translation?.sourceRevision!==(row.summary.revision??1))delete row.summary.translation;}overviews[m.month]=overview;for(const row of overview.instruments){const view=await readJournal(row.instrumentId,m.month,true,run);views[row.instrumentId+'|'+m.month]={journal:null,ideas:view.ideas.filter(i=>i.isPublic===true),versions:{},instruments:[row.instrumentId]};for(const idea of view.ideas.filter(i=>i.isPublic===true))byIdea.set(idea.id,[...new Set([...(byIdea.get(idea.id)??[]),m.month])]);}}
 const media:Record<string,string>={};
 if(writeMedia)for(const view of Object.values(views))for(const idea of view.ideas){
  for(const record of [idea,...idea.entries,...idea.followUps])for(const image of record.images){
   const file=await readJournalFile(image.id,false,run,{ideaId:idea.id,kind:record.id===idea.id?'idea':idea.entries.some(e=>e.id===record.id)?'entry':'followup',id:record.id});if(!file)continue;
   const hash=createHash('sha256').update(file.bytes).digest('hex');if(imagePublicationAllowed(image,hash))media[record.id+'|'+image.id]=await writeMedia(file.bytes,hash,file.mime_type);
  }
 }
 for(const view of Object.values(views))view.ideas=view.ideas.map(i=>exportIdea(i,byIdea.get(i.id)??[],media));
 // Only timestamps of IDs already admitted by public memberships/visibility.
 // Never substitute snapshot preparation time for an unknown save date.
 const {rows:saved}=await client.query<{id:string;at:string}>(`select id::text,to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') at from position_dashboards where id=any($1::uuid[]) and owner_key='local-owner' and content->>'kind'=$2 and content->'idea'->>'isPublic'='true'`,[[...byIdea.keys()],JOURNAL_KIND]);
 const savedAt=Object.fromEntries(saved.map(row=>[row.id,row.at]));
 const {rows:series}=await client.query<{id:string;country:string;name:string;source:'BIS'|'ECB';externalId:string;unit:string}>(`select ss.id::text,case when s.slug='ecb-data-portal' then 'EA' else c.iso2 end country,coalesce(ss.display_name,i.name) name,case when s.slug='bis-policy-rates' then 'BIS' else 'ECB' end source,ss.external_id "externalId",coalesce(ss.unit,i.unit) unit from source_series ss join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id left join countries c on c.id=ss.country_id where (s.slug='bis-policy-rates' and ss.external_id=any($1::text[])) or(s.slug='ecb-data-portal' and ss.external_id='FM.B.U2.EUR.4F.KR.DFR.LEV') order by country`,[['D.NZ','D.AU','D.US','D.JP','D.GB','D.CA','D.CH','D.PL']]);
 const policies:PublicPolicy[]=[];
 for(const s of series){const {rows:points}=await client.query<{date:string;value:number}>(`select date,value from(select distinct on(period_start) period_start::text date,value::float8 value from observations where source_series_id=$1 and period_start<=($2::timestamptz at time zone 'UTC')::date and ingested_at<=$2 and (published_at is null or published_at<=$2) and (as_of_date is null or as_of_date<=($2::timestamptz at time zone 'UTC')::date) and value is not null and value::text not in ('NaN','Infinity','-Infinity') order by period_start desc,as_of_date desc nulls last,ingested_at desc,id desc limit 32)p order by date`,[s.id,asOf]);if(points.length)policies.push({country:s.country,name:s.name,source:s.source,sourceUrl:s.source==='BIS'?'https://data.bis.org/topics/CBPOL':'https://data.ecb.europa.eu/data/datasets/FM/FM.B.U2.EUR.4F.KR.DFR.LEV',externalId:s.externalId,unit:s.unit,points});}
 const statistics:PublicStatistic[]=policies.map(p=>({...p,slug:p.source==='BIS'?'policy-benchmark-rate':'deposit-facility-rate',frequency:'daily',sampling:'saved'}));
 const {rows:ecb}=await client.query<{id:string;country:string;slug:string;name:string;externalId:string;unit:string;frequency:string}>(`select ss.id::text,coalesce(c.iso2,'EA') country,i.slug,coalesce(ss.display_name,i.name) name,ss.external_id "externalId",coalesce(ss.unit,i.unit) unit,coalesce(ss.frequency,i.frequency) frequency from source_series ss join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id left join countries c on c.id=ss.country_id where s.slug='ecb-data-portal' and i.slug in ('fx-usd','policy-rate') order by country,ss.external_id`);
 for(const row of ecb.filter(allowedEcbStatistic)){
  // One actual saved observation per month, preserving its date and vintage cutoff.
  // This keeps up to20 years of chart history bounded without inventing values.
  const {rows:points}=await client.query<{date:string;value:number}>(`select date,value from(select distinct on(date_trunc('month',period_start)) period_start::text date,value::float8 value from observations where source_series_id=$1 and period_start<=($2::timestamptz at time zone 'UTC')::date and ingested_at<=$2 and (published_at is null or published_at<=$2) and (as_of_date is null or as_of_date<=($2::timestamptz at time zone 'UTC')::date) and value is not null and value::text not in ('NaN','Infinity','-Infinity') order by date_trunc('month',period_start) desc,period_start desc,as_of_date desc nulls last,ingested_at desc,id desc limit 240)p order by date`,[row.id,asOf]);
  if(points.length)statistics.push({country:row.country,slug:row.slug,name:row.name,source:'ECB',sourceUrl:'https://data.ecb.europa.eu/data/datasets/'+row.externalId.split('.')[0]+'/'+row.externalId,externalId:row.externalId,unit:row.unit,frequency:row.frequency,sampling:'monthly',points});
 }
 const author=(p:AuthorVersion,keys:string[])=>({revision:p.revision??1,sourceLanguage:p.sourceLanguage??'ru',...(p.translation?.sourceRevision===(p.revision??1)?{translation:{sourceRevision:p.translation.sourceRevision,targetLanguage:p.translation.targetLanguage,fields:Object.fromEntries(keys.filter(k=>typeof p.translation!.fields[k]==='string').map(k=>[k,p.translation!.fields[k]]))}}:{})});
 const research=await Promise.all(researchPosts.map(async p=>{const translated=await savedPublication('research',p,run);return {slug:p.slug,title:p.title,summary:p.summary,category:p.category,publishedAt:p.publishedAt,status:p.status,thesis:p.thesis,catalysts:[...p.catalysts],invalidation:p.invalidation,...author(translated,['title','summary','thesis','invalidation',...p.catalysts.map((_,i)=>'catalyst'+i)])};}));
 const notes=await Promise.all(dailyNotes.map(async p=>({slug:p.slug,title:p.title,summary:p.summary,publishedAt:p.publishedAt,tags:[...p.tags],...author(await savedPublication('note',p,run),['title','summary'])})));
 return {analysisPolicy:{monetaryMethod:DAILY_MONETARY_METHOD,currencies:[...DAILY_CURRENCIES],pausedPairs:[...PAUSED_DAILY_PAIRS],reason:NZD_ANALYSIS_PAUSED},schemaVersion:1,asOf,month,journal:{overviews,views,savedAt},policies,statistics,research,notes};
}
