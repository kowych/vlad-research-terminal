// One existing PostgreSQL connection owns build+upload. No new queue/service.
export async function requestPublication(db,reason){
 const {rows:[row]}=await db.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('public:request',clock_timestamp(),'Research','static-publication',jsonb_build_object('revision',1,'reason',$1::text,'deleteOnly',$1::text='journal-purge','at',clock_timestamp())) on conflict(key) do update set generated_at=clock_timestamp(),payload=jsonb_build_object('revision',(fx_tracker_cache.payload->>'revision')::bigint+1,'reason',$1::text,'deleteOnly',($1::text='journal-purge' or (coalesce((fx_tracker_cache.payload->>'deleteOnly')::boolean,false) and coalesce((select (payload->>'publishedRevision')::bigint from fx_tracker_cache where key='public:publication'),0)<(fx_tracker_cache.payload->>'revision')::bigint)),'at',clock_timestamp()) returning (payload->>'revision')::bigint revision`,[reason]);
 return Number(row.revision);
}
export async function publicationRequest(db){return (await db.query("select payload from fx_tracker_cache where key='public:request'")).rows[0]?.payload??{revision:0};}
export async function publicationLockHeld(db,pid){return (await db.query("select exists(select 1 from pg_locks where locktype='advisory' and classid=27102026 and objid=1 and objsubid=2 and pid=$1 and granted and database=(select oid from pg_database where datname=current_database())) held",[Number(pid)])).rows[0].held;}
export async function publicationLock(db,parent){
 if(parent&&/^\d+$/.test(String(parent))){if(await publicationLockHeld(db,parent))return {inherited:true,release:async()=>{}};throw Error('Publication parent lock unavailable');}
 const {rows:[row]}=await db.query('select pg_try_advisory_lock(27102026,1) held');
 return row.held?{inherited:false,release:async()=>{await db.query('select pg_advisory_unlock(27102026,1)');}}:null;
}
