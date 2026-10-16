import 'server-only';
import type {query} from '@/lib/database';
type MonetaryReader={query:typeof query};
import {databaseTransaction} from '@/lib/database';
import registry from '@/data/currency-economies.json';
import method from '@/data/monetary-support-v1.json';
import {createHash} from 'node:crypto';
import {calendarMonthShift,monetaryScores,asOf,median} from './fundamental-pair-study.mjs';
export const monetaryHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export type MonetaryPoint={id:string;date:string;value:number;knownAt:string;vintage:string|null;publishedAt:string|null;snapshotIds:string[]};
export type MonetaryRow={economy:string;currency:string;rate:number;change:number;score:number;unroundedScore:number;scoreChange:number;source:string;sourceUrl:string;period:string;evidence:MonetaryPoint[];definition:unknown};
export type MonetaryPacket={version:string;cutoff:string;method:typeof method;methodHash:string;universe:string[];rows:MonetaryRow[];issues:string[];calculations:unknown;fingerprint:string};
export type MonetaryBoard={status:'reviewed'|'pending';cutoff:string;publicationId:string|null;rows:MonetaryRow[];issues:string[];method:typeof method};
export async function collectMonetaryPacket(client:MonetaryReader,at=new Date()):Promise<MonetaryPacket>{
 const cutoff=at.toISOString(),today=cutoff.slice(0,10),dates=[today,calendarMonthShift(today,-6),calendarMonthShift(today,-12)];
 const {rows}=await client.query<{economy:string;currency:string;source:string;sourceUrl:string;external:string;unit:string;definition:unknown;checkedAt:string|null;status:string|null;reference:string;id:string|null;date:string|null;value:number|null;knownAt:string|null;vintage:string|null;publishedAt:string|null;snapshotIds:string[];native:unknown}>(`
 with series as(select e.slug economy,e.currency_code currency,ss.id,s.slug source,s.base_url source_url,ss.external_id,ss.unit,x.definition,st.checked_at,st.status
  from source_series ss join sources s on s.id=ss.source_id join economy_source_series x on x.source_series_id=ss.id
  join economies e on e.id=x.economy_id left join macro_series_refresh_state st on st.source_series_id=ss.id
  where (s.slug='bis-policy-rates' and e.slug=any($2::text[])) or(e.slug='euro-area' and s.slug='ecb-data-portal' and ss.external_id='FM.B.U2.EUR.4F.KR.DFR.LEV'))
 select s.economy,s.currency,s.source,s.source_url "sourceUrl",s.external_id external,s.unit,s.definition,s.checked_at::text "checkedAt",s.status,
 d::text reference,o.id::text id,o.period_start::text date,o.value::float8 value,o.ingested_at::text "knownAt",o.as_of_date::text vintage,o.published_at::text "publishedAt",coalesce(o.raw_payload->'snapshotIds','[]') "snapshotIds",o.raw_payload->'sourceMetadata' native
 from series s cross join unnest($3::date[]) d left join lateral(
 select * from observations z where z.source_series_id=s.id and z.period_start<=d and z.value is not null
 and z.ingested_at<=$1 and (z.published_at is null or z.published_at<=$1) and (z.as_of_date is null or z.as_of_date<=($1::timestamptz at time zone 'UTC')::date)
 order by z.period_start desc,z.as_of_date desc nulls last,z.ingested_at desc,z.id desc limit 1) o on true order by s.economy,d desc`,[cutoff,method.universe,dates]);
 const issues:string[]=[],cards:MonetaryRow[]=[];
 for(const e of registry.economies){
  const facts=rows.filter(r=>r.economy===e.slug);
  if(facts.length!==3){issues.push(e.currency+': policy history missing');continue;}
  if(facts.some(r=>r.currency!==e.currency||r.unit!=='percent per annum'||!r.id||!r.date||r.value===null||!Number.isFinite(r.value)||!r.knownAt||!r.snapshotIds.length)){
   issues.push(e.currency+': policy evidence incomplete');continue;
  }
  const first=facts[0];
  if(!first.checkedAt||Date.parse(first.checkedAt)>Date.parse(cutoff)||Date.parse(cutoff)-Date.parse(first.checkedAt)>method.maximumCheckAgeHours*3600000||!['updated','unchanged'].includes(first.status??''))issues.push(e.currency+': source check due');
  if(e.currency!=='EUR'&&facts.some(r=>!asOf([{date:r.date!,value:r.value!}],r.reference,method.maximumReferenceAgeDays)))issues.push(e.currency+': reference gap');
  const points=facts.map(r=>({id:r.id!,date:r.date!,value:r.value!,knownAt:r.knownAt!,vintage:r.vintage,publishedAt:r.publishedAt,snapshotIds:r.snapshotIds}));
  cards.push({economy:e.slug,currency:e.currency,rate:points[0].value,change:points[0].value-points[1].value,
   score:0,unroundedScore:0,scoreChange:0,source:first.source,sourceUrl:first.sourceUrl,period:points[0].date,evidence:points,
   definition:{source:first.definition,compilation:first.native,continuity:e.currency==='EUR'?'effective-until-next-published-change':'daily-reference',excluded:method.factorsExcluded}});
 }
 if(!issues.length&&cards.length===7){
  const rates=Object.fromEntries(cards.map(c=>[c.currency,c.rate])),changes=Object.fromEntries(cards.map(c=>[c.currency,c.change]));
  const scores=monetaryScores(rates,changes,method),prior=monetaryScores(Object.fromEntries(cards.map(c=>[c.currency,c.evidence[1].value])),Object.fromEntries(cards.map(c=>[c.currency,c.evidence[1].value-c.evidence[2].value])),method);
  for(const c of cards){c.unroundedScore=scores[c.currency];c.score=Math.round(c.unroundedScore*10)/10;c.scoreChange=Math.round((c.unroundedScore-prior[c.currency])*10)/10;}
 }
 const levelValues=cards.map(c=>c.rate).sort((a,b)=>a-b),changeValues=cards.map(c=>c.change).sort((a,b)=>a-b),medianRate=median(levelValues),medianChange=median(changeValues);
 const calculations=issues.length?null:{comparisonSet:'all seven currencies, including the currency being assessed; one common median for every row',levelValues,changeValues,medianRate,medianChange,checks:cards.map(c=>{const levelTerm=method.levelCoefficient*(c.rate-medianRate),changeTerm=method.changeCoefficient*(c.change-medianChange),expected=Math.max(0,Math.min(10,method.center+levelTerm+changeTerm));if(!issues.length&&Math.abs(expected-c.unroundedScore)>1e-9)throw Error('Independent arithmetic check failed');return {currency:c.currency,center:method.center,levelTerm,changeTerm,unroundedScore:expected,roundedScore:Math.round(expected*10)/10};})};
 const methodHash=monetaryHash(method),fingerprint=monetaryHash({methodHash,rows:cards,issues,calculations});
 return {version:'monetary-evidence-v1',cutoff,method,methodHash,universe:method.universe,rows:cards,issues,calculations,fingerprint};
}
export async function readMonetaryBoardFromClient(client:MonetaryReader,at=new Date()):Promise<MonetaryBoard>{
 const packet=await collectMonetaryPacket(client,at);
 const {rows:[publication]}=await client.query<{id:string;payload:{fingerprint:string;methodHash:string;rows:MonetaryRow[]};publishedAt:string}>(`select id::text,payload,published_at::text "publishedAt" from fundamental_ranking_publications where payload->>'kind'='monetary-support' and published_at<=$1 order by published_at desc,id desc limit 1`,[packet.cutoff]);
 const current=!packet.issues.length&&!!publication&&publication.payload.fingerprint===packet.fingerprint&&publication.payload.methodHash===packet.methodHash&&Date.parse(packet.cutoff)-Date.parse(publication.publishedAt)<=method.publicationMaxAgeHours*3600000;
 return {status:current?'reviewed':'pending',cutoff:packet.cutoff,publicationId:current?publication.id:null,rows:current?publication.payload.rows:[],issues:packet.issues.length?packet.issues:current?[]:['Review required'],method};
}
export async function readMonetaryBoard(){return databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return readMonetaryBoardFromClient(client);});}
export async function readMonetaryPacket(){return databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return collectMonetaryPacket(client);});}
