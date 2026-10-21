// Archived decisions only. No reconstructed rankings or simulated risk clearance.
const H4=14400000,DAY=86400000,stamp=Date.parse;
const iso=t=>new Date(t).toISOString();
const micros=value=>BigInt(stamp(value))*1000n+BigInt(((value.match(/\.(\d+)/)?.[1]??'')+'000000').slice(3,6));
function nextWeekday(t){while([0,6].includes(new Date(t).getUTCDay()))t+=DAY;return t;}
export function nextEntry(at){let t=Math.floor(stamp(at)/H4)*H4+H4;while(new Date(t).getUTCDay()===6||new Date(t).getUTCDay()===0&&new Date(t).getUTCHours()<20)t+=H4;return iso(t);}
export function selectDecisions(contexts,supported){
 const result=[],seen=new Set();
 for(const c of [...contexts].sort((a,b)=>(micros(a.published_at)<micros(b.published_at)?-1:micros(a.published_at)>micros(b.published_at)?1:a.id.localeCompare(b.id)))){
  const at=micros(c.as_of)>micros(c.published_at)?c.as_of:c.published_at,date=iso(stamp(at)).slice(0,10);
  for(const [pair,bias] of Object.entries(c.daily_bias??{})){
   if(!supported.includes(pair)||!['long','short'].includes(bias.direction))continue;
   const key=date+':'+pair;if(seen.has(key))continue;seen.add(key);
   const leg=c.structures?.[pair]?.legs?.[bias.direction];
   result.push({contextId:c.id,pair,at,date,direction:bias.direction,sign:bias.direction==='long'?1:-1,
    arms:{score:true,d1:bias.layers.technical==='aligned',d1h4:bias.layers.technical==='aligned'&&bias.layers.graphical==='aligned'&&leg?.trigger===true,full:bias.state==='ready'&&bias.grade==='A++'},state:bias.state,reason:bias.reason});
  }
 }return result;
}
export function evaluateDecision(decision,h4,d1,cutoff,horizon){
 const start=nextEntry(decision.at),entry=h4.find(b=>b.start===start&&stamp(b.end)<=stamp(cutoff)&&stamp(b.availableAt)<=stamp(cutoff));
 const base={...decision,horizon,entryAt:start,exitAt:null,status:'pending-entry',signedLogReturnPct:null,hit:null};
 if(!entry){if(stamp(start)+H4<=stamp(cutoff))base.status='missing-entry';return base;}
 const from=nextWeekday(Math.floor(stamp(start)/DAY)*DAY),days=[];
 for(let t=from;days.length<horizon;t=nextWeekday(t+DAY))days.push(iso(t));
 base.entry=entry.open;base.exitAt=iso(stamp(days.at(-1))+DAY);base.status='pending-outcome';
 if(stamp(base.exitAt)>stamp(cutoff))return base;
 const rows=days.map(date=>d1.find(b=>b.start===date&&stamp(b.end)===stamp(date)+DAY&&stamp(b.availableAt)<=stamp(cutoff)));
 if(rows.some(b=>!b)){base.status='missing-outcome';return base;}
 const exit=rows.at(-1).close;
 if(!(entry.open>0&&exit>0)){base.status='invalid-price';return base;}
 base.status='matured';base.exit=exit;base.signedLogReturnPct=decision.sign*100*Math.log(exit/entry.open);base.hit=base.signedLogReturnPct>0;return base;
}
export function summarize(rows){
 const result=[];
 for(const horizon of [1,5,20])for(const arm of ['score','d1','d1h4','full']){
  const selected=rows.filter(r=>r.horizon===horizon&&r.arms[arm]),matured=selected.filter(r=>r.status==='matured');
  result.push({horizon,arm,signals:selected.length,decisionDates:new Set(selected.map(r=>r.date)).size,matured:matured.length,maturedDates:new Set(matured.map(r=>r.date)).size,
   hitRate:matured.length?matured.filter(r=>r.hit).length/matured.length:null,meanSignedLogReturnPct:matured.length?matured.reduce((s,r)=>s+r.signedLogReturnPct,0)/matured.length:null,
   pending:selected.filter(r=>r.status.startsWith('pending')).length,missing:selected.filter(r=>['missing-entry','missing-outcome','invalid-price'].includes(r.status)).length});
 }return result;
}
