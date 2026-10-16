// Read-only diagnosis. Never refreshes providers or prints credentials/trade content.
import {createRequire} from 'node:module';
import {moduleUrl} from './server-module-loader.mjs';
import pg from 'pg';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const expected=['macro_official_release_checks','fundamental_ai_budget_events','fundamental_assessment_runs','fundamental_analysis_candidates','fundamental_claim_reviews','fundamental_ranking_publications','currencies','economies','economy_source_series','economy_country_memberships','macro_dataset_snapshots','news_refresh_state','macro_dataset_refresh_state','macro_series_refresh_state','macro_refresh_runs','market_input_revisions','market_bar_revisions','instrument_context_versions','calendar_occurrences','calendar_event_results','calendar_release_period_evidence','position_dashboards','position_attachments','owner_sessions','calendar_period_source_snapshots','calendar_period_refresh_state','macro_context_versions','news_context_versions','news_item_revisions','news_classification_state','news_editorial_reviews','news_editorial_assessments','news_cases','news_case_revisions','news_occurrences','news_occurrence_reviews','news_occurrence_revisions','news_occurrence_legacy_links'];
const db=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
try{
 if(!process.env.DATABASE_URL)throw Error('missing');
 await db.query('select 1');
 const names=(await db.query("select tablename from pg_tables where schemaname='public'")).rows.map(r=>r.tablename);
 const missing=expected.filter(t=>!names.includes(t));
 console.log('Database: reachable · '+(missing.length?'missing tables: '+missing.join(', '):'required tables present'));
 if(missing.length){process.exitCode=1;}else{
  const {readMarketPrices}=await import(moduleUrl(new URL('../lib/market/prices.server.ts',import.meta.url)));
  const book=await readMarketPrices(),states={};for(const p of Object.values(book.prices))states[p.quality]=(states[p.quality]??0)+1;
  console.log('Market quotes: '+Object.keys(book.prices).length+' · '+JSON.stringify(states));
  const calendar=(await db.query("select status,last_successful_check_at,results_successful_check_at,results_error_code from calendar_refresh_state where source_slug='forex-factory'")).rows[0];
  const age=t=>t?Math.max(0,Math.floor((Date.now()-new Date(t).getTime())/60000))+'m ago':'never';
  console.log('FF schedule: '+(calendar?.status??'missing')+' · checked '+age(calendar?.last_successful_check_at));
  console.log('FF results: '+(calendar?.results_error_code?'last check failed':'last-good retained')+' · checked '+age(calendar?.results_successful_check_at));
  const job=(await db.query('select status,updated_at from fx_tracker_refresh_jobs order by created_at desc limit 1')).rows[0];
  console.log('Market refresh: '+(job?.status??'never started')+' · changed '+age(job?.updated_at));
  const period=(await db.query("select last_successful_check_at,error_code from calendar_period_refresh_state where source_slug='bls-cpi-period'")).rows[0];
  console.log('CPI period evidence: '+(period?.error_code?'last check failed':period?.last_successful_check_at?'last-good retained':'not checked yet')+' · checked '+age(period?.last_successful_check_at));
  const macro=(await db.query('select published_at from macro_context_versions order by published_at desc limit 1')).rows[0];const news=(await db.query('select as_of from news_context_versions order by published_at desc limit 1')).rows[0];
  console.log('US macro publication: '+age(macro?.published_at));console.log('Shared news publication: '+age(news?.as_of));
  const {readFeedHealth}=await import(moduleUrl(new URL('../lib/news/feed-health.server.ts',import.meta.url)));
  const feeds=await readFeedHealth(),health={};for(const feed of feeds)health[feed.status]=(health[feed.status]??0)+1;
  console.log('News feeds: '+feeds.length+' · '+JSON.stringify(health));
  for(const feed of feeds.filter(f=>f.status!=='CURRENT'))console.log('News attention: '+feed.feedName+' · '+feed.status);
  const macroStates=(await db.query('select status,count(*)::int n from macro_series_refresh_state group by status')).rows;
  console.log('Macro collection: '+JSON.stringify(macroStates));
  console.log('Scheduling: separate worker; opening the app does not install/start a scheduler.');
 }
}catch{console.error('Database/source diagnosis unavailable. Check PostgreSQL, DATABASE_URL and migrations; credentials are not logged.');process.exitCode=1;}
finally{await db.end();await globalThis.macroPool?.end();}
