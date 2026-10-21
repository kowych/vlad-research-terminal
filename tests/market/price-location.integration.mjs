import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import {randomUUID} from 'node:crypto';import pg from 'pg';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const base=new pg.Client({connectionString:process.env.CALENDAR_TEST_DATABASE_URL||process.env.DATABASE_URL});await base.connect();const schema='poi_test_'+randomUUID().replaceAll('-','');
try{
 await base.query(`create schema ${schema}`);await base.query(`set search_path=${schema},public`);
 for(const t of ['market_instruments','market_instrument_aliases','market_price_series']){await base.query(`create table ${t}(like public.${t} including all)`);await base.query(`insert into ${t} select * from public.${t}`);}
 for(const file of ['029_fx_tracker_cache.sql','037_instrument_context.sql','049_price_location.sql','064_poi_closed_confirmation.sql'])await base.query(readFileSync('database/migrations/'+file,'utf8'));
 const {readPriceLocation}=await import(moduleUrl(new URL('../../lib/market/price-location.server.ts',import.meta.url)));
 const calendar={events:[],hasMore:false,coverage:{acquiredAt:new Date().toISOString()}},generated=new Date(Date.now()-60000).toISOString();
 const d=86400000,t=Date.parse('2026-10-12T00:00Z'),b=(start,width,close=2)=>({start:new Date(start).toISOString(),end:new Date(start+width).toISOString(),open:2,high:3,low:1,close});
 const payload=(tf,bars)=>({instrumentId:'eur-usd',symbol:'EUR/USD',seriesId:'eur-usd.twelvedata.poi.'+tf.toLowerCase()+'.v1',timeframe:tf,timezone:'UTC',sessionId:'twelve-data-utc-provider-v1',bars});
 async function save(tf,p,g=generated){await base.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values($1,$2,$3,'manual-refresh',$4) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload`,['poi:eur-usd:'+tf,g,'Twelve Data · UTC '+tf,p]);}
 const h=payload('H4',[b(t,14400000)]);await save('H4',h);await save('D1',payload('D1',[b(t,d),b(t+d,d),b(t+2*d,d)]));await new Promise(r=>setTimeout(r,5));
 const boundary=(await base.query("select (min(available_at)-interval '1 millisecond')::text before,max(available_at)::text as_of from market_input_revisions")).rows[0];
 const before=boundary.before,asOf=boundary.as_of,run=(s,v)=>base.query(s,v);
 assert.equal((await readPriceLocation(before,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').price,null,'Import cannot backdate knowledge');
 const selected=await readPriceLocation(asOf,[],calendar,run);assert.equal(selected.rows.find(r=>r.instrumentId==='eur-usd').price,2);
 const first=(await base.query('select count(*)::int n from market_interval_bar_revisions')).rows[0].n;
 await save('H4',h,new Date(Date.now()-45000).toISOString());assert.equal((await base.query('select count(*)::int n from market_interval_bar_revisions')).rows[0].n,first,'Same bars do not duplicate interval revisions');
 h.bars[0].close=2.5;await save('H4',h,new Date(Date.now()-30000).toISOString());await new Promise(r=>setTimeout(r,5));assert.equal((await base.query('select count(*)::int n from market_interval_bar_revisions')).rows[0].n,first+1);
 assert.equal((await readPriceLocation(asOf,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').price,2,'Later revision does not leak into old read');
 const latest=(await base.query('select max(available_at)::text at from market_input_revisions')).rows[0].at;
 assert.equal((await readPriceLocation(latest,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').price,2.5);
 assert.equal((await base.query('select count(*)::int n from market_bar_revisions')).rows[0].n,0,'H4 is never flattened into D1');
 // A clean replacement must clear old quarantine without rewriting its old cutoff.
 await save('H4',{...h,rejected:[{reason:'off-session-row',raw:{datetime:'2026-10-17 00:00:00'}}]},new Date(Date.now()-15000).toISOString());
 const dirty=(await base.query('select max(available_at)::text at from market_input_revisions')).rows[0].at;
 assert((await readPriceLocation(dirty,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').issues.includes('source-quarantine'));
 await save('H4',{...h,rejected:[]},new Date(Date.now()-10000).toISOString());
 const clean=(await base.query('select max(available_at)::text at from market_input_revisions')).rows[0].at;
 assert(!(await readPriceLocation(clean,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').issues.includes('source-quarantine'),'Current clean input clears obsolete quarantine');
 assert((await readPriceLocation(dirty,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').issues.includes('source-quarantine'),'Historical dirty cutoff remains dirty');
 assert.equal((await base.query('select count(*)::int n from market_interval_bar_revisions')).rows[0].n,first+1,'Quarantine metadata does not duplicate or replace prices');
 // A later-arriving older generated batch cannot overwrite current clean status.
 await save('H4',{...h,rejected:[{reason:'old-rejected-row'}]},new Date(Date.now()-20000).toISOString());
 const lateOld=(await base.query('select max(available_at)::text at from market_input_revisions')).rows[0].at;
 assert(!(await readPriceLocation(lateOld,[],calendar,run)).rows.find(r=>r.instrumentId==='eur-usd').issues.includes('source-quarantine'));
 await assert.rejects(save('H4',{...h,instrumentId:'eur-jpy'},new Date(Date.now()-20000).toISOString()),/POI identity/);
 await assert.rejects(base.query('update market_interval_bar_revisions set close=2'),/immutable|Archived/);
 // Identical values must retain their first post-close source confirmation.
 const proofPayload={instrumentId:'usd-jpy',symbol:'USD/JPY',seriesId:'usd-jpy.twelvedata.poi.h4.v1',timeframe:'H4',timezone:'UTC',sessionId:'twelve-data-utc-provider-v1',bars:[b(t,14400000)]};
 const saveProof=g=>base.query(`insert into fx_tracker_cache(key,generated_at,provider,transport,payload) values('poi:usd-jpy:H4',$1,'Twelve Data · UTC H4','manual-refresh',$2) on conflict(key) do update set generated_at=excluded.generated_at,payload=excluded.payload`,[new Date(g).toISOString(),proofPayload]);
 await saveProof(t+3600000);const firstProof=(await base.query("select max(available_at)::text at from market_input_revisions")).rows[0].at;
 const proofCount=async()=>Number((await base.query("select count(*) n from market_interval_bar_revisions where series_slug='usd-jpy.twelvedata.poi.h4.v1'")).rows[0].n);
 assert.equal(await proofCount(),1);await saveProof(t+5*3600000);assert.equal(await proofCount(),2,'Unchanged post-close acquisition is separate evidence');
 await saveProof(t+6*3600000);assert.equal(await proofCount(),2,'Already confirmed bars still deduplicate');
 const historical=(await base.query("select r.generated_at<v.bar_end forming from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id where v.series_slug='usd-jpy.twelvedata.poi.h4.v1' and r.available_at<=$1",[firstProof])).rows;
 assert.equal(historical.length,1);assert.equal(historical[0].forming,true,'Confirmation never leaks into an earlier availability cutoff');
 await base.query(readFileSync('database/migrations/064_poi_closed_confirmation.sql','utf8'));assert.equal(await proofCount(),2,'Migration is idempotent');
 console.log('PASS POI PostgreSQL: as-of availability, interval revisions, unchanged-bar deduplication, source identity, D1 isolation and immutable history. Retained '+schema);
}finally{await base.end();}
