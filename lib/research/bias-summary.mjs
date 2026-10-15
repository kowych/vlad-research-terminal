const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const median=a=>{if(!a.length)return null;const b=[...a].sort((a,b)=>a-b);return (b[Math.floor((b.length-1)/2)]+b[Math.ceil((b.length-1)/2)])/2;};
function random(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
export function blockInterval(values,grid,{seed=38151,repetitions=1000,blockSessions=20}={}){
 if(values.size<30||grid.length<blockSessions*2)return null;
 const n=grid.length,sums=[0],counts=[0];for(let i=0;i<n*2;i++){const v=values.get(grid[i%n]);sums.push(sums.at(-1)+(v??0));counts.push(counts.at(-1)+(v===undefined?0:1));}
 const rng=random(seed),samples=[];for(let b=0;b<repetitions;b++){let total=0,count=0;for(let used=0;used<n;){const start=Math.floor(rng()*n),length=Math.min(blockSessions,n-used);total+=sums[start+length]-sums[start];count+=counts[start+length]-counts[start];used+=length;}if(count)samples.push(total/count);}
 samples.sort((a,b)=>a-b);return [samples[Math.floor(samples.length*.025)],samples[Math.min(samples.length-1,Math.floor(samples.length*.975))]];
}
export function summarize(rows,grid,config){
 const groups=new Map();for(const row of rows){for(const period of [row.period,'all']){const key=[row.pair,row.horizon,period,row.method].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}}
 const out=[];
 for(const [key,items] of groups){const [pair,horizon,period,method]=key.split('|'),active=items.filter(r=>r.direction!==0),wins=active.filter(r=>r.grossAtr>0).length,ties=active.filter(r=>r.grossAtr===0).length;
  const baseline=groups.get([pair,horizon,period,'ma20'].join('|'));const baseMap=new Map(baseline.map(r=>[r.date,r]));
  const costs=config.costScenariosAtr.map(cost=>{
   const net=items.map(r=>r.grossAtr-(r.direction?cost:0));
   const diffs=new Map(items.map(r=>{const b=baseMap.get(r.date);if(!b)throw Error('Unmatched benchmark date');return [r.date,(r.grossAtr-(r.direction?cost:0))-(b.grossAtr-(b.direction?cost:0))];}));
   return {costAtr:cost,activeMeanAtr:mean(active.map(r=>r.grossAtr-cost)),allMeanAtr:mean(net),deltaVsMa20Atr:mean([...diffs.values()]),intervalVsMa20:cost===0.025?blockInterval(diffs,grid.filter(d=>period==='all'||(d<=config.periods.developmentEnd?'development':d<=config.periods.validationEnd?'validation':'chronological-test')===period),config.bootstrap):null};
  });
  out.push({pair,horizon:Number(horizon),period,method,eligible:items.length,active:active.length,coverage:active.length/items.length,hitRate:active.length?wins/active.length:null,ties,grossActiveAtr:mean(active.map(r=>r.grossAtr)),grossMedianAtr:median(active.map(r=>r.grossAtr)),maeAtr:mean(active.map(r=>r.maeAtr)),mfeAtr:mean(active.map(r=>r.mfeAtr)),longCount:active.filter(r=>r.direction===1).length,shortCount:active.filter(r=>r.direction===-1).length,longMeanAtr:mean(active.filter(r=>r.direction===1).map(r=>r.grossAtr)),shortMeanAtr:mean(active.filter(r=>r.direction===-1).map(r=>r.grossAtr)),costs});
 }
 return out;
}
export function pairedAblation(rows,grid,config){
 const selected=rows.filter(r=>r.pair==='XAU/USD'&&r.horizon===1),result=[];
 for(const period of ['all','development','validation','chronological-test']){
  const full=selected.filter(r=>r.method==='price-bias'&&(period==='all'||r.period===period));const ablated=new Map(selected.filter(r=>r.method==='price-bias-no-two'&&(period==='all'||r.period===period)).map(r=>[r.date,r]));
  const differences=new Map(full.map(r=>{const a=ablated.get(r.date);if(!a)throw Error('Missing ablation pair');return [r.date,(r.grossAtr-(r.direction?0.025:0))-(a.grossAtr-(a.direction?0.025:0))];}));
  const dates=grid.filter(d=>period==='all'||(d<=config.periods.developmentEnd?'development':d<=config.periods.validationEnd?'validation':'chronological-test')===period);
  result.push({period,eligible:full.length,changedSignals:full.filter(r=>r.direction!==ablated.get(r.date).direction).length,meanDeltaAtr:mean([...differences.values()]),interval:blockInterval(differences,dates,config.bootstrap),costScenarioAtr:0.025});
 }return result;
}
