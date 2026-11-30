// Offline policy-component experiment. Never publishes production currency scores.
export const dayShift=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export const monthShift=(s,n)=>{const d=new Date(s.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);};
export function calendarMonthShift(s,n){const d=new Date(s+'T12:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);}
export const pairsOf=currencies=>[...currencies].sort().flatMap((base,i,a)=>a.slice(i+1).map(quote=>({base,quote,pair:base+'/'+quote})));
export function asOf(points,cutoff,maxAge=10){
 // Never interpolate or bridge absent policy regimes with an indefinitely old rate.
 let lo=0,hi=points.length;while(lo<hi){const m=(lo+hi)>>1;if(points[m].date<=cutoff)lo=m+1;else hi=m;}
 const p=points[lo-1];return p&&p.date>=dayShift(cutoff,-maxAge)?p:null;
}
export function validateInput(input,config){
 for(const key of ['rates','fx'])for(const c of config.currencies){
  const points=input[key]?.[c];if(!Array.isArray(points)||!points.length)throw Error('Missing '+key+' '+c);
  let last='';for(const p of points){if(!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||p.date<=last||!Number.isFinite(p.value)||(key==='fx'&&p.value<=0)||!p.id)throw Error('Invalid '+key+' '+c);last=p.date;}
 }
}
export function features(input,config,entry,lag=config.policyLagCalendarDays){
 const cutoff=dayShift(entry,-lag),past=calendarMonthShift(cutoff,-config.changeLookbackMonths),out={};
 for(const c of config.currencies){const maxAge=config.policyContinuity?.[c]==='effective-until-next-published-change'?10000:10,now=asOf(input.rates[c],cutoff,maxAge),before=asOf(input.rates[c],past,maxAge);
  if(!now||!before)return null;
  out[c]={now,before,change:now.value-before.value};
 }
 return {cutoff,past,currencies:out};
}
export function median(values,convention='upper-middle'){const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);return convention==='average-middle'&&sorted.length%2===0?(sorted[middle-1]+sorted[middle])/2:sorted[middle];}
export function monetaryScores(rates,changes,method){
 const currencies=Object.keys(rates),m=median(currencies.map(c=>rates[c]),method.medianConvention),d=median(currencies.map(c=>changes[c]),method.medianConvention);
 if(currencies.length!==(method.universe?.length??7)||currencies.some(c=>!Number.isFinite(rates[c])||!Number.isFinite(changes[c]))||(method.currencies&&JSON.stringify([...currencies].sort())!==JSON.stringify([...method.currencies].sort())))throw Error('Incomplete monetary universe');
 return Object.fromEntries(currencies.map(c=>[c,Math.max(0,Math.min(10,method.center+method.levelCoefficient*(rates[c]-m)+method.changeCoefficient*(changes[c]-d)))]));
}
export function direction(rule,level,change,momentum,config){
 const l=Math.abs(level)+1e-10>=config.levelThresholdPp?Math.sign(level):0;
 const d=Math.abs(change)+1e-10>=config.changeThresholdPp?Math.sign(change):0;
 if(rule==='level')return l;if(rule==='change')return d;if(rule==='agreement')return l!==0&&l===d?l:0;
 if(rule==='momentum')return Math.sign(momentum);throw Error('Unknown rule');
}
export function pairPrice(input,base,quote,date){
 const b=input.fx[base].find(p=>p.date===date),q=input.fx[quote].find(p=>p.date===date);
 return b&&q?{value:b.value/q.value,baseId:b.id,quoteId:q.id}:null;
}
export function runStudy(input,config,lag=config.policyLagCalendarDays){
 validateInput(input,config);
 const dates=input.fx.EUR.map(p=>p.date).filter(d=>config.currencies.every(c=>input.fx[c].some(p=>p.date===d)));
 const firsts=new Map();for(const d of dates)if(!firsts.has(d.slice(0,7)))firsts.set(d.slice(0,7),d);
 const rows=[],skips=[];const min=config.referencePeriod[0],max=config.primaryPeriod[1];
 for(const [month,entry] of firsts){if(month<min||month>max)continue;
  const f=features(input,config,entry,lag);if(!f){skips.push({month,reason:'policy-history-gap'});continue;}
  const priorCutoff=dayShift(entry,-1),priorMonth=calendarMonthShift(entry,-config.momentumLookbackMonths);
  const scores=monetaryScores(Object.fromEntries(config.currencies.map(c=>[c,f.currencies[c].now.value])),Object.fromEntries(config.currencies.map(c=>[c,f.currencies[c].change])),config.monetaryMethod);
  for(const {base,quote,pair} of pairsOf(config.currencies)){
   const b=f.currencies[base],q=f.currencies[quote],level=b.now.value-q.now.value,change=b.change-q.change;
   const pastB=asOf(input.fx[base],priorMonth),pastQ=asOf(input.fx[quote],priorMonth),lastB=asOf(input.fx[base],priorCutoff),lastQ=asOf(input.fx[quote],priorCutoff);
   if(!pastB||!pastQ||!lastB||!lastQ){skips.push({month,pair,reason:'momentum-history-gap'});continue;}
   const momentum=Math.log((lastB.value/lastQ.value)/(pastB.value/pastQ.value));
   const open=pairPrice(input,base,quote,entry);
   for(const horizon of Object.keys(config.horizons)){
    // Quarterly windows are disjoint Jan/Apr/Jul/Oct entries; monthly and weekly entries are monthly.
    if(horizon==='quarter'&&![1,4,7,10].includes(Number(month.slice(5))))continue;
    const exit=typeof config.horizons[horizon]==='number'?dates[dates.indexOf(entry)+config.horizons[horizon]]:firsts.get(monthShift(entry,horizon==='month'?1:3).slice(0,7));
    const close=exit?pairPrice(input,base,quote,exit):null;
    if(!close){skips.push({month,pair,horizon,reason:'missing-forward-price'});continue;}
    const outcome=100*Math.log(close.value/open.value);
    const period=month>=config.primaryPeriod[0]?'primary':'reference';
    for(const rule of config.rules){const scoreGap=scores[base]-scores[quote],sign=rule==='score'?Math.abs(scoreGap)+1e-10>=config.monetaryMethod.gapThreshold?Math.sign(scoreGap):0:direction(rule,level,change,momentum,config);
     rows.push({month,entry,exit,period,pair,base,quote,horizon,rule,lag,policyCutoff:f.cutoff,pastPolicyCutoff:f.past,
      baseScore:scores[base],quoteScore:scores[quote],scoreGap,baseRate:b.now.value,quoteRate:q.now.value,levelPp:level,changePp:change,momentumDirection:Math.sign(momentum),direction:sign,
      logReturnPct:outcome,signedLogReturnPct:sign*outcome,hit:sign===0?null:sign*outcome>0?1:0,
      baseRateId:b.now.id,quoteRateId:q.now.id,pastBaseRateId:b.before.id,pastQuoteRateId:q.before.id,
      entryBaseFxId:open.baseId,entryQuoteFxId:open.quoteId,exitBaseFxId:close.baseId,exitQuoteFxId:close.quoteId,
      momentumBaseStartId:pastB.id,momentumQuoteStartId:pastQ.id,momentumBaseEndId:lastB.id,momentumQuoteEndId:lastQ.id,
      momentumHit:sign===0?null:Math.sign(momentum)*outcome>0?1:0,
      deltaMomentumSignedPct:sign===0?null:(sign-Math.sign(momentum))*outcome});
    }
   }
  }
 }
 return {rows,skips};
}
function rng(seed){let v=seed>>>0;return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296;};}
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
export function summary(rows,config){
 const active=rows.filter(r=>r.direction!==0),months=[...new Set(rows.map(r=>r.month))].sort();
 const metric=a=>({hitRate:mean(a.map(r=>r.hit)),meanSignedLogReturnPct:mean(a.map(r=>r.signedLogReturnPct)),
  momentumHitRate:mean(a.map(r=>r.momentumHit)),excessMomentumLogPct:mean(a.map(r=>r.deltaMomentumSignedPct))});
 const point=metric(active),random=rng(config.bootstrap.seed),samples={hitRate:[],meanSignedLogReturnPct:[],excessMomentumLogPct:[]};
 const groups=new Map(months.map(m=>[m,active.filter(r=>r.month===m)]));
 const step=rows[0]?.horizon==='quarter'?3:1,block=Math.max(1,Math.ceil(config.bootstrap.blockMonths/step));
 if(months.length>=2*block&&active.length){for(let b=0;b<config.bootstrap.replicates;b++){
  const selected=[];while(selected.length<months.length){const start=Math.floor(random()*months.length);for(let j=0;j<block&&selected.length<months.length;j++)selected.push(months[(start+j)%months.length]);}
  const m=metric(selected.flatMap(d=>groups.get(d)));for(const k of Object.keys(samples))if(m[k]!==null)samples[k].push(m[k]);
 }}
 const intervals=Object.fromEntries(Object.entries(samples).map(([k,a])=>{a.sort((x,y)=>x-y);return [k,a.length?[a[Math.floor(.025*(a.length-1))],a[Math.ceil(.975*(a.length-1))]]:null];}));
 return {observations:rows.length,active:active.length,coverage:rows.length?active.length/rows.length:null,
  decisionMonths:months.length,activeMonths:new Set(active.map(r=>r.month)).size,pairs:new Set(active.map(r=>r.pair)).size,...point,
  intervals,intervalMethod:'descriptive circular time-block bootstrap; all pairs resampled together; no independent-pair assumption'};
}
export function summarizeStudy(rows,config){
 const out=[];
 for(const period of ['primary','reference'])for(const horizon of Object.keys(config.horizons))for(const rule of config.rules){
  const set=rows.filter(r=>r.period===period&&r.horizon===horizon&&r.rule===rule);
  out.push({period,horizon,rule,subset:'all',...summary(set,config)});
  for(const year of [...new Set(set.map(r=>r.month.slice(0,4)))])out.push({period,horizon,rule,subset:year,...summary(set.filter(r=>r.month.startsWith(year)),{...config,bootstrap:{...config.bootstrap,replicates:0}})});
  if(period==='primary'&&['month',config.primaryHorizon].includes(horizon))for(const pair of pairsOf(config.currencies).map(p=>p.pair))out.push({period,horizon,rule,subset:pair,...summary(set.filter(r=>r.pair===pair),config)});
 }
 return out;
}
