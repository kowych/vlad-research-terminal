// One causal structural engine for the live watch and offline opportunity study.
export const H1_RULES='h1-block-watch-v1';
export const H1_SCOPE={'xau-usd':{pair:'XAU/USD',spread:.35},'eur-usd':{pair:'EUR/USD',spread:.00009}};
const hour=3600000;
const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const localCache=new Map();
export function localParts(t){const key=Math.floor(t/60000);if(localCache.has(key))return localCache.get(key);const p=Object.fromEntries(formatter.formatToParts(new Date(t)).map(p=>[p.type,p.value]));const value={day:`${p.year}-${p.month}-${p.day}`,hour:Number(p.hour),minute:Number(p.minute)};localCache.set(key,value);return value;}
export function validBar(b){return Number.isFinite(b.t)&&[b.o,b.h,b.l,b.c].every(v=>Number.isFinite(v)&&v>0)&&b.h>=Math.max(b.o,b.c,b.l)&&b.l<=Math.min(b.o,b.c,b.h);}
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
export function atr(bars,n=14){if(bars.length<n+1)return null;return mean(bars.slice(-n).map((b,i)=>{const pc=bars[bars.length-n+i-1].c;return Math.max(b.h-b.l,Math.abs(b.h-pc),Math.abs(b.l-pc));}));}
export function qualityBars(bars){
 const out=[];let blockedUntil=-Infinity,gapUntil=-1;
 for(let i=0;i<bars.length;i++){
  const b=bars[i],ranges=bars.slice(Math.max(0,i-48),i).filter(validBar).map(r=>r.h-r.l).sort((a,b)=>a-b),median=ranges[Math.floor(ranges.length/2)];
  const prev=bars[i-1],gap=prev&&b.t-prev.t>3*hour;
  const p=prev&&localParts(prev.t),cur=localParts(b.t),weekendGap=gap&&new Date(p.day+'T12:00Z').getUTCDay()===5&&new Date(cur.day+'T12:00Z').getUTCDay()===1;
  const reason=!validBar(b)?'invalid-ohlc':i&&b.t<=prev.t?'duplicate-or-unordered-time':ranges.length===48&&median>0&&b.h-b.l>25*median?'range-outlier':gap&&!weekendGap?'weekday-gap':null;
  if(reason==='weekday-gap')gapUntil=i+60;else if(reason)blockedUntil=b.t+35*86400000;
  out.push({...b,qualityIssue:reason,quarantined:b.t<=blockedUntil||i<=gapUntil});
 }return out;
}
export function dailyFromH1(bars,asOf){
 const today=localParts(asOf).day,groups=new Map();
 for(const b of bars){const d=localParts(b.t).day;if(d>=today||b.t+hour>asOf)continue;if(!groups.has(d))groups.set(d,[]);groups.get(d).push(b);}
 const result=[];for(const [day,rows] of groups){if(rows.length<20||rows.some(b=>b.quarantined)||new Set(rows.map(b=>localParts(b.t).hour)).size!==rows.length)continue;result.push({day,t:rows[0].t,o:rows[0].o,h:Math.max(...rows.map(b=>b.h)),l:Math.min(...rows.map(b=>b.l)),c:rows.at(-1).c});}
 return result;
}
// Closed-H1 auction state; same thresholds/priority as the existing auction engine.
export function auctionState(h1,d1){
 if(h1.length<60||d1.length<15)return null;
 const bars=h1.slice(-60),cl=bars.map(b=>b.c),a=atr(d1),ah=atr(h1);if(!a||!ah)return null;
 const low=Math.min(...bars.map(b=>b.l)),high=Math.max(...bars.map(b=>b.h)),step=(high-low)/40;if(!step)return null;
 const bins=Array(40).fill(0);for(const b of bars){const i0=Math.max(0,Math.min(39,Math.floor((b.l-low)/step))),i1=Math.max(0,Math.min(39,Math.floor((b.h-low)/step)));for(let i=i0;i<=i1;i++)bins[i]+=1/(i1-i0+1);}
 const pocIndex=bins.indexOf(Math.max(...bins));let lo=pocIndex,hi=pocIndex,acc=bins[pocIndex];while(acc<42&&(lo>0||hi<39)){if((hi<39?bins[hi+1]:-1)>=(lo>0?bins[lo-1]:-1))acc+=bins[++hi];else acc+=bins[--lo];}
 const poc=low+step*(pocIndex+.5),val=low+step*lo,vah=low+step*(hi+1);
 const erOf=c=>{const path=c.slice(1).reduce((s,x,i)=>s+Math.abs(x-c[i]),0);return path?Math.abs(c.at(-1)-c[0])/path:0;};
 const er=erOf(cl.slice(-48)),erPrev=erOf(cl.slice(0,-12).slice(-48));
 const inside=cl.filter(c=>c>=val&&c<=vah).length/60,rot=cl.slice(1).filter((c,i)=>(c-poc)*(cl[i]-poc)<0).length,balance=inside>=.68&&rot>=7;
 const up=cl.at(-1)>poc,acceptedUp=cl.slice(-3).filter(c=>c>vah).length,acceptedDown=cl.slice(-3).filter(c=>c<val).length;
 const bodyFirst=mean(bars.slice(-6,-3).map(b=>Math.abs(b.c-b.o))),bodyLast=mean(bars.slice(-3).map(b=>Math.abs(b.c-b.o)));
 let cum=0;const cvd=bars.map(b=>(cum+=(b.h-b.l?(b.c-b.o)/(b.h-b.l):0)));const before=bars.slice(-24,-12),after=bars.slice(-12),ca=cvd.slice(-24,-12),cb=cvd.slice(-12);
 const bear=Math.max(...after.map(b=>b.h))>Math.max(...before.map(b=>b.h))&&Math.max(...cb)<Math.max(...ca),bull=Math.min(...after.map(b=>b.l))<Math.min(...before.map(b=>b.l))&&Math.min(...cb)>Math.min(...ca);
 const fading=(bodyFirst>0&&bodyLast/bodyFirst<.6)||(bear&&up)||(bull&&!up);
 const state=balance&&(acceptedUp>=2||acceptedDown>=2)?'BREAKOUT':erPrev>=.18&&fading&&er<.35?'EXHAUSTION':er>=.35?'TREND':balance&&(vah-val)/a<=.55?'COIL':balance?'ROTATION':'NOEDGE';
 return {state,direction:state==='BREAKOUT'?(acceptedUp>=2?1:-1):state==='TREND'?(cl.at(-1)>cl.at(-48)?1:-1):null,poc,val,vah,er};
}
export function setupFeatures(setup,bars,d1){
 const day=localParts(setup.decisionAt).day,today=bars.filter(b=>localParts(b.t).day===day),hi=Math.max(...today.map(b=>b.h)),lo=Math.min(...today.map(b=>b.l));
 const ma=mean(d1.slice(-20).map(b=>b.c)),last=d1.at(-1),prev=d1.at(-2);
 const fraction=hi>lo?(setup.dir===1?(setup.entry-lo)/(hi-lo):(hi-setup.entry)/(hi-lo)):null;
 const au=auctionState(bars,d1),d1Ready=d1.length>=20;
 return {sweep:setup.sweepBeforeBlock,riskSpreads:Math.abs(setup.entry-setup.stop)/setup.spread,maAligned:d1Ready&&setup.dir*(bars.at(-1).c-ma)>0,fraction,auction:au,auctionAligned:!!au&&(!['TREND','BREAKOUT'].includes(au.state)||au.direction===setup.dir),historyReady:d1Ready&&bars.length>=600,
 twoCandle:last&&prev?(last.c>Math.max(prev.o,prev.c)?1:last.c<Math.min(prev.o,prev.c)?-1:0):0};
}
export function technicalPass(f){return !!(f.historyReady&&f.sweep&&f.riskSpreads>=10&&f.maAligned&&f.fraction!==null&&f.fraction<=2/3&&f.auction&&['TREND','BREAKOUT'].includes(f.auction.state)&&f.auctionAligned);}
export function generateSetups(bars,spread){
 const setups=[],highs=[],lows=[],sweepsLow=[],sweepsHigh=[],used=new Set();
 for(let k=4;k<bars.length;k++){
  const c=k-2,b=bars[k],fr=bars[c];if([-2,-1,1,2].every(d=>fr.h>bars[c+d].h))highs.push({i:c,p:fr.h});if([-2,-1,1,2].every(d=>fr.l<bars[c+d].l))lows.push({i:c,p:fr.l});
  if(lows.length&&k-lows.at(-1).i<=48&&b.l<lows.at(-1).p)sweepsLow.push(k);if(highs.length&&k-highs.at(-1).i<=48&&b.h>highs.at(-1).p)sweepsHigh.push(k);
  const a=atr(bars.slice(Math.max(0,k-14),k+1));if(!a||b.quarantined)continue;
  for(const dir of [1,-1]){
   const frs=dir===1?highs:lows,f=frs.at(-1);if(!f||k-f.i>48||!(dir===1?b.c>f.p&&bars[k-1].c<=f.p:b.c<f.p&&bars[k-1].c>=f.p))continue;
   let j=k-1;while(j>=Math.max(1,k-10)&&!(dir===1?bars[j].c<bars[j].o:bars[j].c>bars[j].o))j--;if(j<Math.max(1,k-10))continue;
   const block=bars[j],entry=dir===1?block.h:block.l,height=block.h-block.l,id=block.t+':'+dir;if(height<=0||dir*(b.c-entry)<a||used.has(id))continue;
   const departure=bars.findIndex((r,i)=>i>j&&i<=k&&dir*(r.c-entry)>0);
   // Repeated/consumed zones cannot become fresh again at a later BOS.
   const touchedBefore=departure>=0&&bars.slice(departure+1,k+1).some(r=>dir===1?r.l<=entry:r.h>=entry);
   used.add(id);if(touchedBefore)continue;
   const sweep=(dir===1?sweepsLow:sweepsHigh).findLast(s=>s<j&&j-s<=24);
   const stop=dir===1?block.l-.1*height:block.h+.1*height,target=dir===1?Math.max(...bars.slice(j,k+1).map(r=>r.h)):Math.min(...bars.slice(j,k+1).map(r=>r.l));
   if(dir*(target-entry)<=spread)continue;
   const confirmedAt=b.t+hour,decisionAt=confirmedAt+120000;
   setups.push({id,dir,blockAt:block.t,sweepAt:sweep===undefined?null:bars[sweep].t,sweepBeforeBlock:sweep!==undefined,confirmedAt,decisionAt,expiresAt:decisionAt+48*hour,entry,stop,target,spread,barIndex:k});break;
  }
 }return setups;
}
export function planStatus(setup,bars,asOf){
 if(asOf>=setup.expiresAt)return 'expired';
 for(const b of bars){if(b.t<setup.confirmedAt||b.t>asOf)continue;
  if((setup.dir===1?b.l<=setup.entry:b.h>=setup.entry))return 'touched';
  if((setup.dir===1?b.h>=setup.target:b.l<=setup.target))return 'target-first';
 }return 'pending';
}
export function scanH1(bars,spread,asOf){
 const closed=qualityBars(bars.filter(b=>b.t+hour+120000<=asOf)),all=bars.filter(b=>b.t<=asOf);
 if(closed.length<600||closed.at(-1)?.quarantined)return {rules:H1_RULES,state:'check-data',reason:'H1 history needs a check',plan:null,barEnd:closed.at(-1)?.t+hour||null};
 const expected=Math.floor((asOf-120000)/hour)*hour;if(closed.at(-1).t+hour<expected)return {rules:H1_RULES,state:'check-data',reason:'H1 bar is missing',plan:null,barEnd:closed.at(-1).t+hour};
 const setups=generateSetups(closed,spread).filter(s=>s.decisionAt<=asOf&&s.expiresAt>asOf).reverse();
 let reason='No fresh H1 zone';
 for(const s of setups){const status=planStatus(s,all,asOf);if(status!=='pending')continue;
  const d1=dailyFromH1(closed,s.decisionAt),f=setupFeatures(s,closed.filter(b=>b.t+hour<=s.decisionAt),d1);
  if(!f.historyReady){reason='H1 history needs a check';continue;}if(!f.sweep){reason='No sweep before block';continue;}if(f.riskSpreads<10){reason='Stop below 10 model spreads';continue;}if(!f.maAligned){reason='Against D1 MA20';continue;}if(f.fraction===null||f.fraction>2/3){reason='Entry in worst third';continue;}if(!f.auction||!['TREND','BREAKOUT'].includes(f.auction.state)){reason='Auction needs a new setup';continue;}if(['TREND','BREAKOUT'].includes(f.auction.state)&&f.auction.direction!==s.dir){reason='Against auction direction';continue;}
  return {rules:H1_RULES,state:'watch',reason:'First retest pending',barEnd:closed.at(-1).t+hour,plan:{...s,features:f}};
 }
 return {rules:H1_RULES,state:'wait',reason,barEnd:closed.at(-1).t+hour,plan:null};
}
