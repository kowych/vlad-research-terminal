// Compare the actual country route and Coverage using saved observations only.
import assert from 'node:assert/strict';import {moduleUrl} from '../../scripts/server-module-loader.mjs';import {createRequire} from 'node:module';import pg from 'pg';
createRequire(import.meta.url)('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
const {GET}=await import(moduleUrl(new URL('../../app/api/macro/[country]/route.ts',import.meta.url)));
const {getCoverageDashboard}=await import(moduleUrl(new URL('../../lib/coverage.server.ts',import.meta.url)));
const {topMetrics}=await import(moduleUrl(new URL('../../data/metrics.ts',import.meta.url)));
try{
 await db.connect();
 const counts=async()=>{const out={};for(const table of ['observations','macro_refresh_runs','macro_context_versions','news_context_versions','position_dashboards'])out[table]=(await db.query('select count(*)::int n from '+table)).rows[0].n;return out;};
 const before=await counts(),coverage=await getCoverageDashboard();assert.equal(coverage.countries.length,21);
 for(const country of coverage.countries){
  const response=await GET(new Request('http://localhost/api/macro/'+country.iso2),{params:Promise.resolve({country:country.iso2})});if(response.status===404){assert(country.metrics.every(m=>m.status==='MISSING'));continue;}assert.equal(response.status,200);const desk=await response.json();
  for(const def of topMetrics){
   const s=desk.series.find(s=>def.seriesSlugs.includes(s.slug));const c=country.metrics.find(c=>c.key===def.key);
   if(!s){assert.equal(c.status,'MISSING');continue;}
   assert.equal(c.sourceName,s.sourceName,country.iso2+' '+def.key+' source');assert.equal(c.periodStart,s.latest.date);
   if(s.fxQuote)assert.equal(c.status,s.freshness==='CURRENT'?'LIVE':'DELAYED');
   else if(!def.acceptedFrequencies.includes(s.frequency))assert.equal(c.status,'PARTIAL');
   else assert.equal(c.status,s.freshness==='CURRENT'?'LIVE':s.freshness==='DELAYED'?'DELAYED':'PARTIAL',country.iso2+' '+def.key+' freshness');
  }
 }
 assert.deepEqual(await counts(),before);console.log('PASS 21 country/Coverage source, period and freshness parity; no observations, refreshes, contexts or Positions written.');
}finally{await db.end();await globalThis.macroPool?.end();}
