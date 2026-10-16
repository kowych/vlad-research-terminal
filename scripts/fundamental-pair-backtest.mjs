// Explicit offline research. Reads the shared DB; no provider, AI, publication or trading calls.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {runStudy,summarizeStudy} from '../lib/research/fundamental-pair-study.mjs';
const root=process.cwd(),hash=x=>createHash('sha256').update(x).digest('hex');
const args=process.argv.slice(2);if(args.length!==2||args[0]!=='--output')throw Error('Usage: fundamental:backtest -- --output NEW_DIRECTORY');
const output=path.resolve(args[1]),config=JSON.parse(await readFile('data/fundamental-pair-study-v1.json','utf8'));
await mkdir(path.dirname(output),{recursive:true});await mkdir(output); // Never overwrite a prior run.
const implementation={};for(const file of ['data/fundamental-pair-study-v1.json','lib/research/fundamental-pair-study.mjs','scripts/fundamental-pair-backtest.mjs'])implementation[file]=hash(await readFile(file));
const manifest={id:randomUUID(),status:'frozen-before-outcomes',createdAt:new Date().toISOString(),config,implementation,
 basis:'current-vintage reconstruction; not a point-in-time or full composite-rating validation',
 sources:'immutable observation IDs and retained snapshots from shared Macro PostgreSQL',productionWrites:0,modelCalls:0};
const write=(name,value)=>writeFile(path.join(output,name),typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
await write('protocol.json',manifest);
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(root,false,{info(){},error(){}});
const db=new (require('pg').Client)({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
let input;
try{await db.connect();await db.query('begin isolation level repeatable read read only');
 const {rows}=await db.query(`select ss.id::text series_id,s.slug source,ss.external_id,ss.unit,ss.frequency,c.iso2,
  coalesce(c.currency_code,e.currency_code) currency,i.slug indicator,x.definition,
  o.id::text id,o.period_start::text date,o.value::float8 value,o.ingested_at::text known_at,
  o.published_at::text published_at,o.as_of_date::text vintage,o.raw_payload->'snapshotIds' snapshot_ids,
  o.raw_payload->'sourceMetadata' source_metadata
 from source_series ss join sources s on s.id=ss.source_id join indicators i on i.id=ss.indicator_id
 left join countries c on c.id=ss.country_id left join economy_source_series x on x.source_series_id=ss.id
 left join economies e on e.id=x.economy_id
 join lateral(select distinct on(period_start) * from observations z where z.source_series_id=ss.id and value is not null
  and period_start between '2010-01-01' and '2026-06-30' and ingested_at<=current_timestamp
  and (published_at is null or published_at<=current_timestamp) and (as_of_date is null or as_of_date<=current_date)
  order by period_start,as_of_date desc nulls last,ingested_at desc,id desc) o on true
 where s.slug='bis-policy-rates' or (e.slug='euro-area' and ss.external_id='FM.B.U2.EUR.4F.KR.DFR.LEV')
 or (s.slug='ecb-data-portal' and i.slug='fx-usd' and c.iso2 in ('DE','GB','NZ','JP','AU','CA'))
 order by currency,source,date`);
 input={exportedAt:new Date().toISOString(),rates:{},fx:{},series:[]};
 const seen=new Set();for(const row of rows){
  if(!config.currencies.includes(row.currency))continue;
  const kind=row.indicator==='fx-usd'?'fx':'rates';
  if(kind==='fx'&&row.unit!=='USD per local currency')throw Error('FX quote unit mismatch');
  if(kind==='rates'&&row.unit!=='percent per annum')throw Error('Policy unit mismatch');
  if(!seen.has(row.series_id)){seen.add(row.series_id);input.series.push({id:row.series_id,kind,currency:row.currency,source:row.source,external:row.external_id,unit:row.unit,frequency:row.frequency,definition:row.definition});}
  (input[kind][row.currency]??=[]).push(Object.fromEntries(Object.entries(row).filter(([k])=>['id','date','value','known_at','published_at','vintage','snapshot_ids','source_metadata'].includes(k))));
 }
 const dates=input.fx.EUR?.map(p=>p.date)??[];
 input.fx.USD=dates.map(date=>({date,value:1,id:'USD-numeraire:'+date}));
 await db.query('commit');
}finally{await db.end();}
const raw=JSON.stringify(input)+'\n';await write('inputs.json',raw);
const result=runStudy(input,config);
if(new Set(result.rows.filter(r=>r.period==='primary'&&r.horizon===config.primaryHorizon).map(r=>r.month)).size!==36)throw Error('Primary coverage incomplete; results withheld.');
const summary=summarizeStudy(result.rows,config);
const sensitivity=runStudy(input,config,config.sensitivityLagCalendarDays),lagSummary=summarizeStudy(sensitivity.rows,config);
await write('summary.json',{main:summary,sensitivity:lagSummary});await write('skips.json',{main:result.skips,sensitivity:sensitivity.skips});
const csv=rows=>{if(!rows.length)return '';const keys=Object.keys(rows[0]),cell=x=>'"'+String(x??'').replaceAll('"','""')+'"';return [keys.map(cell).join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\n')+'\n';};
await write('observations.csv',csv(result.rows));await write('sensitivity-observations.csv',csv(sensitivity.rows));
const fmt=(x,pct=false)=>x===null?'—':(pct?100*x:x).toFixed(1)+(pct?'%':'');
const table=(items)=>['| Rule | Sample | Active | Hit | Mean signed log return | vs momentum |','|---|---|---:|---:|---:|---:|',...items.map(s=>`| ${s.rule} | ${s.subset} | ${s.active}/${s.observations} | ${fmt(s.hitRate,true)} | ${fmt(s.meanSignedLogReturnPct)}% | ${fmt(s.excessMomentumLogPct)} pp |`)].join('\n');
const report=`# Fundamental pair-bias experiment\n\n**Exploratory policy-component test. Full 0–10 rating remains unvalidated.**\n\nFixed protocol: 2023–2025 primary; 2018–2022 chronological reference. All seven currencies, 21 unordered pairs. Primary score: clipped 0–10 policy index; gap ≥1 point. Level coefficient 1.5; six-month change coefficient 0.5; each relative to the peer median. Controls: policy level ≥1pp; six-month differential change ≥0.5pp; agreement requires both. Primary horizon: three reference sessions, sampled monthly. One-session, week, month and quarter checks are secondary. This sparse sample is not a daily-entry simulation. Entry: first common ECB reference of each month. One-week exits use five reference sessions; quarterly entries are Jan/Apr/Jul/Oct only. No parameter fitting.\n\nPolicy inputs lag entry by 14 calendar days; one-day lag is reported separately. This is a sensitivity convention, not reconstructed publication evidence. Source history was downloaded later and can contain revisions. EUR uses the deposit facility throughout, avoiding the BIS MRO/DFR splice. Its official change-event value remains effective until the next published change; an earlier seed event is retained. Missing daily BIS observations never receive this event-continuity treatment. Japanese rate regimes follow BIS metadata, not an overnight-average substitution.\n\n${table(summary.filter(s=>s.period==='primary'&&s.horizon===config.primaryHorizon&&s.subset==='all'))}\n\n## Annual stability — one-month horizon\n\n${table(summary.filter(s=>s.period==='primary'&&s.horizon==='month'&&/^20/.test(s.subset)))}\n\n## Every pair — monthly level rule\n\n${table(summary.filter(s=>s.period==='primary'&&s.horizon==='month'&&s.rule==='level'&&s.subset.includes('/')))}\n\n## AUD/NZD — one-month horizon, all rules\n\n${table(summary.filter(s=>s.period==='primary'&&s.horizon==='month'&&s.subset==='AUD/NZD'))}\n\nAll horizons, rules, pair breakdowns, chronological reference and lag sensitivity are retained in summary.json. Each CSV row retains input observation IDs. Neutral signals are excluded from hit/return metrics and retained in coverage. Zero returns are failures, not successes. Momentum uses three-month returns ending before entry; its metrics use exactly the active policy sample.\n\n## Interpretation limits\n\nSigned log spot-reference returns describe direction, not executable strategy profits. No spread, financing, slippage, stops or leverage. ECB reference prices are informational. Policy differentials are a component, not the composite index. A higher rate may already be priced; tightening can coexist with depreciation. No causal explanation is established.\n\nCross pairs share currencies and dates. Descriptive 95% circular time-block intervals resample all pairs together, in six-month blocks. There are only 36 monthly and 12 quarterly primary decisions. Pair/month rows are not independent trials. Multiple rules/horizons/pairs are exploratory; intervals are not adjusted proof of discovery. Chronological comparison is not an untouched holdout, and the researcher knows the broad historical episodes.\n\n## Next validation gate\n\nFreeze a versioned complete scoring rule and weights before testing. Supply as-released macro vintages, contemporaneous policy expectations and risk/external facts, with availability cutoffs. Reconstruct ratings without future prices and without using a model's hindsight as evidence; review separately against original packets. Compare score gaps and changes against policy-only and momentum controls on matched dates, assess missing/neutral coverage, yearly/pair consistency and genuinely unseen forward observations. Do not promote this monetary baseline into published 0–10 rankings.\n\nSources: [BIS definitions](https://data.bis.org/topics/CBPOL), [country compilation metadata](https://www.bis.org/statistics/cbpol/cbpol_doc.pdf), [ECB FX reference framework](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html).\n`;
await write('report.md',report);
await write('manifest.json',{...manifest,status:'complete',completedAt:new Date().toISOString(),inputSha256:hash(raw),series:input.series,
 rows:result.rows.length,sensitivityRows:sensitivity.rows.length,skips:result.skips.length});
console.log(JSON.stringify({output,primary:summary.filter(s=>s.period==='primary'&&s.horizon===config.primaryHorizon&&['all','AUD/NZD'].includes(s.subset)),rows:result.rows.length,skips:result.skips.length}));
