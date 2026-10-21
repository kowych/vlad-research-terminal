// Explicit offline FVG/swing bias study. No provider, model, database or publication.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import path from 'node:path';
import {moduleUrl} from './server-module-loader.mjs';
import {decisionAt} from '../lib/research/fundamental-htf-study.mjs';
import {dayShift} from '../lib/research/fundamental-pair-study.mjs';
import {studyBars,generateCandidates,executeCandidate,pairedSummary,direction} from '../lib/research/poi-bias-study.mjs';
const args=process.argv.slice(2);
if(!['--freeze','--run','--verify'].includes(args[0])||!args[1]||args.length!==(args[0]==='--freeze'?4:2)||args[0]==='--freeze'&&args[2]!=='--prices')throw Error('Usage: node scripts/poi-bias-study.mjs --freeze NEW_DIRECTORY --prices EXPORT_JSON | --run DIRECTORY | --verify DIRECTORY');
const output=path.resolve(args[1]),hash=b=>createHash('sha256').update(b).digest('hex'),load=async f=>JSON.parse(await readFile(f,'utf8'));
const files=['data/poi-bias-study-v1.json','data/monetary-support-v1.json','data/price-location.json','lib/market/price-location.ts','lib/research/poi-bias-study.mjs','lib/research/fundamental-htf-study.mjs','lib/research/fundamental-pair-study.mjs','scripts/server-module-loader.mjs','scripts/poi-bias-study.mjs'];
const config=await load(files[0]),method=await load(files[1]),poiPolicy=await load(files[2]);
const implementation=Object.fromEntries(await Promise.all(files.map(async f=>[f,hash(await readFile(f))])));
const policyRaw=await readFile(config.policyInputs),policyHash=hash(policyRaw);
if(policyHash!==config.policySha256)throw Error('Policy history drift');
if(!isDeepStrictEqual(method,(await load('reports/fundamental-pairs/2026-10-16-v2/manifest.json')).config.monetaryMethod))throw Error('Score method drift');
const write=(name,value)=>writeFile(path.join(output,name),Buffer.isBuffer(value)||typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
if(args[0]==='--freeze'){
 const prices=await readFile(args[3]),raw=JSON.parse(prices);
 if(!raw.exportedAt||!raw.bars?.length||!raw.series?.length)throw Error('Missing price export provenance');
 await mkdir(output,{recursive:false,mode:0o700});await write('price-inputs.json',prices);
 await write('protocol.json',{status:'frozen-before-this-study; inspected-history',frozenAt:new Date().toISOString(),config,method,poiPolicy,implementation,priceHash:hash(prices),policyHash,priceExportedAt:raw.exportedAt,actualArrivalTimesRetained:true,reconstructedClock:'bar end, not original historical availability',productionWrites:0,modelCalls:0});
 console.log(JSON.stringify({status:'frozen',output,priceBars:raw.bars.length}));
}else{
 const frozen=await load(path.join(output,'protocol.json')),pricesRaw=await readFile(path.join(output,'price-inputs.json'));
 if(!isDeepStrictEqual(frozen.config,config)||!isDeepStrictEqual(frozen.implementation,implementation)||frozen.priceHash!==hash(pricesRaw)||frozen.policyHash!==policyHash)throw Error('Frozen input/code/config drift');
 if(args[0]==='--verify'){
  const completed=await load(path.join(output,'completed.json'));
  for(const [f,h] of Object.entries(completed.artifacts))if(hash(await readFile(path.join(output,f)))!==h)throw Error('Artifact drift: '+f);
  console.log(JSON.stringify({status:'hashes-verified',artifacts:Object.keys(completed.artifacts).length}));
 }else{
  const {detectPoi,eligiblePoiBar}=await import(moduleUrl(new URL('../lib/market/price-location.ts',import.meta.url)));
  const raw=JSON.parse(pricesRaw),{groups,audit}=studyBars(raw.bars,eligiblePoiBar),inputs=JSON.parse(policyRaw),rows=[],lifecycleSkips=[],packets={},cache=new Map(),coverage=[];
  const instruments=poiPolicy.instruments.filter(i=>i.symbol.split('/').every(c=>config.currencies.includes(c)));
  if(instruments.length!==11)throw Error('Unexpected supported instrument universe');
  for(const item of instruments){
   const h=groups[item.id+'.twelvedata.poi.h4.v1'],d=groups[item.id+'.twelvedata.poi.d1.v1'];
   if(!h?.length||!d?.length)throw Error('Missing source history '+item.id);
   const sourceDefinition=raw.series.filter(s=>s.slug.startsWith(item.id+'.'));
   if(sourceDefinition.length!==2||sourceDefinition.some(s=>s.session_id!==poiPolicy.sessionId||s.selection_policy!==poiPolicy.seriesSelectionPolicy))throw Error('Session/source mismatch');
   const generated=generateCandidates(h,d,detectPoi,config);
   lifecycleSkips.push(...generated.skips.map(r=>({...r,pair:item.symbol})));
   coverage.push({pair:item.symbol,h4Bars:h.length,d1Bars:d.length,candidates:generated.candidates.length,h4First:h[0].start,h4Last:h.at(-1).end});
   for(const s of generated.candidates)for(const delay of config.delayBars){
    const execution=executeCandidate(s,h,config,delay);
    const at=execution.entryAt??h[s.entryIndex].start,day=at.slice(0,10);
    if(!cache.has(day))cache.set(day,decisionAt(inputs,config,method,day));
    const packet=cache.get(day),[base,quote]=item.symbol.split('/');
    if(packet)packets[day]=packet;
    const gap=packet?packet.now.scores[base]-packet.now.scores[quote]:null,bias=gap===null?null:direction(gap);
    rows.push({...s,id:[item.id,s.pointId,s.touchAt,delay].join(':'),pair:item.symbol,delay,decisionAt:at,policyCutoff:dayShift(day,-config.policyLagCalendarDays),scoreGap:gap,bias,aligned:bias!==null&&bias!==0&&bias===s.dir,execution});
   }
  }
  const summary=pairedSummary(rows,config);
  for(const r of rows)if(r.execution.status==='known'&&r.execution.lowR>r.execution.highR+1e-9)throw Error('Invalid execution bounds');
  await write('observations.json',rows);await write('policy-packets.json',packets);await write('quality.json',{audit,coverage,lifecycleSkips});await write('summary.json',summary);
  const fmt=v=>v===null?'—':v.toFixed(3),report=['# FVG/swing entries with currency-score direction','',config.inference,'',config.costs,'','| Setup | Delay H4 bars | Known paths | Aligned | Baseline R/trade | Aligned R/trade | Paired ΔR/calendar day [descriptive95%] |','|---|---:|---:|---:|---:|---:|---|'];
  for(const s of summary){const c=s.costs.find(x=>x.costR===config.primaryCostR);report.push(`| ${s.family} | ${s.delay} | ${s.known} | ${s.selected} | ${fmt(c.baseline.meanR)} | ${fmt(c.aligned.meanR)} | ${fmt(c.pairedDeltaRPerDay)} ${JSON.stringify(c.pairedInterval)} |`);}
  report.push('','Table uses conservative OHLC paths and assumed0.10R cost per fill; target2R. Optimistic bounds,0/0.05/0.20R costs, pair/year counts, source anomalies, exclusions and a separate conditional one-position-per-pair replay remain in JSON.','',config.comparison,'','FVG stop: extreme of three formation candles. Swing stop: raid extreme, next-open entry. Bias is only the sign of current nominal-policy score gap; no gap threshold, six-month change veto or new fundamental factor.','',config.execution,'','Unknown paths do not become wins, losses or zero-profit trades. Excluding them does not prove unbiased coverage. No original spread/swap, historical arrival, OANDA session parity, exposure cap or MTM drawdown claim. Current-vintage model scores are not historical reviewed publications.');
  await write('report.md',report.join('\n')+'\n');
  const artifacts={};for(const f of ['price-inputs.json','protocol.json','observations.json','policy-packets.json','quality.json','summary.json','report.md'])artifacts[f]=hash(await readFile(path.join(output,f)));
  await write('completed.json',{status:'completed-exploratory-known-path-study',completedAt:new Date().toISOString(),artifacts,observations:rows.length,policyPackets:Object.keys(packets).length,pairs:instruments.length,productionWrites:0,modelCalls:0});
  console.log(JSON.stringify({status:'completed-exploratory',output,observations:rows.length,pairs:instruments.length,results:summary.map(s=>({family:s.family,delay:s.delay,known:s.known,selected:s.selected,cost:s.costs.find(c=>c.costR===config.primaryCostR)}))}));
 }
}
