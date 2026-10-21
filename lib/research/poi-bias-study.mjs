// Offline POI entry experiment. No production state or source writes.
const H4=14400000,DAY=86400000;
const ms=s=>Date.parse(s),iso=t=>new Date(t).toISOString();
export const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
export const direction=v=>Math.abs(v)<=1e-10?0:Math.sign(v);
export function weekdayGap(start,end){
 for(let t=start;t<end;){if(![0,6].includes(new Date(t).getUTCDay()))return true;t=Math.min(end,Math.floor(t/DAY)*DAY+DAY);}return false;
}
export function studyBars(raw,eligiblePoiBar){
 const audit={rejected:0,bySeries:{}},groups={};
 for(const r of raw){const tf=r.series_slug.includes('.h4.')?'H4':'D1';
  // Keep actual acquisition in the frozen raw export; this clock is explicitly reconstructed.
  const b={id:r.id,inputId:r.input_id,start:r.start,end:r.end,open:r.open,high:r.high,low:r.low,close:r.close,availableAt:r.end,t:ms(r.start),e:ms(r.end)};
  if(!eligiblePoiBar(b,tf)){audit.rejected++;continue;}
  (groups[r.series_slug]??=[]).push(b);
 }
 for(const [key,bars] of Object.entries(groups)){
  bars.sort((a,b)=>a.t-b.t);
  for(let i=1;i<bars.length;i++)if(bars[i].t<bars[i-1].e)throw Error('Duplicate or overlapping source bar');
  const ranges=[];
  for(let i=0;i<bars.length;i++){
   const b=bars[i],pc=bars[i-1]?.close??b.open,tr=Math.max(b.high-b.low,Math.abs(b.high-pc),Math.abs(b.low-pc));
   const previous=ranges.slice(-48).sort((a,b)=>a-b),median=previous.length===48?(previous[23]+previous[24])/2:null;
   b.suspect=median>0&&tr>25*median;ranges.push(tr);
  }
  audit.bySeries[key]={bars:bars.length,first:bars[0].start,last:bars.at(-1).end,weekdayGaps:bars.slice(1).filter((b,i)=>weekdayGap(bars[i].e,b.t)).length,suspectBars:bars.filter(b=>b.suspect).map(b=>({id:b.id,start:b.start,high:b.high,low:b.low}))};
 }
 return {groups,audit};
}
function firstAt(bars,t){let lo=0,hi=bars.length;while(lo<hi){const m=(lo+hi)>>1;if(bars[m].t<t)lo=m+1;else hi=m;}return lo;}
export function generateCandidates(h,d,detectPoi,config){
 const candidates=[],skips=[];
 const points=[];
 for(let i=2;i<h.length;i++){
  if(h.slice(i-2,i+1).some(b=>b.suspect)){skips.push({family:'H4-FVG',reason:'formation-source-anomaly',at:h[i].end,ids:h.slice(i-2,i+1).map(b=>b.id)});continue;}
  for(const p of detectPoi(h.slice(i-2,i+1),[],h[i].end))if(p.kind.startsWith('fvg-'))points.push({...p,family:'H4-FVG',formationIds:h.slice(i-2,i+1).map(b=>b.id),stop:p.kind==='fvg-up'?Math.min(...h.slice(i-2,i+1).map(b=>b.low)):Math.max(...h.slice(i-2,i+1).map(b=>b.high))});
 }
 for(let i=2;i<d.length;i++){
  const formation=d.slice(i-2,i+1);if(formation.some(b=>b.suspect)){skips.push({family:'D1-swing-rejection',reason:'formation-source-anomaly',at:d[i].end,ids:formation.map(b=>b.id)});continue;}
  const anomalies=h.filter(b=>b.suspect&&b.t<formation[2].e&&b.e>formation[0].t);
  for(const p of detectPoi([],formation,d[i].end))if(p.kind.startsWith('swing-'))points.push({...p,family:'D1-swing-rejection',formationIds:formation.map(b=>b.id),quarantineAt:anomalies.length?Math.min(...anomalies.map(b=>b.e)):null});
 }
 const from=ms(config.start+'T00:00Z'),through=ms(config.end+'T23:59:59.999Z');
 for(const p of points){
  const confirmed=ms(p.confirmedAt);if(confirmed<h[0].t||confirmed>through)continue;
  const dir=['fvg-up','swing-low'].includes(p.kind)?1:-1;
  let previous=confirmed;
  for(let i=firstAt(h,confirmed);i<h.length;i++){
   const b=h[i];if(b.t>through)break;
   if(b.suspect||p.quarantineAt!==null&&p.quarantineAt!==undefined&&p.quarantineAt<=b.t){skips.push({pointId:p.id,family:p.family,reason:'source-anomaly',at:b.start});break;}
   if(weekdayGap(previous,b.t)){skips.push({pointId:p.id,family:p.family,reason:'lifecycle-gap',at:b.start});break;}
   previous=b.e;
   if(p.family==='H4-FVG'){
    if(b.high<p.low||b.low>p.high){
     if(dir===1&&b.high<p.low||dir===-1&&b.low>p.high){skips.push({pointId:p.id,family:p.family,reason:'gap-across-zone',at:b.start});break;}
     continue;
    }
    if(b.t>=from)candidates.push({pointId:p.id,family:p.family,dir,confirmedAt:p.confirmedAt,formationIds:p.formationIds,touchId:b.id,touchAt:b.start,entryIndex:i,entry:dir===1?p.high:p.low,stop:p.stop,limit:true});
    break;
   }
   const raid=dir===1?b.low<p.low:b.high>p.high;
   if(!raid)continue;
   if((dir===1?b.close>p.low:b.close<p.high)&&b.t>=from){
    const j=firstAt(h,b.e);
    if(j<h.length&&!weekdayGap(b.e,h[j].t)&&h[j].t<=through)candidates.push({pointId:p.id,family:p.family,dir,confirmedAt:p.confirmedAt,formationIds:p.formationIds,touchId:b.id,touchAt:b.start,signalAt:b.end,entryIndex:j,entry:h[j].open,stop:dir===1?b.low:b.high,limit:false});
   }
   break; // Strictly taken swing is consumed even when the rejection fails.
  }
 }
 return {candidates,skips};
}
export function executeCandidate(s,h,config,delay=0){
 let i=s.entryIndex,entry=s.entry,stop=s.stop;
 const fail=(status,extra={})=>({status,lowR:null,highR:null,exitAt:null,highExitAt:null,ambiguous:false,...extra});
 if(s.limit){
  if(h[i].t<ms(s.confirmedAt)+delay*H4)return fail('missed-before-available');
  if(s.dir===1?h[i].open<=stop:h[i].open>=stop)return fail('entry-gap-through-stop');
 }else{
  const targetTime=ms(s.signalAt)+delay*H4;
  const j=firstAt(h,targetTime);
  for(let k=i;k<j&&k<h.length;k++)if(s.dir===1?h[k].low<=stop:h[k].high>=stop)return fail('invalidated-during-delay');
  if(j>=h.length)return fail('missing-entry');
  if(weekdayGap(ms(s.signalAt),h[i].t))return fail('entry-gap');
  for(let k=i+1;k<=j;k++)if(weekdayGap(h[k-1].e,h[k].t))return fail('entry-gap');
  i=j;entry=h[i].open;
 }
 if(h[i].start.slice(0,10)>config.end)return fail('entry-after-window');
 const risk=s.dir*(entry-stop);
 if(!(risk>0))return fail('invalid-risk');
 const target=entry+s.dir*config.targetR*risk,entryAt=h[i].start,deadline=h[i].t+config.maxHoldCalendarDays*DAY;
 let low=null,high=null,lowAt=null,highAt=null,ambiguous=false,previous=h[i].t;
 const close=(which,r,at)=>{if(which==='low'){low=r;lowAt=at;}else{high=r;highAt=at;}};
 const closeBoth=(r,at)=>{if(low===null)close('low',r,at);if(high===null)close('high',r,at);};
 for(let k=i;k<h.length;k++){
  const b=h[k];
  if(b.suspect)return fail('source-anomaly',{entryAt,entry,stop,target,risk,ambiguous});
  if(weekdayGap(previous,b.t))return fail('execution-gap',{entryAt,entry,stop,target,risk,ambiguous});
  previous=b.e;
  if(k>i&&(s.dir===1?b.open<=stop:b.open>=stop)){closeBoth(s.dir*(b.open-entry)/risk,b.start);break;}
  if(k>i&&(s.dir===1?b.open>=target:b.open<=target)){closeBoth(config.targetR,b.start);break;}
  if(b.t>=deadline){closeBoth(s.dir*(b.open-entry)/risk,b.start);break;}
  const sl=s.dir===1?b.low<=stop:b.high>=stop,tp=s.dir===1?b.high>=target:b.low<=target;
  const intrabarFill=k===i&&s.limit&&(s.dir===1?b.open>entry:b.open<entry);
  if(sl){
   if(tp)ambiguous=true;
   if(low===null)close('low',-1,b.end);
   if(high===null)close('high',tp?config.targetR:-1,b.end);
  }else if(tp){
   if(intrabarFill){ambiguous=true;if(high===null)close('high',config.targetR,b.end);}
   else closeBoth(config.targetR,b.end);
  }
  if(low!==null&&high!==null)break;
 }
 if(low===null||high===null)return fail('missing-forward-path',{entryAt,entry,stop,target,risk,ambiguous});
 return {status:'known',entryAt,entryIndex:i,entry,stop,target,risk,lowR:low,highR:high,exitAt:lowAt,highExitAt:highAt,ambiguous};
}
const rnd=seed=>{let n=seed>>>0;return()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};};
export function blockInterval(values,config){
 if(values.length<config.minimumDays)return null;
 const random=rnd(config.seed),samples=[];
 for(let j=0;j<config.replicates;j++){let sum=0,n=0;while(n<values.length){const start=Math.floor(random()*values.length);for(let k=0;k<config.blockCalendarDays&&n<values.length;k++,n++)sum+=values[(start+k)%values.length];}samples.push(sum/values.length);}
 samples.sort((a,b)=>a-b);return [samples[Math.floor(.025*(samples.length-1))],samples[Math.ceil(.975*(samples.length-1))]];
}
export function calendarGrid(start,end){const a=[];for(let t=ms(start+'T00:00Z');t<=ms(end+'T00:00Z');t+=DAY)a.push(iso(t).slice(0,10));return a;}
export function pairedSummary(rows,config){
 const output=[],grid=calendarGrid(config.start,config.end);
 for(const family of config.families)for(const delay of config.delayBars){
  const all=rows.filter(r=>r.family===family&&r.delay===delay),known=all.filter(r=>r.execution.status==='known'&&r.bias!==null),selected=known.filter(r=>r.aligned);
  const summary={family,delay,candidates:all.length,known:known.length,selected:selected.length,missingBias:all.filter(r=>r.execution.status==='known'&&r.bias===null).length,neutralBias:known.filter(r=>r.bias===0).length,ambiguous:known.filter(r=>r.execution.ambiguous).length,skips:Object.fromEntries([...new Set(all.filter(r=>r.execution.status!=='known').map(r=>r.execution.status))].map(k=>[k,all.filter(r=>r.execution.status===k).length])),costs:[]};
  for(const cost of config.costScenariosR){
   const arm=(set,bound)=>({n:set.length,meanR:mean(set.map(r=>r.execution[bound]-cost)),totalR:set.reduce((s,r)=>s+r.execution[bound]-cost,0),winRate:mean(set.map(r=>Number(r.execution[bound]-cost>0)))});
   const byDate=new Map(grid.map(d=>[d,0]));for(const r of known)if(!r.aligned&&byDate.has(r.execution.entryAt.slice(0,10)))byDate.set(r.execution.entryAt.slice(0,10),byDate.get(r.execution.entryAt.slice(0,10))-(r.execution.lowR-cost));
   const value={costR:cost,baseline:arm(known,'lowR'),aligned:arm(selected,'lowR'),optimisticBaseline:arm(known,'highR'),optimisticAligned:arm(selected,'highR'),pairedDeltaRPerDay:mean([...byDate.values()]),pairedInterval:blockInterval([...byDate.values()],config.bootstrap)};
   summary.costs.push(value);
  }
  summary.byYear={};for(const year of [...new Set(known.map(r=>r.execution.entryAt.slice(0,4)))]){
   const a=known.filter(r=>r.execution.entryAt.startsWith(year)),b=a.filter(r=>r.aligned);
   summary.byYear[year]={baselineN:a.length,alignedN:b.length,baselineMeanR:mean(a.map(r=>r.execution.lowR-config.primaryCostR)),alignedMeanR:mean(b.map(r=>r.execution.lowR-config.primaryCostR))};
  }
  summary.byPair={};for(const pair of [...new Set(known.map(r=>r.pair))].sort()){
   const a=known.filter(r=>r.pair===pair),b=a.filter(r=>r.aligned);summary.byPair[pair]={baselineN:a.length,alignedN:b.length,baselineMeanR:mean(a.map(r=>r.execution.lowR-config.primaryCostR)),alignedMeanR:mean(b.map(r=>r.execution.lowR-config.primaryCostR))};
  }
  const replay=aligned=>{
   const busy=new Map(),accepted=[];
   for(const r of [...known].sort((a,b)=>ms(a.execution.entryAt)-ms(b.execution.entryAt)||ms(b.confirmedAt)-ms(a.confirmedAt)||a.pointId.localeCompare(b.pointId))){
    if(aligned&&!r.aligned||ms(r.execution.entryAt)<(busy.get(r.pair)??-Infinity))continue;
    accepted.push(r);busy.set(r.pair,ms(r.execution.exitAt));
   }
   return {n:accepted.length,meanR:mean(accepted.map(r=>r.execution.lowR-config.primaryCostR)),totalR:accepted.reduce((s,r)=>s+r.execution.lowR-config.primaryCostR,0),records:accepted.map(r=>r.id)};
  };
  summary.conditionalOnePerPair={baseline:replay(false),aligned:replay(true),limit:'Known-path opportunities only; not complete portfolio replay or capital returns.'};
  output.push(summary);
 }
 return output;
}
