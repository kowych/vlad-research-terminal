// Read-only archive study. Never collects sources, publishes scores or clears risk.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {moduleUrl} from './server-module-loader.mjs';
import {selectDecisions,evaluateDecision,summarize} from '../lib/research/daily-bias-study.mjs';
const [outputArg]=process.argv.slice(2);if(!outputArg||process.argv.length!==3)throw Error('Usage: node scripts/daily-bias-backtest.mjs NEW_DIRECTORY');
const output=path.resolve(outputArg),hash=b=>createHash('sha256').update(b).digest('hex');
const files=['lib/market/context-contract.ts','data/price-location.json','lib/market/price-location.ts','lib/market/currency-bias.ts','scripts/server-module-loader.mjs','data/daily-bias-v2.json','data/monetary-support-v2.json','data/daily-bias-v3.json','data/monetary-support-v3.json','data/monetary-support-v4.json','lib/market/utc-session.ts','lib/market/fx-session-clock.mjs','data/monetary-economies.json','lib/market/daily-bias.ts','lib/research/daily-bias-study.mjs','scripts/daily-bias-backtest.mjs'];
const implementation=Object.fromEntries(await Promise.all(files.map(async f=>[f,hash(await readFile(f))])));
await mkdir(path.dirname(output),{recursive:true});await mkdir(output);
const write=(f,x)=>writeFile(path.join(output,f),JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
await write('implementation.json',Object.fromEntries(await Promise.all(files.map(async f=>[f,await readFile(f,'utf8')]))));
await write('protocol.json',{frozenAt:new Date().toISOString(),implementation,version:'archived-daily-bias-study-v1',horizons:[1,5,20],
 sampling:'First archived directional decision per supported pair and UTC day. All arms share that decision; no later replacement.',
 entry:'Next native UTC H4 open strictly after both assessment and publication. Require the entry H4 bar closed and acquired by audit cutoff.',
 exit:'Close of 1/5/20 consecutive native weekday D1 sessions, counting the entry weekday. Sunday entry counts Monday first.',
 arms:{score:'Score direction only',d1:'Score plus aligned D1',d1h4:'Score plus aligned D1 and closed H4 trigger at prior zone',full:'Actual ready/A++ only; no fabricated reviews'},
 inference:'Diagnostic archive replay. Pair rows share dates/currencies; horizons overlap. No independent-trial, strategy P/L, significance or edge claim. History inspected; no untouched holdout.',
 costs:'Spot directional returns only. No measured spread, slippage, financing or executable-fill claim.',archiveLimit:'Intraday development versions; no per-context implementation hash. Frozen study code does not prove historical rule identity.',productionWrites:0,providerCalls:0,modelCalls:0});
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd(),false,{info(){},error(){}});const pg=require('pg'),db=new pg.Client({connectionString:process.env.DATABASE_URL});
const {MARKET_CATALOG}=await import(moduleUrl(new URL('../lib/market/catalog.ts',import.meta.url)));
const {supportsDailyBias}=await import(moduleUrl(new URL('../lib/market/daily-bias.ts',import.meta.url)));
const {CONTEXT_RULE_VERSION}=await import(moduleUrl(new URL('../lib/market/context-contract.ts',import.meta.url)));
const {eligiblePoiBar}=await import(moduleUrl(new URL('../lib/market/price-location.ts',import.meta.url)));
const supported=MARKET_CATALOG.instruments.filter(i=>i.assetClass==='fx'&&supportsDailyBias(i.label)).map(i=>i.id);
await db.connect();let input;
try{
 await db.query('begin isolation level repeatable read read only');
 const at=(await db.query('select clock_timestamp()::text at')).rows[0].at;
 const curves=(await db.query(`select s.slug source,e.currency_code currency,count(*)::int observations,count(distinct o.period_start)::int dates,min(o.period_start)::text first,max(o.period_start)::text last,min(o.ingested_at)::text first_known from observations o join source_series ss on ss.id=o.source_series_id join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id join economy_source_series x on x.source_series_id=ss.id join economies e on e.id=x.economy_id where i.slug in ('ois-zero-rate','ois-discount-factor') group by 1,2 order by 2`)).rows;
 const contexts=(await db.query(`select id::text,as_of::text,published_at::text,payload->'dailyBias' daily_bias,payload->'priceLocation'->'structures' structures from instrument_context_versions where rule_version=$2 and payload ? 'dailyBias' and published_at<=$1 and as_of<=$1 order by published_at,id`,[at,CONTEXT_RULE_VERSION])).rows;
 const coverage=(await db.query(`select v.series_slug,count(distinct v.bar_start)::int bars,min(v.bar_start)::text first,max(v.bar_end)::text last,min(r.available_at)::text first_known from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id where v.series_slug=any($1::text[]) and r.available_at<=$2 group by 1 order by 1`,[supported.flatMap(id=>['h4','d1'].map(tf=>id+'.twelvedata.poi.'+tf+'.v1')),at])).rows;
 const from=contexts[0]?.as_of??at;
 const prices=(await db.query(`select distinct on(v.series_slug,v.bar_start) v.id::text,v.input_revision_id::text input_id,v.series_slug,v.bar_start::text start,v.bar_end::text end,v.open,v.high,v.low,v.close,r.available_at::text available_at from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id where v.series_slug=any($1::text[]) and r.available_at<=$2 and r.generated_at<=$2 and v.bar_end<=$2 and v.bar_start>=date_trunc('day',$3::timestamptz) order by v.series_slug,v.bar_start,r.generated_at desc,r.available_at desc,r.id desc`,[supported.flatMap(id=>['h4','d1'].map(tf=>id+'.twelvedata.poi.'+tf+'.v1')),at,from])).rows;
 input={at,curves,contexts,coverage,prices,supported};await db.query('commit');
}finally{await db.end();}
await write('inputs.json',input);
const groups=new Map();let rejected=0;
for(const p of input.prices){const b={...p,inputId:p.input_id,start:new Date(p.start).toISOString(),end:new Date(p.end).toISOString(),availableAt:new Date(p.available_at).toISOString()},tf=p.series_slug.includes('.h4.')?'H4':'D1';if(!eligiblePoiBar(b,tf)){rejected++;continue;}const a=groups.get(p.series_slug)??[];a.push(b);groups.set(p.series_slug,a);}
const decisions=selectDecisions(input.contexts,supported),rows=[];
for(const d of decisions)for(const horizon of [1,5,20])rows.push(evaluateDecision(d,groups.get(d.pair+'.twelvedata.poi.h4.v1')??[],groups.get(d.pair+'.twelvedata.poi.d1.v1')??[],input.at,horizon));
const metrics=summarize(rows),counts={};for(const c of input.contexts)for(const [id,b] of Object.entries(c.daily_bias??{}))if(supported.includes(id))counts[b.state]=(counts[b.state]??0)+1;
const summary={cutoff:input.at,archiveVersions:input.contexts.length,firstPublished:input.contexts[0]?.published_at??null,lastPublished:input.contexts.at(-1)?.published_at??null,counts,decisionDates:new Set(decisions.map(d=>d.date)).size,curveDates:Object.fromEntries(input.curves.map(c=>[c.currency,c.dates])),rejectedOutcomeBars:rejected,metrics,
 verdict:metrics.some(m=>m.matured>0)?'descriptive-only':'not-estimable-no-matured-outcomes',fullHistoricalValidation:'unavailable: missing multi-year USD/EUR/JPY forwards and geopolitical/execution review history'};
await write('decisions.json',decisions);await write('observations.json',rows);await write('summary.json',summary);
const artifacts={};for(const f of ['protocol.json','implementation.json','inputs.json','decisions.json','observations.json','summary.json'])artifacts[f]=hash(await readFile(path.join(output,f)));
await write('completed.json',{completedAt:new Date().toISOString(),status:'archive-audit-complete',validation:summary.verdict,artifacts,productionWrites:0,providerCalls:0,modelCalls:0});
console.log(JSON.stringify({output,...summary},null,2));
