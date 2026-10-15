import type {CacheRecord} from '../fx-tracker/types';
import type {DailyRisk} from './daily-risk';
import {H1_SCOPE,H1_RULES,scanH1,validBar,type H1Bar,type H1Scan} from './h1-setups.mjs';
export type H1Watch=H1Scan&{instrumentId:string;acquiredAt:string|null;availableAt:string|null;assessedAt:string;modelSpread:number;newsState:string;manualChecks:string[]};
export function assessH1Records(records:CacheRecord[],asOf:string,risk:Record<string,DailyRisk>):Record<string,H1Watch>{
 return Object.fromEntries(Object.entries(H1_SCOPE).map(([id,definition])=>{
  const record=records.find(r=>r.key===`h1:${id}`),p=record?.payload;
  const stamp=record?.generatedAt??null,available=record?.importedAt??null;
  let scan:H1Scan={rules:H1_RULES,state:'check-data',reason:'Refresh H1',plan:null,barEnd:null};
  const age=stamp?Date.parse(asOf)-Date.parse(stamp):Infinity;
  if(record&&p?.instrumentId===id&&p?.interval==='1h'&&p?.timezone==='Europe/Warsaw'&&Array.isArray(p?.bars)&&age>=0&&age<=75*60000&&(!available||Date.parse(available)<=Date.parse(asOf))){
   const bars=p.bars as H1Bar[];
   if(bars.length<=5000&&bars.every((b,i)=>typeof b==='object'&&b!==null&&validBar(b)&&b.t%3600000===0&&(!i||b.t>bars[i-1].t)))scan=scanH1(bars,definition.spread,Date.parse(record.generatedAt));
   if(scan.state==='watch'&&age>90000)scan={...scan,state:'check-data',reason:'Recheck first retest'};
  }
  if(risk[id]?.state==='skip')scan={...scan,state:'skip',reason:'Scheduled news veto'};
  else if(risk[id]?.state!=='review'&&scan.state==='watch')scan={...scan,state:'check-data',reason:'Check news and data'};
  return [id,{...scan,instrumentId:id,acquiredAt:stamp,availableAt:available,assessedAt:asOf,modelSpread:definition.spread,newsState:risk[id]?.state??'check-data',manualChecks:id==='eur-usd'?['A++ required','M15 confirmation','Live spread and open exposure']:['Grade must exceed B+','M15 confirmation','Live spread and open exposure']}];
 }));
}
export function visibleH1Watch(watch:H1Watch|undefined,now:string):H1Watch|undefined{
 if(!watch)return undefined;
 if(watch.state==='watch'&&(!watch.acquiredAt||Date.parse(now)-Date.parse(watch.acquiredAt)>90000||Date.parse(now)-Date.parse(watch.assessedAt)>90000))return {...watch,state:'check-data',reason:'Recheck first retest'};
 return watch;
}
