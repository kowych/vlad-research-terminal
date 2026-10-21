// Research annotations verify only lag-sensitive transitions; no operational source rewrite.
import {pairsOf} from './fundamental-pair-study.mjs';
export function timingCases(input,main,sensitivity){
 const key=r=>[r.entry,r.scope,r.unit,r.rule,r.horizon].join('|');
 const other=new Map(sensitivity.rows.map(r=>[key(r),r]));
 if(main.rows.length!==sensitivity.rows.length)throw Error('Unmatched lag samples');
 const changes=main.rows.flatMap(r=>{const b=other.get(key(r));if(!b)throw Error('Unmatched row');return r.direction===b.direction?[]:[{...r,alternativeDirection:b.direction,alternativeSignedLogReturnPct:b.signedLogReturnPct}];});
 const entries=[...new Set(changes.map(r=>r.entry))].sort(),events=new Map(),effects=[];
 for(const entry of entries){
  const a=main.decisions[entry+':lag14'],b=sensitivity.decisions[entry+':lag1'];
  if(!a||!b)throw Error('Missing decision packet');
  for(const stage of ['now','prior'])for(const [field,ref] of [['now','cutoff'],['before','past']]){
   const low=a[stage][ref],high=b[stage][ref];
   for(const currency of Object.keys(input.rates)){
    if(a[stage].facts[currency][field].value===b[stage].facts[currency][field].value)continue;
    const points=input.rates[currency];
    for(let i=1;i<points.length;i++)if(points[i].date>low&&points[i].date<=high&&points[i].value!==points[i-1].value){
     const event={currency,effectiveReferenceDate:points[i].date,oldRate:points[i-1].value,newRate:points[i].value,pointId:points[i].id,previousPointId:points[i-1].id};
     events.set(currency+':'+points[i].date,event);effects.push({entry,stage,field,low,high,currency,eventDate:points[i].date});
    }
   }
  }
  if(!effects.some(e=>e.entry===entry))throw Error('Changed signal without an attributed policy transition');
 }
 return {changes,entries,events:[...events.values()],effects};
}
export function verifyTimingReview(cases,review){
 const hosts=new Set(['www.rba.gov.au','www.bankofcanada.ca','www.ecb.europa.eu','www.bankofengland.co.uk','www.boj.or.jp','www.rbnz.govt.nz','www.federalreserve.gov']);
 const annotations=new Map(review.events.map(e=>[e.currency+':'+e.effectiveReferenceDate,e]));
 if(annotations.size!==review.events.length||annotations.size!==cases.events.length)throw Error('Timing review coverage mismatch');
 for(const event of cases.events){
  const r=annotations.get(event.currency+':'+event.effectiveReferenceDate);
  if(!r||['pointId','previousPointId','oldRate','newRate'].some(k=>r[k]!==event[k]))throw Error('Unbound event annotation');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.announcedDate)||r.announcedDate>event.effectiveReferenceDate)throw Error('Unverified future announcement');
  const url=new URL(r.announcementSource);if(url.protocol!=='https:'||!hosts.has(url.hostname))throw Error('Unofficial event evidence');
 }
 for(const effect of cases.effects){
  const r=annotations.get(effect.currency+':'+effect.eventDate);
  if(r.announcedDate>effect.high||r.effectiveReferenceDate>effect.high)throw Error('Selected rate was not available/effective by completed reference day');
 }
 return {verified:cases.events.length,checkedEffects:cases.effects.length,allAnnouncedByEffectiveDay:true,
  basis:'Dated official announcements for the 56 disputed transitions only. Original input ingestion/vintage timestamps are preserved. No complete historical source archive or intraday proof claimed.'};
}
export function timingImpact(main,sensitivity){
 const out=[];
 for(const horizon of [1,3,6]){
  const a=main.rows.filter(r=>r.period==='primary'&&r.scope==='pair'&&r.rule==='gap-change'&&r.horizon===horizon);
  const b=new Map(sensitivity.rows.filter(r=>r.period==='primary'&&r.scope==='pair'&&r.rule==='gap-change'&&r.horizon===horizon).map(r=>[r.entry+'|'+r.unit,r]));
  const changed=a.filter(r=>r.direction!==b.get(r.entry+'|'+r.unit).direction);
  out.push({horizon,changedPairDates:changed.length,affectedDecisionDates:[...new Set(changed.map(r=>r.entry))],
   signedReturnSumDifference:changed.reduce((sum,r)=>sum+r.signedLogReturnPct-b.get(r.entry+'|'+r.unit).signedLogReturnPct,0),
   allPairs:pairsOf(['USD','EUR','GBP','NZD','JPY','AUD','CAD']).length});
 }
 return out;
}
