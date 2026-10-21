import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import pg from 'pg';import '../../scripts/macro-worker-env.mjs';import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const admin=new pg.Pool({connectionString:process.env.DATABASE_URL}),schema='weekly_refresh_'+randomUUID().replaceAll('-','');await admin.query('create schema '+schema);const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,options:'-c search_path='+schema});globalThis.macroPool=pool;process.env.FX_TRACKER_PYTHON='/nonexistent/fixture-python';
try{
 for(const table of ['calendar_refresh_state','calendar_source_snapshots'])await pool.query(`create table ${table}(like public.${table} including all)`);
 await pool.query("insert into calendar_refresh_state(source_slug,next_allowed_at) values('forex-factory','epoch')");
 const {currentProviderWeek}=await import(moduleUrl(new URL('../../lib/calendar/schedule.ts',import.meta.url))),{startCalendarRefresh,calendarRefreshState}=await import(moduleUrl(new URL('../../lib/calendar/refresh.server.ts',import.meta.url))),week=currentProviderWeek(new Date());
 await pool.query("insert into calendar_source_snapshots(source_slug,source_url,acquired_at,payload_hash,raw_payload,event_count,provider_week_start,membership_complete) values('forex-factory','https://example.com',clock_timestamp(),'fixture','[]',1,$1,true)",[week]);
 const before=(await pool.query('select to_jsonb(t) r from calendar_refresh_state t')).rows[0].r;
 assert.equal((await startCalendarRefresh({weeklyOnly:true})).created,false);assert.deepEqual((await pool.query('select to_jsonb(t) r from calendar_refresh_state t')).rows[0].r,before);
 await pool.query('update calendar_source_snapshots set provider_week_start=provider_week_start-7');
 const starts=await Promise.all([startCalendarRefresh({weeklyOnly:true}),startCalendarRefresh({weeklyOnly:true})]);assert.equal(starts.filter(r=>r.created).length,1);assert.equal((await calendarRefreshState()).status,'failed');
 assert.equal((await startCalendarRefresh({weeklyOnly:true})).created,false,'Failure cooldown prevents a refresh storm');
 console.log('PASS weekly calendar SQL: current week makes zero job changes; rollover has one atomic start; failed runtime preserves archive/backoff. Retained '+schema);
}finally{await pool.end();delete globalThis.macroPool;await admin.end()}
