import {localParts,validBar} from '../market/h1-setups.mjs';
export function lowerBound(rows,t){let a=0,b=rows.length;while(a<b){const m=(a+b)>>1;if(rows[m].t<t)a=m+1;else b=m;}return a;}
export function entryWindow(t){const p=localParts(t),wd=new Date(p.day+'T12:00Z').getUTCDay(),m=p.hour*60+p.minute;return wd>0&&wd<6&&m<1260&&(m>=1020||(![1,3].includes(wd)&&m>=840&&m<955));}
export function fridayFlat(t){let f=t;for(let i=0;i<8*24*12;i++,f+=300000){const p=localParts(f);if(new Date(p.day+'T12:00Z').getUTCDay()===5&&p.hour===21&&p.minute===0)return f;}return null;}
export function executeH1Plan(s,rows,{slippage=0,checkHour=()=>true}={}){
 const risk=Math.abs(s.entry-s.stop),first=Math.ceil(s.decisionAt/300000)*300000;
 const touched=b=>s.dir===1?b.l<=s.entry:b.h>=s.entry,reached=b=>s.dir===1?b.h>=s.target:b.l<=s.target;
 const result=(outcome,extra={})=>({outcome,fillAt:null,exitAt:null,grossR:null,netR:null,leadMinutes:null,...extra});
 // The first M5 bar overlaps assumed arrival. A first touch there is unavailable.
 let i=lowerBound(rows,s.confirmedAt),expected=s.confirmedAt,fill=null,deadline=null;
 for(;i<rows.length;i++){
  const b=rows[i];if(b.t>=s.expiresAt&&!fill)return result('expired');
  if(fill&&b.t>=deadline){if(b.t!==deadline)return result('withheld-exit-gap');return result('time-flat',{fillAt:fill.t,exitAt:b.t,grossR:s.dir*(b.o-s.entry)/risk,netR:(s.dir*(b.o-s.entry)-s.spread*(1+slippage))/risk,leadMinutes:(fill.t-s.decisionAt)/60000});}
  if(b.t!==expected||!validBar(b)||!checkHour(b))return result('withheld-data-gap-or-mismatch');expected=b.t+300000;
  if(!fill){
   if(b.t<first){if(touched(b))return result('missed-before-available');if(reached(b))return result('target-first');continue;}
   if(reached(b)&&!touched(b))return result('target-first');
   if(!touched(b))continue;
   if(!entryWindow(b.t))return result('first-touch-outside-window');
   if(s.dir*(b.o-s.stop)<=0)return result('gap-through-stop');
   if(reached(b))return result('withheld-fill-target-order');
   fill=b;deadline=Math.min(fill.t+72*3600000,fridayFlat(fill.t));
  }
  const stopHit=s.dir===1?b.l<=s.stop:b.h>=s.stop,targetHit=reached(b);
  if(stopHit||targetHit){const exit=stopHit?(s.dir*(b.o-s.stop)<0?b.o:s.stop):s.target;return result(stopHit?'stop':'target',{fillAt:fill.t,exitAt:b.t+300000,grossR:s.dir*(exit-s.entry)/risk,netR:(s.dir*(exit-s.entry)-s.spread*(1+slippage))/risk,leadMinutes:(fill.t-s.decisionAt)/60000,ambiguousStopTarget:stopHit&&targetHit});}
 }
 return result('withheld-end-of-history');
}
