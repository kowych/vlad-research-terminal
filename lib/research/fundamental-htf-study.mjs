// Offline research only. The production score method and original study stay unchanged.
import {asOf,calendarMonthShift,dayShift,median,monetaryScores,pairsOf,validateInput} from './fundamental-pair-study.mjs';
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const signal=(value,threshold)=>Math.abs(value)+1e-10>=threshold?Math.sign(value):0;
export function scoreAt(input,config,method,cutoff){
 const past=calendarMonthShift(cutoff,-method.changeLookbackMonths),facts={};
 for(const currency of config.currencies){
  const maxAge=currency==='EUR'?10000:method.maximumReferenceAgeDays;
  const now=asOf(input.rates[currency],cutoff,maxAge),before=asOf(input.rates[currency],past,maxAge);
  if(!now||!before)return null;
  facts[currency]={now,before,change:now.value-before.value};
 }
 const rates=Object.fromEntries(config.currencies.map(c=>[c,facts[c].now.value]));
 const changes=Object.fromEntries(config.currencies.map(c=>[c,facts[c].change]));
 return {cutoff,past,facts,scores:monetaryScores(rates,changes,method)};
}
export function decisionAt(input,config,method,entry,lag=config.policyLagCalendarDays){
 const cutoff=dayShift(entry,-lag),now=scoreAt(input,config,method,cutoff);
 const prior=scoreAt(input,config,method,calendarMonthShift(cutoff,-config.scoreChangeMonths));
 if(!now||!prior)return null;
 return {id:entry+':lag'+lag,entry,lag,now,prior,changes:Object.fromEntries(config.currencies.map(c=>[c,now.scores[c]-prior.scores[c]]))};
}
export const zeroReturn=(value,config)=>Math.abs(value)<=config.returnZeroTolerancePct?0:value;
export function basket(values,currency){return values[currency]-mean(Object.entries(values).filter(([c])=>c!==currency).map(([,v])=>v));}
function commonDates(input,config){const sets=Object.fromEntries(config.currencies.map(c=>[c,new Set(input.fx[c].map(p=>p.date))]));return input.fx.EUR.map(p=>p.date).filter(d=>config.currencies.every(c=>sets[c].has(d)));}
export function runHtfStudy(input,config,method,lag=config.policyLagCalendarDays){
 validateInput(input,config);
 const dates=commonDates(input,config),firsts=new Map(),priceMaps=Object.fromEntries(config.currencies.map(c=>[c,new Map(input.fx[c].map(p=>[p.date,p]))]));
 for(const d of dates)if(!firsts.has(d.slice(0,7)))firsts.set(d.slice(0,7),d);
 const datePoints=dates.map(date=>({date})),rows=[],skips=[],decisions={},prices={};
 const retainPrice=date=>{prices[date]??=Object.fromEntries(config.currencies.map(c=>[c,priceMaps[c].get(date)]));};
 for(const [month,entry] of firsts){
  if(month<config.referencePeriod[0]||month>config.primaryPeriod[1])continue;
  const period=month>=config.primaryPeriod[0]?'primary':'reference';
  const decision=decisionAt(input,config,method,entry,lag);
  if(!decision){skips.push({month,reason:'policy-history-gap'});continue;}
  const momentumEnd=asOf(datePoints,dayShift(entry,-1),config.maximumFxAgeDays)?.date;
  const momentumStart=asOf(datePoints,calendarMonthShift(entry,-config.momentumMonths),config.maximumFxAgeDays)?.date;
  if(!momentumStart||!momentumEnd){skips.push({month,reason:'momentum-history-gap'});continue;}
  decision.momentumStart=momentumStart;decision.momentumEnd=momentumEnd;decisions[decision.id]=decision;
  retainPrice(entry);retainPrice(momentumStart);retainPrice(momentumEnd);
  const crossReturn=(base,quote,start,end)=>zeroReturn(100*Math.log(
   (priceMaps[base].get(end).value/priceMaps[quote].get(end).value)/
   (priceMaps[base].get(start).value/priceMaps[quote].get(start).value)),config);
  const currencyReturn=(currency,start,end)=>zeroReturn(mean(config.currencies.filter(c=>c!==currency).map(c=>crossReturn(currency,c,start,end))),config);
  const rates=Object.fromEntries(config.currencies.map(c=>[c,decision.now.facts[c].now.value]));
  const medianRate=median(Object.values(rates));
  for(const horizon of config.horizonsMonths){
   if((Number(month.slice(5))-1)%horizon!==0)continue;
   const exit=firsts.get(calendarMonthShift(month+'-01',horizon).slice(0,7));
   if(!exit){skips.push({month,horizon,reason:'missing-forward-price'});continue;}
   retainPrice(exit);
   const add=(scope,unit,rule,feature,outcome,policyDirection,momentumDirection)=>{
    const direction=signal(feature,rule==='level'?config.levelThreshold:config.changeThreshold);
    rows.push({scope,unit,rule,month,entry,exit,horizon,period,decisionId:decision.id,feature,direction,logReturnPct:outcome,
     signedLogReturnPct:direction*outcome,hit:direction===0?null:Number(direction*outcome>0),policyDirection,momentumDirection});
   };
   for(const {base,quote,pair} of pairsOf(config.currencies)){
    const level=decision.now.scores[base]-decision.now.scores[quote];
    const change=decision.changes[base]-decision.changes[quote];
    const gapChange=level-(decision.prior.scores[base]-decision.prior.scores[quote]);
    if(Math.abs(change-gapChange)>1e-9)throw Error('Score-change/gap-change identity failed');
    for(const [rule,feature] of [['level',level],['gap-change',change]])add('pair',pair,rule,feature,crossReturn(base,quote,entry,exit),Math.sign(rates[base]-rates[quote]),Math.sign(crossReturn(base,quote,momentumStart,momentumEnd)));
   }
   for(const c of config.currencies)for(const [rule,feature] of [['level',decision.now.scores[c]-method.center],['score-change',decision.changes[c]]]){
    add('currency',c,rule,feature,currencyReturn(c,entry,exit),Math.sign(rates[c]-medianRate),Math.sign(currencyReturn(c,momentumStart,momentumEnd)));
   }
  }
 }
 return {rows,skips,decisions,prices};
}
function randomGenerator(seed){let n=seed>>>0;return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};}
export function htfSummary(rows,config,{bootstrap=true}={}){
 const active=rows.filter(r=>r.direction!==0),dates=[...new Set(rows.map(r=>r.entry))].sort();
 const metrics=set=>{
  const out={hitRate:mean(set.map(r=>r.hit)),meanSignedLogReturnPct:mean(set.map(r=>r.signedLogReturnPct))};
  for(const control of ['policy','momentum']){
   const matched=set.filter(r=>r[control+'Direction']!==0);
   out[control+'Matched']=matched.length;
   out[control+'HitRate']=mean(matched.map(r=>Number(r[control+'Direction']*r.logReturnPct>0)));
   out[control+'SignalHitRate']=mean(matched.map(r=>r.hit));
   out[control+'ExcessLogPct']=mean(matched.map(r=>(r.direction-r[control+'Direction'])*r.logReturnPct));
  }
  return out;
 };
 const point=metrics(active),samples=Object.fromEntries(['hitRate','meanSignedLogReturnPct','policyExcessLogPct','momentumExcessLogPct'].map(k=>[k,[]]));
 const horizon=rows[0]?.horizon??1,block=Math.ceil(config.bootstrap.blockCalendarMonths/horizon);
 const sufficient=dates.length>=Math.max(config.bootstrap.minimumDecisionDates,2*block);
 if(bootstrap&&sufficient&&active.length){
  const rand=randomGenerator(config.bootstrap.seed),groups=new Map(dates.map(d=>[d,active.filter(r=>r.entry===d)]));
  for(let i=0;i<config.bootstrap.replicates;i++){
   const picked=[];while(picked.length<dates.length){const start=Math.floor(rand()*dates.length);for(let b=0;b<block&&picked.length<dates.length;b++)picked.push(dates[(start+b)%dates.length]);}
   const result=metrics(picked.flatMap(d=>groups.get(d)));
   for(const k of Object.keys(samples))if(result[k]!==null)samples[k].push(result[k]);
  }
 }
 const intervals=Object.fromEntries(Object.entries(samples).map(([key,values])=>{values.sort((a,b)=>a-b);return [key,values.length?[values[Math.floor(.025*(values.length-1))],values[Math.ceil(.975*(values.length-1))]]:null];}));
 return {observations:rows.length,active:active.length,coverage:rows.length?active.length/rows.length:null,decisionDates:dates.length,activeDates:new Set(active.map(r=>r.entry)).size,units:new Set(active.map(r=>r.unit)).size,
  ...point,intervals,intervalStatus:!bootstrap?'not-requested':!sufficient?'too-few-decision-dates':active.length?'descriptive':'no-active-signals',
  intervalMethod:'circular six-calendar-month time blocks; all units resampled together; descriptive, no multiple-testing correction'};
}
export function summarizeHtf(rows,config){
 const out=[];
 for(const period of ['reference','primary'])for(const scope of ['pair','currency'])for(const horizon of config.horizonsMonths)for(const rule of config.rules[scope]){
  const set=rows.filter(r=>r.period===period&&r.scope===scope&&r.horizon===horizon&&r.rule===rule);
  out.push({period,scope,horizon,rule,subset:'all',...htfSummary(set,config)});
  for(const year of [...new Set(set.map(r=>r.month.slice(0,4)))])out.push({period,scope,horizon,rule,subset:year,...htfSummary(set.filter(r=>r.month.startsWith(year)),config,{bootstrap:false})});
  if(period==='primary')for(const unit of [...new Set(set.map(r=>r.unit))].sort())out.push({period,scope,horizon,rule,subset:unit,...htfSummary(set.filter(r=>r.unit===unit),config,{bootstrap:false})});
 }
 return out;
}
