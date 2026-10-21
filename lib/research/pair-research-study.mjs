import {FX_DAILY_SESSION,fxSessionLabel,fxSessionWindow,sessionWeekday,nextFxSessionLabel,nextFxH4Boundary} from '../market/fx-session-clock.mjs';
// Frozen live model outputs only. No reconstructed forecasts, execution signals or fitted thresholds.
import {createHash} from 'node:crypto';
const H4=14400000,DAY=86400000,stamp=Date.parse,iso=t=>new Date(t).toISOString();
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const direction=x=>['long','short'].includes(x)?x:null;
const micros=t=>BigInt(stamp(t))*1000n+BigInt(((t.match(/\.(\d+)/)?.[1]??'')+'000000').slice(3,6));
function entryClock(price,published){
 const start=stamp(price?.nativeH4BarStart),end=stamp(price?.nativeH4BarEnd);
 if(!Number.isFinite(start)||end-start!==H4||start>stamp(published))return null;
 if(price.dailySession===FX_DAILY_SESSION){const t=nextFxH4Boundary(stamp(published));return t===null?null:iso(t);}
 let t=end;while(t<=stamp(published))t+=H4;
 while(new Date(t).getUTCDay()===6||new Date(t).getUTCDay()===0&&new Date(t).getUTCHours()<20)t+=H4;
 return iso(t);
}
export function selectPairDecisions(runs,withdrawals,cutoff){
 const out=[],seen=new Set(),at=stamp(cutoff);
 for(const r of [...runs].sort((a,b)=>micros(a.publishedAt)<micros(b.publishedAt)?-1:micros(a.publishedAt)>micros(b.publishedAt)?1:a.id.localeCompare(b.id))){
  if(!['reviewed','partial'].includes(r.status)||stamp(r.publishedAt)>at||stamp(r.packet.cutoff)>at)continue;
  const published=stamp(r.publishedAt)>stamp(r.packet.cutoff)?r.publishedAt:r.packet.cutoff;
  const cohort=hash({model:r.model,prompts:r.prompts,methodologyHash:r.packet.methodologyHash??'legacy-unversioned'}),date=iso(stamp(published)).slice(0,10);
  for(const p of r.packet.pairs){
   const key=cohort+':'+date+':'+p.id;if(seen.has(key))continue;seen.add(key);
   const a=r.accepted.find(a=>a.id===p.id),structure=r.packet.facts.find(f=>f.id==='structure:'+p.id)?.data,price=r.packet.facts.find(f=>f.id==='price:'+p.id)?.data;
   const w=withdrawals.find(w=>w.runId===r.id&&w.pairId===p.id&&stamp(w.knownAt)<=at);
   out.push({runId:r.id,pair:p.id,cohort,versioned:!!r.packet.methodologyHash,date,publishedAt:published,entryAt:entryClock(price,published),dailySession:price?.dailySession??'legacy-provider-label',directions:{model:direction(a?.priceBias),monetary:direction(p.monetary), 'd1-ma20':direction(structure?.priceSide)},modelState:a?.priceBias??'withheld',withdrawnAt:w?.knownAt??null});
  }
 }
 return out;
}
function nextWeekday(t){while([0,6].includes(new Date(t).getUTCDay()))t+=DAY;return t;}
export function evaluatePairDecision(d,h4,d1,cutoff,horizon=20){
 const out={...d,horizon,status:'unverified-entry-clock',entry:null,exit:null,exitAt:null,rawLogReturnPct:null,returns:{model:null,monetary:null,'d1-ma20':null}},at=stamp(cutoff);
 if(!d.entryAt)return out;
 const start=stamp(d.entryAt);out.status=start+H4>at?'pending-entry':'missing-entry';
 const entry=h4.find(b=>stamp(b.start)===start&&stamp(b.end)===start+H4&&stamp(b.availableAt)<=at&&stamp(b.end)<=at);
 if(!entry)return out;
 let dates;
 if(d.dailySession===FX_DAILY_SESSION){let label=fxSessionLabel(start);if([0,6].includes(sessionWeekday(label)))label=nextFxSessionLabel(label);dates=[];for(let n=0;n<horizon;n++,label=nextFxSessionLabel(label))dates.push(fxSessionWindow(label));}
 else{let day=nextWeekday(Math.floor(start/DAY)*DAY);dates=[];for(let n=0;n<horizon;n++,day=nextWeekday(day+DAY))dates.push({start:day,end:day+DAY});}
 out.entry=entry.open;out.exitAt=iso(dates.at(-1).end);out.status='pending-outcome';if(stamp(out.exitAt)>at)return out;
 const rows=dates.map(w=>d1.find(b=>stamp(b.start)===w.start&&stamp(b.end)===w.end&&stamp(b.availableAt)<=at));
 if(rows.some(b=>!b)){out.status='missing-outcome';return out;}
 const exit=rows.at(-1).close;if(!Number.isFinite(entry.open)||!Number.isFinite(exit)||entry.open<=0||exit<=0){out.status='invalid-price';return out;}
 out.exit=exit;out.status='matured';out.rawLogReturnPct=100*Math.log(exit/entry.open);
 for(const arm of Object.keys(out.returns))out.returns[arm]=d.directions[arm]?(d.directions[arm]==='long'?1:-1)*out.rawLogReturnPct:null;
 return out;
}
export function summarizePairStudy(rows){
 const result=[];
 for(const cohort of [...new Set(rows.map(r=>r.cohort))])for(const arm of ['model','monetary','d1-ma20']){
  const all=rows.filter(r=>r.cohort===cohort),signals=all.filter(r=>r.directions[arm]),matured=signals.filter(r=>r.status==='matured'),paired=matured.filter(r=>r.directions.model);
  const avg=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
  result.push({cohort,arm,decisions:all.length,decisionDates:new Set(all.map(r=>r.date)).size,signals:signals.length,abstentions:all.length-signals.length,withdrawn:all.filter(r=>r.withdrawnAt).length,matured:matured.length,pending:signals.filter(r=>r.status.startsWith('pending')).length,unverifiedClock:signals.filter(r=>r.status==='unverified-entry-clock').length,missing:signals.filter(r=>r.status.startsWith('missing')||r.status==='invalid-price').length,hitRate:matured.length?matured.filter(r=>r.returns[arm]>0).length/matured.length:null,meanSignedLogReturnPct:avg(matured.map(r=>r.returns[arm])),pairedWithModel:paired.length,meanModelMinusControlPct:arm==='model'?null:avg(paired.map(r=>r.returns.model-r.returns[arm]))});
 }
 return result;
}
