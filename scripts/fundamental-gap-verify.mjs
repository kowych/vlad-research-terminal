// Independent Node parity against the existing frozen score engine. No network/DB.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {decisionAt} from '../lib/research/fundamental-htf-study.mjs';
import {calendarMonthShift,dayShift} from '../lib/research/fundamental-pair-study.mjs';
const args=process.argv.slice(2);
if(args.length!==1)throw Error('Usage: node scripts/fundamental-gap-verify.mjs RUN_DIRECTORY');
const output=path.resolve(args[0]),load=async p=>JSON.parse(await readFile(p,'utf8'));
const protocol=await load(path.join(output,'protocol.json')),config=protocol.config,method=protocol.method;
const raw=await readFile(path.join(config.inputDirectory,'inputs.json'));
if(createHash('sha256').update(raw).digest('hex')!==config.inputSha256)throw Error('Input hash mismatch');
const input=JSON.parse(raw),rows=await load(path.join(output,'observations.json')),decisions=await load(path.join(output,'decisions.json'));
const near=(a,b)=>{if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>1e-9)throw Error('Numeric mismatch '+a+' '+b);};
const cache=new Map(),readDecision=entry=>{if(!cache.has(entry))cache.set(entry,decisionAt(input,{...config,sensitivityLagCalendarDays:1},method,entry));return cache.get(entry);};
for(const [entry,packet] of Object.entries(decisions)){
 const independent=readDecision(entry);
 for(const which of ['now','prior']){
  if(packet[which].cutoff!==independent[which].cutoff||packet[which].past!==independent[which].past)throw Error('Cutoff mismatch');
  for(const c of config.currencies){
   near(packet[which].scores[c],independent[which].scores[c]);
   for(const point of ['now','before'])if(packet[which].facts[c][point].id!==independent[which].facts[c][point].id)throw Error('Source ID mismatch');
  }
 }
}
const fx=Object.fromEntries(config.currencies.map(c=>[c,new Map(input.fx[c].map(p=>[p.date,p.value]))]));
const common=input.fx.USD.map(p=>p.date).filter(d=>config.currencies.every(c=>fx[c].has(d))),firsts=new Map();
for(const d of common)if(!firsts.has(d.slice(0,7)))firsts.set(d.slice(0,7),d);
const cross=(a,b,start,end)=>100*Math.log((fx[a].get(end)/fx[b].get(end))/(fx[a].get(start)/fx[b].get(start)));
const old=await load('reports/fundamental-pairs/2026-10-17-htf-v2/observations.json');
const retained=new Map(old.sensitivity.filter(r=>r.scope==='pair').map(r=>[[r.entry,r.horizon,r.unit,r.rule].join(':'),r]));
let priorParity=0;
for(const r of rows){
 const [a,b]=r.pair.split('/'),d=readDecision(r.entry),i=common.indexOf(r.entry);
 if(r.exit!==firsts.get(calendarMonthShift(r.month+'-01',r.horizon).slice(0,7)))throw Error('Exit mismatch');
 if(r.phase!==(Number(r.month.slice(5))-1)%r.horizon)throw Error('Phase mismatch');
 const end=config.periods[r.period][1];
 if(r.exit.slice(0,7)>calendarMonthShift(end+'-01',1).slice(0,7))throw Error('Unpurged boundary');
 near(r.features.level,d.now.scores[a]-d.now.scores[b]);near(r.features.change,d.changes[a]-d.changes[b]);
 near(r.features.policy,d.now.facts[a].now.value-d.now.facts[b].now.value);
 near(r.features.momentum,cross(a,b,r.momentumStart,r.riskEnd));near(r.logReturnPct,cross(a,b,r.entry,r.exit));
 const prior=common.slice(i-config.riskLookbackSessions-1,i);
 if(prior[0]!==r.riskStart||prior.at(-1)!==r.riskEnd||r.riskEnd>=r.entry)throw Error('Risk window mismatch');
 const returns=prior.slice(1).map((end,k)=>cross(a,b,prior[k],end)),m=returns.reduce((a,b)=>a+b,0)/returns.length;
 const sigma=Math.sqrt(returns.reduce((a,x)=>a+(x-m)**2,0)/(returns.length-1));
 near(r.riskScalePct,sigma*Math.sqrt(config.riskSessionsPerMonth*r.horizon));near(r.normalizedReturn,r.logReturnPct/r.riskScalePct);
 for(const rule of ['level','gap-change']){
  const original=retained.get([r.entry,r.horizon,r.pair,rule].join(':'));
  if(original){near(r.features[rule==='level'?'level':'change'],original.feature);near(r.logReturnPct,original.logReturnPct);priorParity++;}
 }
}
const setups=await load(path.join(output,'setup-observations.json'));
for(const r of setups){
 const d=readDecision(r.day),a=r.sym.slice(0,3),b=r.sym.slice(3);
 if(r.cutoff!==dayShift(r.day,-1))throw Error('Setup cutoff mismatch');
 near(r.features.level,d.now.scores[a]-d.now.scores[b]);near(r.features.change,d.changes[a]-d.changes[b]);
 for(const k of ['level','change']){
  const v=r.features[k],expected=Math.abs(v)+1e-10>=config.thresholds[k]&&Math.abs(v)>1e-10&&Math.sign(v)===r.dir;
  if(r.accepted[k]!==expected)throw Error('Filter mismatch');
 }
}
const result={status:'independent-node-score-price-risk-parity-passed',rows:rows.length,packets:Object.keys(decisions).length,setups:setups.length,priorRuleParity:priorParity,limitations:'Does not independently reproduce bootstrap or original setup execution.'};
await writeFile(path.join(output,'verification.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify(result));
