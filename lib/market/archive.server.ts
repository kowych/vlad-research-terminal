import 'server-only';
import {query} from '@/lib/database';
import type {CacheRecord} from '@/lib/fx-tracker/types';
import type {InputReference} from './context-contract';
export function cutoff(now:Date){if(!Number.isFinite(now.getTime())||now.getTime()>Date.now())throw Error('Invalid or future context asOf');return now.toISOString();}
export async function archivedInputs(now:Date,run:typeof query=query,marketOnly=false){
 const {rows}=await run<{id:string;cache_key:string;generated_at:string;available_at:string;provider:string;transport:string;payload:CacheRecord['payload'];series_slug:string|null;identity_valid:boolean;series_definition:unknown}>(`select distinct on(cache_key) id::text,cache_key,generated_at::text,available_at::text,provider,transport,case when cache_key like 'poi:%' then payload-'bars' else payload end payload,series_slug,identity_valid,series_definition from market_input_revisions where available_at<=$1 and generated_at<=$1 and (not $2 or cache_key like 'market:%') order by cache_key,generated_at desc,available_at desc,id desc`,[cutoff(now),marketOnly]);
 const bars=await run<{input_revision_id:string;session_date:string;open:number;high:number;low:number;close:number}>(`select input_revision_id::text,session_date::text,open,high,low,close from market_bar_revisions where input_revision_id=any($1::uuid[]) order by session_date desc`,[rows.filter(r=>r.cache_key.startsWith('market:')).map(r=>r.id)]);
 const byRevision=new Map<string,typeof bars.rows>();for(const b of bars.rows){const values=byRevision.get(b.input_revision_id)??[];values.push(b);byRevision.set(b.input_revision_id,values);}
 const refs:InputReference[]=rows.map(r=>({id:r.id,key:r.cache_key,seriesId:r.series_slug,availableAt:new Date(r.available_at).toISOString(),generatedAt:new Date(r.generated_at).toISOString(),identityValid:r.identity_valid,seriesDefinition:r.series_definition}));
 const records:CacheRecord[]=rows.map(r=>({key:r.cache_key,generatedAt:new Date(r.generated_at).toISOString(),importedAt:new Date(r.available_at).toISOString(),provider:r.provider,transport:r.transport,payload:r.cache_key.startsWith('market:')?{...r.payload,archiveIdentityValid:r.identity_valid,bars:(byRevision.get(r.id)??[]).slice(0,120).map(b=>({datetime:b.session_date,open:b.open,high:b.high,low:b.low,close:b.close}))}:r.payload}));
 return {records,refs};
}
