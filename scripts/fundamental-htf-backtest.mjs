// Explicit offline experiment; no database, network, models or production publication.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {runHtfStudy,summarizeHtf} from '../lib/research/fundamental-htf-study.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const args=process.argv.slice(2);
if(args.length!==2||!['--freeze','--run'].includes(args[0]))throw Error('Usage: node scripts/fundamental-htf-backtest.mjs --freeze NEW_DIRECTORY | --run DIRECTORY');
const output=path.resolve(args[1]),configFile='data/fundamental-htf-study-v1.json';
const config=JSON.parse(await readFile(configFile,'utf8'));
const files=[configFile,'data/monetary-support-v1.json','lib/research/fundamental-pair-study.mjs','lib/research/fundamental-htf-study.mjs','scripts/fundamental-htf-backtest.mjs'];
const implementation=Object.fromEntries(await Promise.all(files.map(async file=>[file,hash(await readFile(file))])));
const inputRaw=await readFile(path.join(config.inputDirectory,'inputs.json'),'utf8');
const inputHash=hash(inputRaw);
if(inputHash!==config.inputSha256)throw Error('Retained input hash mismatch');
const method=JSON.parse(await readFile('data/monetary-support-v1.json','utf8'));
const baseManifest=JSON.parse(await readFile(path.join(config.inputDirectory,'manifest.json'),'utf8'));
if(!isDeepStrictEqual(method,baseManifest.config.monetaryMethod))throw Error('Current/frozen monetary method mismatch');
const write=(name,value)=>writeFile(path.join(output,name),typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
if(args[0]==='--freeze'){
 await mkdir(path.dirname(output),{recursive:true});await mkdir(output);
 await write('protocol.json',{status:'frozen-before-extension-results',frozenAt:new Date().toISOString(),config,method,implementation,inputHash,
  knownHistory:true,warning:'Original outcomes were inspected before this extension; not a pristine preregistration or holdout.',productionWrites:0,modelCalls:0});
 console.log(JSON.stringify({status:'frozen',output,inputHash}));
}else{
 const frozen=JSON.parse(await readFile(path.join(output,'protocol.json'),'utf8'));
 if(!isDeepStrictEqual(frozen.implementation,implementation)||!isDeepStrictEqual(frozen.config,config)||frozen.inputHash!==inputHash)throw Error('Frozen protocol/code/input drift; create a new run');
 const input=JSON.parse(inputRaw),main=runHtfStudy(input,config,method),sensitivity=runHtfStudy(input,config,method,config.sensitivityLagCalendarDays);
 for(const [name,study] of [['main',main],['sensitivity',sensitivity]])for(const [period,months] of [['primary',36],['reference',60]])for(const horizon of config.horizonsMonths){
  const set=study.rows.filter(r=>r.period===period&&r.horizon===horizon);
  if(new Set(set.map(r=>r.entry)).size!==months/horizon||set.filter(r=>r.scope==='pair'&&r.rule==='level').length!==months/horizon*21||set.filter(r=>r.scope==='currency'&&r.rule==='level').length!==months/horizon*7)throw Error(name+' '+period+' '+horizon+'m coverage incomplete; results withheld');
 }
 const summary={main:summarizeHtf(main.rows,config),sensitivity:summarizeHtf(sensitivity.rows,config)};
 await write('observations.json',{main:main.rows,sensitivity:sensitivity.rows});
 await write('decisions.json',{main:main.decisions,sensitivity:sensitivity.decisions});
 await write('prices.json',{...main.prices,...sensitivity.prices});
 await write('skips.json',{main:main.skips,sensitivity:sensitivity.skips});
 await write('summary.json',summary);
 const percentage=x=>x===null?'—':(100*x).toFixed(1)+'%';
 const interval=x=>x===null?'—':x.map(v=>(100*v).toFixed(1)).join('–')+'%';
 const table=items=>['| Scope | Rule | Months | Active | Dates | Correct | Descriptive95% interval |','|---|---|---:|---:|---:|---:|---:|',...items.map(r=>`| ${r.scope} | ${r.rule} | ${r.horizon} | ${r.active}/${r.observations} | ${r.decisionDates} | ${percentage(r.hitRate)} | ${interval(r.intervals.hitRate)} |`)].join('\n');
 await write('report.md',`# Monetary ranking: HTF extension\n\nCurrent-vintage reconstruction. Full fundamental score remains untested.\n\n## 2023–2025\n\n${table(summary.main.filter(r=>r.period==='primary'&&r.subset==='all'))}\n\n## 2018–2022\n\n${table(summary.main.filter(r=>r.period==='reference'&&r.subset==='all'))}\n\nScore level: pair gap or currency score minus5. Six-month score change: currency against an equal geometric basket of the other six. Pair gap change equals the difference of the two score changes; these are not independent factors. Thresholds1 and0.5 were fixed before this extension ran. No tuning.\n\nMonthly, quarterly and half-year windows start in January and do not overlap within each horizon. Pooled pair/currency rows share dates and currencies. Six-month results have only6 primary/10 reference decision dates; confidence intervals are withheld below12 dates. Other intervals resample all units in six-calendar-month time blocks and are descriptive; multiple comparisons and inspected history preclude discovery claims.\n\nMatched non-neutral momentum and policy controls, yearly/unit results,1-day lag sensitivity, neutral coverage and original evidence IDs are in JSON. Spot log returns exclude carry/costs/strategy execution. Fourteen-day lag is assumed availability, not release proof; original series were downloaded later. No causal attribution, new AI interpretation, forward results or live-score change.\n`);
 const artifacts={};for(const file of ['protocol.json','observations.json','decisions.json','prices.json','skips.json','summary.json','report.md'])artifacts[file]=hash(await readFile(path.join(output,file)));
 await write('completed.json',{status:'complete',completedAt:new Date().toISOString(),protocolHash:artifacts['protocol.json'],artifacts,mainRows:main.rows.length,sensitivityRows:sensitivity.rows.length,productionWrites:0,modelCalls:0});
 console.log(JSON.stringify({status:'complete',output,mainRows:main.rows.length,results:summary.main.filter(r=>r.period==='primary'&&r.subset==='all').map(({scope,rule,horizon,active,decisionDates,hitRate,intervals})=>({scope,rule,horizon,active,decisionDates,hitRate,hitInterval:intervals.hitRate}))}));
}
