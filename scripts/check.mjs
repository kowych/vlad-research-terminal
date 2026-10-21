// One explicit quality gate. No live providers; isolated DB fixtures and retained builds.
import {spawn} from 'node:child_process';
import {mkdtemp,cp,symlink,readdir,access,readFile} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import pg from 'pg';
const root=process.cwd(),require=createRequire(import.meta.url);
require('@next/env').loadEnvConfig(root,false,{info(){},error(){}});
const fast=process.argv.includes('--fast');
if(process.argv.slice(2).some(a=>a!=='--fast'))throw Error('Usage: npm run check [-- --fast]');
const python=process.env.FX_TRACKER_PYTHON||path.join(root,'.venv/bin/python');
const env={...process.env,NEXT_TELEMETRY_DISABLED:'1',AUTO_DATA_REFRESH_ENABLED:'0'};
async function run(title,exe,args,cwd=root){
 console.log('CHECK '+title);
 await new Promise((resolve,reject)=>{const child=spawn(exe,args,{cwd,env,stdio:'inherit'});
  child.once('error',()=>reject(Error(title+' could not start')));
  child.once('exit',c=>c===0?resolve():reject(Error(title+' failed')));
 });
}
try{
 await access(python);
 if(!fast){
  const url=process.env.TEST_DATABASE_URL||process.env.DATABASE_URL;if(!url)throw Error('Full check requires TEST_DATABASE_URL or DATABASE_URL; it creates isolated schemas only.');
  const db=new pg.Pool({connectionString:url,connectionTimeoutMillis:5000});try{await db.query('select 1');}finally{await db.end();}
  env.DATABASE_URL=url;env.CALENDAR_TEST_DATABASE_URL=url;
 }else{delete env.CALENDAR_TEST_DATABASE_URL;console.log('FAST ONLY: PostgreSQL, lifecycle and production build are excluded.');}
 await run('Lint',process.execPath,['node_modules/eslint/bin/eslint.js']);
 await run('Next route types (no build)',process.execPath,['node_modules/next/dist/bin/next','typegen']);
 await run('TypeScript',process.execPath,['node_modules/typescript/bin/tsc','--noEmit']);
 const nodeTests=[];for(const dir of ['fx-tracker','calendar','market','positions'])for(const name of await readdir(path.join(root,'tests',dir)))if(name.endsWith('.test.mjs'))nodeTests.push('tests/'+dir+'/'+name);
 await run('Node contracts/parity',process.execPath,['--test',...nodeTests.sort()]);
 await run('Tracker Python worker',python,['tests/fx-tracker/worker.test.py']);
 await run('Price-location normalization',python,['-B','tests/market/price-location.test.py']);
 await run('Currency-gap research guards',python,['-B','tests/market/fundamental-gap-study.test.py']);
 await run('POI execution resolution',python,['-B','tests/market/poi-bias-resolution.test.py']);
 await run('News feed parsing/revision/recovery',python,['-B','tests/market/rss-news.test.py']);
 await run('News editorial quality and reviewed evidence',python,['-B','tests/market/news-quality.test.py']);
 await run('Retained case review contracts',python,['-B','tests/market/news-cases.test.py']);
 await run('BIS policy history contracts',python,['-B','tests/market/bis-policy.test.py']);
 await run('RBNZ daily OCR contracts',python,['-B','tests/market/rbnz-policy.test.py']);
 await run('RBA daily target contracts',python,['-B','tests/market/rba-policy.test.py']);
 await run('Eurex OIS source contracts',python,['-B','tests/market/eurex-ois.test.py']);
 await run('BoE OIS source contracts',python,['-B','tests/market/boe-ois.test.py']);
 await run('Shared economy source contracts',python,['-B','tests/market/economy-sources.test.py']);
 await run('Official statistics and release bindings',python,['-B','tests/market/official-statistics.test.py']);
 await run('Stats NZ release/workbook contracts',python,['-B','tests/market/stats-nz.test.py']);
 await run('ABS current release workbook contracts',python,['-B','tests/market/abs-statistics.test.py']);
 await run('US and EA21 external source contracts',python,['-B','tests/market/external-core.test.py']);
 await run('Japan external input contracts',python,['-B','tests/market/japan-external.test.py']);
 await run('Japan national CPI source contracts',python,['-B','tests/market/japan-cpi.test.py']);
 await run('Scheduled release acquisition contracts',python,['-B','tests/market/macro-release.test.py']);
 await run('Macro refresh contracts and PostgreSQL',python,['-B','tests/market/macro-refresh.test.py']);
 await run('Reviewed energy contract',python,['-B','tests/market/news-energy.test.py']);
 await run('Post-ingestion publication',python,['tests/market/publication.test.py']);
 for(const file of ['test_ff_import.py','test_ff_refresh.py','test_ff_results.py','test_cpi_period.py'])await run('Calendar '+file,python,['tests/calendar/'+file]);
 if(!fast){
  console.log('CHECK Tracker SQL cache/job invariants');
  const db=new pg.Pool({connectionString:env.DATABASE_URL});try{await db.query((await readFile('tests/fx-tracker/cache.integration.sql','utf8')).replace(/^\\set.*$/mg,''));}finally{await db.end();}
  await run('Weekly calendar refresh PostgreSQL',process.execPath,['tests/calendar/weekly-refresh.integration.mjs']);
  await run('Calendar PostgreSQL reader',process.execPath,['tests/calendar/repository.integration.mjs']);
  await run('Automatic CPI reporting-period reader',process.execPath,['tests/calendar/cpi-release.integration.mjs']);
  await run('Owner/Positions/context PostgreSQL',process.execPath,['tests/positions/integration.mjs']);
  await run('Shared economy PostgreSQL',process.execPath,['tests/market/economies.integration.mjs']);
  await run('Historical economy evidence PostgreSQL',process.execPath,['tests/market/economy-history.integration.mjs']);
  await run('Monetary support PostgreSQL',process.execPath,['tests/market/monetary-support.integration.mjs']);
  await run('Rate expectations PostgreSQL',process.execPath,['tests/market/rate-expectations.integration.mjs']);
  await run('Daily pair research PostgreSQL',process.execPath,['tests/market/pair-research.integration.mjs']);
  await run('Currency ranking PostgreSQL',process.execPath,['tests/market/currency-ranking.integration.mjs']);
  await run('Fundamental source audit PostgreSQL',process.execPath,['tests/market/fundamental-audit.integration.mjs']);
  await run('Macro evidence PostgreSQL',process.execPath,['tests/market/macro-regime.integration.mjs']);
  await run('Country macro / Coverage parity',process.execPath,['tests/market/macro-reader.integration.mjs']);
  await run('Native country-unit and period compatibility',process.execPath,['tests/market/macro-native.integration.mjs']);
  await run('Price-location PostgreSQL',process.execPath,['tests/market/price-location.integration.mjs']);
  await run('Shared news PostgreSQL',process.execPath,['tests/market/news-context.integration.mjs']);
  await run('Country/case timeline PostgreSQL',process.execPath,['tests/market/news-timelines.integration.mjs']);
  await run('World news read-only PostgreSQL',process.execPath,['tests/market/world-news.integration.mjs']);
  await run('News manual refresh job and failure recovery',process.execPath,['tests/market/news-refresh.integration.mjs']);
  await run('Tracker failure/restart lifecycle',process.execPath,['tests/fx-tracker/lifecycle.integration.mjs']);
  const build=await mkdtemp(path.join(tmpdir(),'research-check-build-'));
  for(const entry of ['instrumentation.ts','app','components','lib','data','content','docs','public','ingestion','package.json','tsconfig.json','next.config.ts','postcss.config.mjs','next-env.d.ts'])try{await cp(path.join(root,entry),path.join(build,entry),{recursive:true,filter:src=>!src.includes('__pycache__')&&(!path.basename(src).startsWith('.env')||path.basename(src).endsWith('.example'))});}catch(e){if(e.code!=='ENOENT')throw e;}
  await symlink(path.join(root,'node_modules'),path.join(build,'node_modules'));
  await run('Production build (separate directory)',process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'build','--webpack'],build);
  console.log('Retained build: '+build);
 }
 console.log(fast?'PASS fast checks only.':'PASS full quality gate; no live provider calls.');
}catch(e){console.error('FAIL '+(e.message?.includes('postgres')?'Database check unavailable; inspect local PostgreSQL.':e.message));process.exitCode=1;}
