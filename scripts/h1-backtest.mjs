// Explicit offline study; no provider imports, database connection or source writes.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {atr,qualityBars,generateSetups,dailyFromH1,setupFeatures,technicalPass,localParts,validBar} from '../lib/market/h1-setups.mjs';
import {lowerBound,executeH1Plan} from '../lib/research/h1-execution.mjs';
import {blockInterval} from '../lib/research/bias-summary.mjs';
import {loadHistory,snapshotBars,shiftDay,weekday} from '../lib/research/bias-data.mjs';
import {calculateTracker} from '../lib/fx-tracker/calculations.js';
import {biasDirection} from '../lib/research/bias-replay.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),hash=s=>createHash('sha256').update(s).digest('hex');
const args=process.argv.slice(2),options={};for(let i=0;i<args.length;i++){if(!['--vault','--output'].includes(args[i])||!args[i+1])throw Error('Usage: npm run h1:backtest -- [--vault PATH] [--output NEW_DIRECTORY]');options[args[i].slice(2)]=args[++i];}
const vault=path.resolve(options.vault??path.join(os.homedir(),'Documents/Brain')),out=path.resolve(options.output??path.join(root,'reports/bias','h1-'+new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8)));
const config=JSON.parse(await readFile(path.join(root,'data/h1-study-v1.json'),'utf8'));
const normalized=JSON.parse(execFileSync(process.env.FX_TRACKER_PYTHON||path.join(root,'.venv/bin/python'),['-B',path.join(root,'ingestion/h1_history.py'),vault],{maxBuffer:200*1024*1024}));
const biasConfig=JSON.parse(await readFile(path.join(root,'data/bias-study-v1.json'),'utf8')),biasHistory=loadHistory(vault,biasConfig);
const implementations={};for(const f of ['data/h1-study-v1.json','lib/market/h1-setups.mjs','lib/research/h1-execution.mjs','scripts/h1-backtest.mjs','ingestion/h1_history.py','lib/fx-tracker/calculations.js','lib/research/bias-data.mjs','lib/research/bias-summary.mjs'])implementations[f]=hash(await readFile(path.join(root,f)));
await mkdir(path.dirname(out),{recursive:true});await mkdir(out,{mode:0o700});
const write=(f,v)=>writeFile(path.join(out,f),typeof v==='string'?v:JSON.stringify(v,null,2),{flag:'wx',mode:0o600});
await write('manifest.json',{status:'frozen-before-outcomes',createdAt:new Date().toISOString(),config,implementations,sources:[...normalized.sources,...biasHistory.sources],quality:normalized.audit});
console.log('Frozen study: '+out);
const biasCache=new Map();
function biasAt(s,pair){
 const key=s.confirmedAt;if(biasCache.has(key))return biasCache.get(key)[pair]??null;
 const p=localParts(s.decisionAt),pairs={};if(p.hour===0){biasCache.set(key,{});return null;}
 for(const pair of biasConfig.instruments){const bars=snapshotBars(biasHistory.series[pair],p.day,20,{minimumDailyHours:20,completedThroughHour:p.hour});if(bars)pairs[pair]=bars;}
 // The known NZD spike can contaminate strength/context. Do not repair it.
 if(p.day>='2026-04-29'&&p.day<='2026-06-17'){biasCache.set(key,{});return null;}
 const input={pairs,todayEvents:[],weekEvents:[],context:null};const calculated=calculateTracker(input,new Date(s.decisionAt).toISOString()),results={};
 for(const c of calculated.cards){if(!pairs[c.pair]||!biasConfig.dxyDependencies.every(dep=>pairs[dep]))continue;results[c.pair]={bias:biasDirection(c),two:c.closeBias?.sig==='long'?1:c.closeBias?.sig==='short'?-1:0};}
 biasCache.set(key,results);return results[pair]??null;
}
const opportunities=[],quality={},attention=[];
const period=d=>d<='2024-12-31'?'development':d<='2025-12-31'?'validation':'later-seen';
for(const pair of config.instruments){
 const raw=normalized.series[pair],h1=qualityBars(raw.h1),m5=raw.m5,spread=config.spread[pair],hourMap=new Map(h1.map(b=>[b.t,b])),groups=new Map();
 for(const b of m5){const t=Math.floor(b.t/3600000)*3600000;if(!groups.has(t))groups.set(t,[]);groups.get(t).push(b);}
 const hourlyAtr=new Map(h1.map((b,i)=>[b.t,atr(h1.slice(Math.max(0,i-14),i+1))]));
 const matched=new Map();for(const [t,bars] of groups){const h=hourMap.get(t);if(!h||h.quarantined||bars.length!==12||bars.some((b,i)=>b.t!==t+i*300000||!validBar(b))){matched.set(t,false);continue;}
  const tol=Math.max(2*spread,.005*(hourlyAtr.get(t)||spread));matched.set(t,Math.abs(Math.max(...bars.map(b=>b.h))-h.h)<=tol&&Math.abs(Math.min(...bars.map(b=>b.l))-h.l)<=tol&&Math.abs(bars.at(-1).c-h.c)<=tol);}
 quality[pair]={hours:h1.length,quarantinedHours:h1.filter(b=>b.quarantined).length,issues:h1.filter(b=>b.qualityIssue).map(b=>({t:new Date(b.t).toISOString(),reason:b.qualityIssue})),matchedM5Hours:[...matched.values()].filter(Boolean).length,totalM5Hours:matched.size};
 const setups=generateSetups(h1,spread);console.log(pair+': '+setups.length+' causal blocks');
 for(const s of setups){
  const closed=h1.slice(0,s.barIndex+1),d1=dailyFromH1(closed,s.decisionAt),features=setupFeatures(s,closed,d1);if(!features.historyReady)continue;
  const b=biasAt(s,pair),filters={baseline:true,'sweep-before-block':features.sweep,'sweep+cost':features.sweep&&features.riskSpreads>=10,'sweep+cost+ma20':features.sweep&&features.riskSpreads>=10&&features.maAligned,'technical-watch':technicalPass(features),'technical-watch+bias':b?technicalPass(features)&&b.bias===s.dir:null,'technical-watch+two-candle':b?technicalPass(features)&&b.two===s.dir:null};
  const execution=executeH1Plan(s,m5,{checkHour:b=>matched.get(Math.floor(b.t/3600000)*3600000)===true});
  const date=localParts(s.decisionAt).day,end=execution.exitAt?localParts(execution.exitAt).day:date;
  const firstTouch=m5.slice(lowerBound(m5,s.confirmedAt),lowerBound(m5,s.expiresAt)).find(b=>s.dir===1?b.l<=s.entry:b.h>=s.entry);
  const record={pair,date,firstTouchAt:firstTouch?.t??null,period:period(date)===period(end)?period(date):'purged',...s,features,bias:b,filters,execution};opportunities.push(record);
 }
 // Attention at the personal decision clock. Consumed first touches never return.
 const eligibleDays=[...new Set(h1.filter(b=>!b.quarantined).map(b=>localParts(b.t).day))];
 for(const date of eligibleDays){const read=h1.find(b=>localParts(b.t).day===date&&localParts(b.t).hour===13);if(!read)continue;const clock=read.t+30*60000;
  const available=h1.filter(b=>b.t+3600000+120000<=clock);if(available.length<600||available.at(-1).quarantined||dailyFromH1(available,clock).length<20)continue;
  const candidates=opportunities.filter(s=>s.pair===pair&&s.filters['technical-watch']&&s.decisionAt<=clock&&s.expiresAt>clock&&(s.firstTouchAt===null||s.firstTouchAt>=clock));
  attention.push({date,pair,candidates:candidates.length>0?1:0});
 }
}
const dates=opportunities.map(s=>s.date).sort(),grid=[];for(let d=dates[0];d<=dates.at(-1);d=shiftDay(d,1))if(weekday(d))grid.push(d);
const summaries=[];
for(const pair of [...config.instruments,'pooled'])for(const p of ['all','development','validation','later-seen'])for(const arm of config.arms){
 const rows=opportunities.filter(s=>(pair==='pooled'||s.pair===pair)&&s.period!=='purged'&&(p==='all'||s.period===p));
 // A missing Bias input is unknown; use a common eligible subset for that ablation.
 const common=rows.filter(s=>s.filters[arm]!==null),known=common.filter(s=>s.execution.netR!==null),selected=known.filter(s=>s.filters[arm]);
 const dateGrid=grid.filter(d=>p==='all'||period(d)===p),diffs=new Map(dateGrid.map(d=>[d,0]));
 const vsTechnical=new Map(dateGrid.map(d=>[d,0]));for(const s of known)vsTechnical.set(s.date,vsTechnical.get(s.date)+(s.filters[arm]?s.execution.netR:0)-(s.filters['technical-watch']?s.execution.netR:0));
 for(const s of known)diffs.set(s.date,diffs.get(s.date)+(s.filters[arm]?s.execution.netR:0)-s.execution.netR);
 const costs=config.slippageSpreadMultiples.map(slippage=>({slippageSpreads:slippage,meanNetR:selected.length?selected.reduce((x,s)=>x+s.execution.grossR-s.spread*(1+slippage)/Math.abs(s.entry-s.stop),0)/selected.length:null}));
 const exits={};for(const s of common.filter(s=>s.filters[arm]))exits[s.execution.outcome]=(exits[s.execution.outcome]??0)+1;
 const leads=selected.map(s=>s.execution.leadMinutes).sort((a,b)=>a-b);
 let busy=-Infinity;const nonOverlap=[];for(const s of [...selected].sort((a,b)=>a.decisionAt-b.decisionAt)){if(s.decisionAt<=busy)continue;nonOverlap.push(s);busy=s.execution.exitAt;}
 summaries.push({pair,period:p,arm,opportunities:common.length,missingBias:rows.length-common.length,technicalCandidates:common.filter(s=>s.filters[arm]).length,filled:selected.length,wins:selected.filter(s=>s.execution.netR>0).length,costs,meanNetR:costs[0].meanNetR,exits,medianLeadMinutes:leads.length?leads[Math.floor(leads.length/2)]:null,pairedDeltaRPerSession:dateGrid.length?[...diffs.values()].reduce((a,b)=>a+b,0)/dateGrid.length:null,pairedInterval:blockInterval(diffs,dateGrid,config.bootstrap),pairedVsTechnical:{deltaRPerSession:dateGrid.length?[...vsTechnical.values()].reduce((a,b)=>a+b,0)/dateGrid.length:null,interval:blockInterval(vsTechnical,dateGrid,config.bootstrap)},nonOverlap:{fills:nonOverlap.length,meanNetR:nonOverlap.length?nonOverlap.reduce((a,s)=>a+s.execution.netR,0)/nonOverlap.length:null}});
}
const watch=opportunities.filter(s=>s.filters['technical-watch']),timing={candidates:watch.length,missedBeforeAvailability:watch.filter(s=>s.execution.outcome==='missed-before-available').length,filled:watch.filter(s=>s.execution.netR!==null).length};
const report=['# H1 structural watch — exploratory study','', 'Not a full strategy backtest. Historical arrivals, native-D1 parity, macro/grade, news, financing and M15 confirmation are unverified. 2026 was already inspected. No thresholds were tuned after this run.','', '| Pair | Period | Arm | Candidates | Fills | Net R/fill (spread) | +1 spread slippage | Paired ΔR/session [95%] |','|---|---|---|---:|---:|---:|---:|---|',...summaries.filter(s=>s.pair!=='pooled'&&['baseline','technical-watch','technical-watch+bias','technical-watch+two-candle'].includes(s.arm)).map(s=>`| ${s.pair} | ${s.period} | ${s.arm} | ${s.technicalCandidates} | ${s.filled} | ${s.meanNetR?.toFixed(4)??'—'} | ${s.costs[1].meanNetR?.toFixed(4)??'—'} | ${s.pairedDeltaRPerSession?.toFixed(4)??'—'} ${JSON.stringify(s.pairedInterval)} |`),'','Rejected signals stay at zero in the paired comparison. Overlapping opportunities are diagnostics; non-overlap supplementary results are in summary.json. Withheld execution paths never become wins/losses.','', 'All source hashes, quality exclusions, fills, decisions and unfilled/withheld outcomes are retained. No historical calendar pass was fabricated.'].join('\n');
await write('opportunities.json',opportunities);await write('summary.json',{summaries,quality,timing,attention});await write('report.md',report);
// Verify the frozen identities after simulation.
for(const s of [...normalized.sources,...biasHistory.sources])if(hash(await readFile(s.path))!==s.sha256)throw Error('Source changed during study');
await write('acceptance.json',{sourceHashesUnchanged:true,opportunities:opportunities.length,purged:opportunities.filter(s=>s.period==='purged').length,quality,timing,status:'completed-exploratory-no-live-writes'});
console.log(JSON.stringify({out,opportunities:opportunities.length,timing,gold:summaries.filter(s=>s.pair==='XAU/USD'&&s.period==='all'&&['baseline','technical-watch'].includes(s.arm))}));
