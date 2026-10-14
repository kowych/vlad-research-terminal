import 'server-only';
import {createHash} from 'node:crypto';
import {query,databaseTransaction} from '@/lib/database';
import {cutoff} from './archive.server';
import {assessUsMacro,MACRO_RULES,type MacroObservation,type MacroAssessment,type MacroVersion} from './macro-regime';
export async function computeUsMacro(now=new Date(),run:typeof query=query){
 const at=cutoff(now);
 const {rows}=await run<MacroObservation>(`select o.id::text,ss.id::text "seriesId",i.slug indicator,ss.external_id "externalId",s.slug source,s.source_type "sourceType",
 coalesce(ss.unit,i.unit) unit,coalesce(ss.frequency,i.frequency) frequency,o.period_start::text "periodStart",o.period_end::text "periodEnd",
 coalesce(o.as_of_date,o.period_start)::text vintage,o.ingested_at::text "availableAt",o.published_at::text "publishedAt",o.value::float8 value
 from observations o join source_series ss on ss.id=o.source_series_id join countries c on c.id=ss.country_id join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id
 where c.iso2='US' and s.slug='fred' and ss.external_id=any($2::text[]) and o.value is not null
 and o.ingested_at<=$1 and coalesce(o.as_of_date,o.period_start)<=$1::timestamptz::date and (o.published_at is null or o.published_at<=$1)
 and o.period_start<=$1::timestamptz::date and o.period_start>=$1::timestamptz::date-interval '3 years'`,[at,['CPILFESL','UNRATE','DFF']]);
 return assessUsMacro(rows,at);
}
// Publishing is explicit. Page/API reads never create assessment versions.
export async function publishUsMacro(now=new Date()){
 return databaseTransaction(async client=>{
  const payload=await computeUsMacro(now,(sql,values)=>client.query(sql,values));
  const fingerprint=createHash('sha256').update(JSON.stringify({...payload,asOf:undefined})).digest('hex');
  await client.query('insert into macro_context_versions(country_iso2,fingerprint,rule_version,as_of,payload) values($1,$2,$3,$4,$5) on conflict(fingerprint) do nothing',['US',fingerprint,MACRO_RULES,payload.asOf,payload]);
  return (await client.query<{id:string}>('select id::text from macro_context_versions where fingerprint=$1',[fingerprint])).rows[0].id;
 });
}
type Row={id:string;country_iso2:string;as_of:string;published_at:string;payload:MacroAssessment};
const project=(r:Row):MacroVersion=>({id:r.id,country:r.country_iso2,asOf:new Date(r.as_of).toISOString(),publishedAt:new Date(r.published_at).toISOString(),payload:r.payload});
export async function readMacroVersions(now=new Date(),run:typeof query=query){
 const {rows}=await run<Row>('select distinct on(country_iso2) id::text,country_iso2,as_of::text,published_at::text,payload from macro_context_versions where as_of<=$1 and published_at<=$1 order by country_iso2,published_at desc,id desc',[cutoff(now)]);return rows.map(project);
}
export async function readMacroVersion(country:string,id:string){
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return null;
 const row=(await query<Row>('select id::text,country_iso2,as_of::text,published_at::text,payload from macro_context_versions where id=$1 and country_iso2=$2',[id,country])).rows[0];return row?project(row):null;
}
export async function macroVersionHistory(country:string){return (await query<{id:string;as_of:string}>('select id::text,as_of::text from macro_context_versions where country_iso2=$1 order by published_at desc,id desc limit 20',[country])).rows;}
