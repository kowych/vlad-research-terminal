import 'server-only';
import type {query} from '@/lib/database';
type MonetaryReader={query:typeof query};
import {databaseTransaction} from '@/lib/database';
import registry from '@/data/monetary-economies.json';
import method from '@/data/monetary-support-v5.json';
import {readRateExpectationsFromClient} from './rate-expectations.server';
import {combineMonetaryExpectations,monetaryExpectationsMethod} from './monetary-expectations';
import {createHash} from 'node:crypto';
import {calendarMonthShift,monetaryScores,asOf,median} from './fundamental-pair-study.mjs';
export const monetaryHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export type MonetaryPoint={id:string;date:string;value:number;knownAt:string;vintage:string|null;publishedAt:string|null;snapshotIds:string[]};
export type MonetaryRow={economy:string;currency:string;rate:number;change:number;score:number;unroundedScore:number;scoreChange:number|null;expectation?:{startYears:number;endYears:number;date:string;percent:number;evidenceIds:string[];source:string;benchmark:string;methodVersion:string};source:string;sourceUrl:string;period:string;evidence:MonetaryPoint[];definition:unknown};
export type PolicyCheck={currency:string;dataset:string|null;validUntil:string|null;source?:string;issues?:string[]};
export type MonetaryPacket={policyChecks?:PolicyCheck[];expectationIssues?:string[];version:string;cutoff:string;method:typeof method|typeof monetaryExpectationsMethod;methodHash:string;universe:string[];rows:MonetaryRow[];issues:string[];calculations:unknown;fingerprint:string};
export type MonetaryTrend={cutoff:string;referenceDate:string;lookbackDate:string;rows:{currency:string;scoreChange:number;unroundedPriorScore:number;evidence:MonetaryPoint[]}[];issues:string[]};
export type MonetaryBoard={policyChecks?:PolicyCheck[];monthlyTrend?:MonetaryTrend;status:'reviewed'|'calculated'|'pending';cutoff:string;publicationId:string|null;rows:MonetaryRow[];issues:string[];method:typeof method|typeof monetaryExpectationsMethod;
 review?:{validUntil?:string|null;status:'current'|'source-blocked'|'missing'|'method-changed'|'inputs-changed'|'expired';publicationId:string|null;publishedAt:string|null};
};
type MonetaryReference={dataset:string|null;economy:string;currency:string;source:string;sourceUrl:string;external:string;unit:string;definition:unknown;checkedAt:string|null;status:string|null;reference:string;id:string|null;date:string|null;value:number|null;knownAt:string|null;vintage:string|null;publishedAt:string|null;snapshotIds:string[];native:unknown};
function policyReferenceIssues(facts:MonetaryReference[],currency:string,cutoff:string):string[]{
 if(facts.length!==3)return [currency+': policy history missing'];
 if(facts.some(r=>r.currency!==currency||r.unit!=='percent per annum'||!r.id||!r.date||r.value===null||!Number.isFinite(r.value)||!r.knownAt||!r.snapshotIds.length))return [currency+': policy evidence incomplete'];
 const issues:string[]=[],first=facts[0];
 if(!first.checkedAt||Date.parse(first.checkedAt)>Date.parse(cutoff)||Date.parse(cutoff)-Date.parse(first.checkedAt)>method.maximumCheckAgeHours*3600000||!['updated','unchanged'].includes(first.status??''))issues.push(currency+': source check due');
 // BIS daily end-of-period dates bound observed coverage, not the last rate
 // change. The direct ECB effective-change series keeps its separate contract.
 if(currency!=='EUR'&&facts.some(r=>!asOf([{date:r.date!,value:r.value!}],r.reference,method.maximumReferenceAgeDays)))issues.push(currency+': reference gap');
 return issues;
}
async function readMonetaryReferences(client:MonetaryReader,cutoff:string,dates:string[]){
 const {rows}=await client.query<MonetaryReference>(`
 with series as(select e.slug economy,e.currency_code currency,ss.id,s.slug source,case when e.slug='au' then 'https://www.rba.gov.au/statistics/tables/csv/f1-data.csv' when s.slug='reserve-bank-new-zealand-data' then 'https://www.rbnz.govt.nz/statistics/series/exchange-and-interest-rates/wholesale-interest-rates' else s.base_url end source_url,ss.external_id,ss.unit,x.definition,st.checked_at,st.status,st.dataset_key
  from source_series ss join sources s on s.id=ss.source_id join economy_source_series x on x.source_series_id=ss.id
  join economies e on e.id=x.economy_id left join macro_series_refresh_state st on st.source_series_id=ss.id
  where e.slug=any($2::text[]) and ((s.slug='bis-policy-rates' and e.slug=any($2::text[]) and e.slug<>'au' and (e.slug<>'nz' or(ss.external_id='D.NZ' and ss.frequency='daily')))
   or(e.slug='nz' and s.slug='reserve-bank-new-zealand-data' and ss.external_id='INM.DP1.N' and ss.frequency='daily')
   or(e.slug='au' and s.slug='reserve-bank-australia-data' and ss.external_id='FIRMMCRTD' and ss.frequency='daily') or(e.slug='euro-area' and s.slug='ecb-data-portal' and ss.external_id='FM.B.U2.EUR.4F.KR.DFR.LEV')))
 select s.economy,s.currency,s.source,s.source_url "sourceUrl",s.external_id external,s.unit,s.definition,s.checked_at::text "checkedAt",s.status,s.dataset_key dataset,
 d::text reference,o.id::text id,o.period_start::text date,o.value::float8 value,o.ingested_at::text "knownAt",o.as_of_date::text vintage,o.published_at::text "publishedAt",coalesce(o.raw_payload->'snapshotIds','[]') "snapshotIds",o.raw_payload->'sourceMetadata' native
 from series s cross join unnest($3::date[]) d left join lateral(
 select * from observations z where z.source_series_id=s.id and z.period_start<=d and z.value is not null
 and z.ingested_at<=$1 and (z.published_at is null or z.published_at<=$1) and (z.as_of_date is null or z.as_of_date<=($1::timestamptz at time zone 'UTC')::date)
 order by z.period_start desc,z.as_of_date desc nulls last,z.ingested_at desc,z.id desc limit 1) o on true order by s.economy,d desc`,[cutoff,method.universe,dates]);
 return rows;
}
export async function collectMonetaryPacket(client:MonetaryReader,at=new Date()):Promise<MonetaryPacket>{
 const cutoff=at.toISOString(),today=cutoff.slice(0,10),dates=[today,calendarMonthShift(today,-6),calendarMonthShift(today,-12)];
 const rows=await readMonetaryReferences(client,cutoff,dates);
 const issues:string[]=[],cards:MonetaryRow[]=[],policyChecks:PolicyCheck[]=[];
 for(const e of registry.economies.filter(e=>method.universe.includes(e.slug))){
  let facts=rows.filter(r=>r.economy===e.slug);
  if(e.slug==='nz'){
   const native=facts.filter(r=>r.source==='reserve-bank-new-zealand-data'),bis=facts.filter(r=>r.source==='bis-policy-rates');
   const nativeIssues=policyReferenceIssues(native,e.currency,cutoff),bisIssues=policyReferenceIssues(bis,e.currency,cutoff);
   // Select one complete source, never fill individual reference gaps from its peer.
   facts=!nativeIssues.length?native:!bisIssues.length?bis:native.some(r=>r.id)?native:bis;
   if(nativeIssues.length&&bisIssues.length)issues.push(...nativeIssues.map(s=>s.replace('NZD:','NZD (RBNZ):')),...bisIssues.map(s=>s.replace('NZD:','NZD (BIS):')));
  }
  const factIssues=policyReferenceIssues(facts,e.currency,cutoff);
  const checked=Date.parse(facts[0]?.checkedAt??'');
  const referenceExpiry=e.currency==='EUR'?Infinity:Date.parse((facts[0]?.date??'')+'T00:00:00Z')+(method.maximumReferenceAgeDays+1)*86400000;
  const expiry=Math.min(checked+method.maximumCheckAgeHours*3600000,referenceExpiry);
  policyChecks.push({currency:e.currency,dataset:facts[0]?.dataset??null,source:facts[0]?.source,issues:factIssues,validUntil:Number.isFinite(expiry)?new Date(expiry).toISOString():null});
  issues.push(...factIssues);
  if(factIssues.some(s=>s.endsWith('policy history missing')||s.endsWith('policy evidence incomplete')))continue;
  const first=facts[0];
  const points=facts.map(r=>({id:r.id!,date:r.date!,value:r.value!,knownAt:r.knownAt!,vintage:r.vintage,publishedAt:r.publishedAt,snapshotIds:r.snapshotIds}));
  cards.push({economy:e.slug,currency:e.currency,rate:points[0].value,change:points[0].value-points[1].value,
   score:0,unroundedScore:0,scoreChange:0,source:first.source,sourceUrl:first.sourceUrl,period:points[0].date,evidence:points,
   definition:{source:first.definition,compilation:first.native,continuity:e.currency==='EUR'?'effective-until-next-published-change':'daily-reference',excluded:method.factorsExcluded}});
 }
 if(!issues.length&&cards.length===method.universe.length){
  const rates=Object.fromEntries(cards.map(c=>[c.currency,c.rate])),changes=Object.fromEntries(cards.map(c=>[c.currency,c.change]));
  const scores=monetaryScores(rates,changes,method),prior=monetaryScores(Object.fromEntries(cards.map(c=>[c.currency,c.evidence[1].value])),Object.fromEntries(cards.map(c=>[c.currency,c.evidence[1].value-c.evidence[2].value])),method);
  for(const c of cards){c.unroundedScore=scores[c.currency];c.score=Math.round(c.unroundedScore*10)/10;c.scoreChange=Math.round((c.unroundedScore-prior[c.currency])*10)/10;}
 }
 const levelValues=cards.map(c=>c.rate).sort((a,b)=>a-b),changeValues=cards.map(c=>c.change).sort((a,b)=>a-b),medianRate=median(levelValues,method.medianConvention),medianChange=median(changeValues,method.medianConvention);
 const calculations=issues.length?null:{comparisonSet:'all '+method.universe.length+' currencies, including the currency being assessed; one common median for every row',levelValues,changeValues,medianRate,medianChange,checks:cards.map(c=>{const levelTerm=method.levelCoefficient*(c.rate-medianRate),changeTerm=method.changeCoefficient*(c.change-medianChange),expected=Math.max(0,Math.min(10,method.center+levelTerm+changeTerm));if(!issues.length&&Math.abs(expected-c.unroundedScore)>1e-9)throw Error('Independent arithmetic check failed');return {currency:c.currency,center:method.center,levelTerm,changeTerm,unroundedScore:expected,roundedScore:Math.round(expected*10)/10};})};
 const methodHash=monetaryHash(method),fingerprint=monetaryHash({methodHash,rows:cards,issues,calculations});
 const base:MonetaryPacket={policyChecks,version:'monetary-evidence-v1',cutoff,method,methodHash,universe:method.universe,rows:cards,issues,calculations,fingerprint};
 const combined=combineMonetaryExpectations(base,await readRateExpectationsFromClient(client,at));
 if(combined===base)return base;
 combined.methodHash=monetaryHash(combined.method);combined.fingerprint=monetaryHash({methodHash:combined.methodHash,rows:combined.rows,issues:combined.issues,calculations:combined.calculations});return combined;
}
// Display-only arithmetic. Its new history must not change the reviewed core packet.
export async function readMonthlyMonetaryTrend(client:MonetaryReader,packet:MonetaryPacket):Promise<MonetaryTrend>{
 const today=packet.cutoff.slice(0,10),referenceDate=calendarMonthShift(today,-1),lookbackDate=calendarMonthShift(referenceDate,-method.changeLookbackMonths);
 const trend:MonetaryTrend={cutoff:packet.cutoff,referenceDate,lookbackDate,rows:[],issues:[]};
 if(packet.version!=='monetary-evidence-v1'){trend.issues.push('comparable-forward-history-missing');return trend;}
 const references=await readMonetaryReferences(client,packet.cutoff,[referenceDate,lookbackDate]);
 const priorRates:Record<string,number>={},priorChanges:Record<string,number>={},evidence:Record<string,MonetaryPoint[]>={};
 for(const economy of registry.economies.filter(e=>method.universe.includes(e.slug))){
  const facts=references.filter(r=>r.economy===economy.slug&&(economy.slug!=='nz'||r.source===packet.rows.find(row=>row.currency==='NZD')?.source));
  if(facts.length!==2||facts.some(r=>r.currency!==economy.currency||r.unit!=='percent per annum'||!r.id||!r.date||r.value===null||!Number.isFinite(r.value)||!r.knownAt||!r.snapshotIds.length)){
   trend.issues.push(economy.currency+': policy history missing');continue;
  }
  if(economy.currency!=='EUR'&&facts.some(r=>!asOf([{date:r.date!,value:r.value!}],r.reference,method.maximumReferenceAgeDays))){
   trend.issues.push(economy.currency+': reference gap');continue;
  }
  priorRates[economy.currency]=facts[0].value!;priorChanges[economy.currency]=facts[0].value!-facts[1].value!;
  evidence[economy.currency]=facts.map(r=>({id:r.id!,date:r.date!,value:r.value!,knownAt:r.knownAt!,vintage:r.vintage,publishedAt:r.publishedAt,snapshotIds:r.snapshotIds}));
 }
 // A partial peer median would change the meaning of the score.
 if(trend.issues.length||packet.issues.length||packet.rows.length!==method.universe.length)return trend;
 const priorScores=monetaryScores(priorRates,priorChanges,method);
 trend.rows=packet.rows.map(row=>{const delta=Math.round((row.unroundedScore-priorScores[row.currency])*10)/10;return {currency:row.currency,scoreChange:delta===0?0:delta,unroundedPriorScore:priorScores[row.currency],evidence:evidence[row.currency]};});
 return trend;
}
export async function readMonetaryBoardFromClient(client:MonetaryReader,at=new Date()):Promise<MonetaryBoard>{
 const packet=await collectMonetaryPacket(client,at);
 const {rows:[publication]}=await client.query<{id:string;payload:{fingerprint:string;methodHash:string;rows:MonetaryRow[]};publishedAt:string}>(`select id::text,payload,published_at::text "publishedAt" from fundamental_ranking_publications where payload->>'kind'='monetary-support' and published_at<=$1 order by published_at desc,id desc limit 1`,[packet.cutoff]);
 const reviewStatus=packet.issues.length?'source-blocked':!publication?'missing':publication.payload.methodHash!==packet.methodHash?'method-changed':publication.payload.fingerprint!==packet.fingerprint?'inputs-changed':Date.parse(packet.cutoff)-Date.parse(publication.publishedAt)>method.publicationMaxAgeHours*3600000?'expired':'current';
 const reviewed=reviewStatus==='current',ready=!packet.issues.length&&packet.rows.length===method.universe.length;
 // Current arithmetic needs checked sources. Only an exact, unexpired review
 // authorizes interpretation; an old publication never supplies current rows.
 const monthlyTrend=ready?await readMonthlyMonetaryTrend(client,packet):undefined;
 return {policyChecks:packet.policyChecks,monthlyTrend,status:reviewed?'reviewed':ready?'calculated':'pending',cutoff:packet.cutoff,publicationId:reviewed?publication!.id:null,rows:ready?packet.rows:[],issues:packet.issues,method:packet.method,
  review:{validUntil:publication?new Date(Date.parse(publication.publishedAt)+method.publicationMaxAgeHours*3600000).toISOString():null,status:reviewStatus,publicationId:publication?.id??null,publishedAt:publication?.publishedAt??null}};
}
export async function readMonetaryBoard(){return databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return readMonetaryBoardFromClient(client);});}
export async function readMonetaryPacket(){return databaseTransaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return collectMonetaryPacket(client);});}
