// Native unit/period compatibility of the existing country API; isolated retained fixtures.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const schema='native_macro_accept_'+randomUUID().replaceAll('-',''),base=new pg.Pool({connectionString:process.env.DATABASE_URL});
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('options','-c search_path='+schema+',public');url.search=url.search.replaceAll('+','%20');process.env.DATABASE_URL=url.href;
const db=new pg.Pool({connectionString:url.href});
try{
 await base.query('create schema '+schema);
 for(const table of ['countries','sources','indicators','source_series','observations','macro_series_refresh_state'])await db.query(`create table ${table} (like public.${table} including all)`);
 for(const [iso2,iso3,name,currency] of [['GB','GBR','Fixture GB','GBP'],['NZ','NZL','Fixture NZ','NZD'],['US','USA','Fixture US','USD'],['JP','JPN','Fixture JP','JPY']])await db.query('insert into countries(iso2,iso3,name,currency_code) values($1,$2,$3,$4)',[iso2,iso3,name,currency]);
 await db.query("insert into sources(slug,name,tier,source_type,base_url) values('native-fixture','Native fixture',1,'official','https://example.com')");
 for(const [slug,category] of [['cpi','inflation'],['core-cpi','inflation'],['real-gdp-growth','growth'],['unemployment-rate','labour']])await db.query('insert into indicators(slug,name,category,unit,frequency) values($1,$1,$2,$3,$4)',[slug,category,'percent','monthly']);
 async function series(iso,slug,unit,frequency,points){
  const id=(await db.query(`insert into source_series(source_id,country_id,indicator_id,external_id,unit,frequency) select s.id,c.id,i.id,$3,$4,$5 from sources s,countries c,indicators i where c.iso2=$1 and i.slug=$2 returning id`,[iso,slug,iso+':'+slug,unit,frequency])).rows[0].id;
  for(const [start,end,value] of points)await db.query("insert into observations(source_series_id,period_start,period_end,value,as_of_date) values($1,$2,$3,$4,'2026-10-01')",[id,start,end,value]);
 }
 await series('GB','core-cpi','percent y/y, NSA','monthly',[['2026-07-01','2026-07-31',2.6],['2026-08-01','2026-08-31',2.6]]);
 await series('GB','unemployment-rate','percent, SA, rolling three months','monthly',[['2026-05-01','2026-07-31',4.9]]);
 await series('GB','real-gdp-growth','percent q/q, SA','quarterly',[['2026-04-01','2026-06-30',0.5]]);
 await series('NZ','cpi','percent y/y, NSA','quarterly',[['2026-04-01','2026-06-30',4.1]]);
 await series('NZ','unemployment-rate','percent, age 15+, SA','quarterly',[['2026-04-01','2026-06-30',5.6]]);
 await series('US','cpi','index','monthly',[['2025-09-01','2025-09-30',100],['2026-09-01','2026-09-30',110]]);
 await series('JP','cpi','percent m/m, SA','monthly',[['2026-08-01','2026-08-31',0.2]]);
 const before=(await db.query('select count(*)::int n from observations')).rows[0].n;
 const {GET}=await import(moduleUrl(new URL('../../app/api/macro/[country]/route.ts',import.meta.url)));
 const read=async iso=>{const r=await GET(new Request('http://localhost/api/macro/'+iso),{params:Promise.resolve({country:iso})});assert.equal(r.status,200);return r.json();};
 const gb=await read('gb'),nz=await read('nz'),us=await read('us'),jp=await read('jp');
 assert.equal(gb.series.find(s=>s.slug==='core-cpi').change,2.6);
 assert.equal(gb.series.find(s=>s.slug==='unemployment-rate').periodEnd,'2026-07-31');
 assert.equal(gb.series.find(s=>s.slug==='real-gdp-growth').latest.value,0.5);
 assert.equal(nz.series.find(s=>s.slug==='cpi').change,4.1);
 assert.equal(nz.series.find(s=>s.slug==='unemployment-rate').latest.value,5.6);
 assert.ok(Math.abs(us.series.find(s=>s.slug==='cpi').change-10)<1e-9);
 assert.equal(jp.series.find(s=>s.slug==='cpi').change,undefined);
 assert.equal((await db.query('select count(*)::int n from observations')).rows[0].n,before);
 console.log('PASS native country API: published YoY levels, exact rolling window, fractional GDP/labour values, retained index YoY and withheld unknown rate basis. Retained schema: '+schema);
}finally{await db.end();await base.end();await globalThis.macroPool?.end();}
