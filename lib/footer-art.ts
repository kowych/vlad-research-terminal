// Footer engraving "Confluence": scattered observations start as noisy currents; some are rejected (×), the rest settle
// into lanes, braid into one line, become a decision and run on along a time scale to a review mark.
// Deterministic: the same picture on every render, server or client.
export const ART={width:1600,height:600,decision:[1100,330] as const,review:[1300,330] as const,mergeX:1045};

export type FooterFlow={d:string;width:number;opacity:number;rejected:boolean};
export type FooterLabel={text:string;x:number;y:number;kind:'source'|'decision'|'review'};
export type FooterArt={flows:FooterFlow[];starts:string;crosses:string;specks:string;merge:string;axis:string;major:string;minor:string;labels:FooterLabel[]};

const SOURCES:[string,number,number][]=[['PRICES',150,150],['CALENDAR',440,120],['RATES',120,420],['NEWS',350,500],['FLOWS',650,230],['MACRO',610,460],['',330,310]];
const r1=(v:number)=>Math.round(v*10)/10;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const ss=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function prng(seed:number){let s=seed>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function noise(seed:number){const r=prng(seed),g=Array.from({length:1024},r),h=(i:number,j:number)=>g[(((i*73856093)^(j*19349663))>>>0)&1023];
 return(x:number,y:number)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(h(i,j),h(i+1,j),a),lerp(h(i,j+1),h(i+1,j+1),a),b);};}
// Quadratic smoothing through midpoints: fewer points, no corners.
function smooth(p:[number,number][]){let d=`M${r1(p[0][0])} ${r1(p[0][1])}`;for(let i=1;i<p.length-1;i++)d+=`Q${r1(p[i][0])} ${r1(p[i][1])} ${r1((p[i][0]+p[i+1][0])/2)} ${r1((p[i][1]+p[i+1][1])/2)}`;const l=p[p.length-1];return d+`L${r1(l[0])} ${r1(l[1])}`;}
const dot=(x:number,y:number,r:number)=>`M${r1(x-r)} ${r1(y)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;

export function footerArt():FooterArt{
 const r=prng(7),n=noise(3),[DX,DY]=ART.decision,X1=ART.mergeX;
 // Observations arrive in clusters, one per source.
 const seeds=Array.from({length:160},(_,i)=>{const [,cx,cy]=SOURCES[i%SOURCES.length];
  return {i,x:clamp(cx+(r()+r()+r()-1.5)*110,24,760),y:clamp(cy+(r()+r()+r()-1.5)*110,36,568),lane:0,rejected:false,stop:0,away:0};});
 // Lanes keep vertical order so the bundle stays laminar; about one in six currents is rejected on the way.
 seeds.sort((a,b)=>a.y-b.y).forEach((s,k,all)=>{s.lane=k/(all.length-1)*2-1;s.rejected=r()<.17&&s.x<640;s.stop=s.x+70+r()*230;s.away=s.lane<0?-1:1;});
 const half=(x:number)=>lerp(230,0,Math.pow(ss(560,X1,x),.85));
 const flows:FooterFlow[]=[];let starts='',crosses='';
 for(const s of seeds){const pts:[number,number][]=[];let x=s.x,y=s.y,vy=0,last=-99;const wob=lerp(38,70,r()),ph=r()*9;
  for(;;){const calm=clamp(ss(s.x,s.x+420,x)*ss(380,X1,x)+ss(820,X1,x)*.6,0,1);
   const target=s.rejected?s.y+s.away*(x-s.x)*.35:DY+s.lane*half(x)*(.82+.18*n(x*.004,s.i));
   const turb=(n(x*.012+ph,s.i*.37)-.5)*wob*(1-calm);
   // Soft margins: currents bend away from the frame instead of sliding along it.
   vy=lerp(vy,(target-y)*lerp(.004,.09,calm)+turb*.06+Math.max(0,52-y)*.05-Math.max(0,y-548)*.05,.25);y+=vy;
   // Integrate finely (the motion depends on the step), keep a point every ~9px early and ~5px near the merge.
   const end=s.rejected?x>=s.stop:x>=X1;if(end||x-last>=(x<X1-160?9:5)){pts.push([x,clamp(y+turb*.35,20,584)]);last=x;}
   if(end)break;x=Math.min(x+(x<X1-160?2.2:1.4),s.rejected?Infinity:X1);}
  if(!s.rejected)pts.push([X1+18,DY]);
  flows.push({d:smooth(pts),width:s.rejected?.6:r1(lerp(.55,.85,r())),opacity:s.rejected?.55:r1(lerp(.55,.9,r())),rejected:s.rejected});
  starts+=dot(s.x,s.y,s.rejected?1.3:1.7);
  if(s.rejected){const [cx,cy]=pts[pts.length-1];crosses+=`M${r1(cx-3)} ${r1(cy-3)}l6 6M${r1(cx-3)} ${r1(cy+3)}l6 -6`;}}
 // Unused observations: a faint stipple thinning to the right.
 let specks='';for(let i=0;i<380;i++){const x=20+r()*780,y=24+r()*552;if(r()<x/900)specks+=`M${r1(x)} ${r1(y)}h0`;}
 let major='',minor='';for(let x=DX+40,k=0;x<ART.width-30;x+=16,k++)if(k%5===0)major+=`M${x} ${DY-9}v18`;else minor+=`M${x} ${DY-4.5}v9`;
 return {flows,starts,crosses,specks,merge:`M${X1} ${DY}H${DX-8}`,axis:`M${DX+19} ${DY}H${ART.width-24}M${ART.width-31} ${DY-4.5}l7 4.5l-7 4.5`,major,minor,
  labels:[...SOURCES.filter(([text])=>text).map(([text,x,y])=>({text,x,y:y-4,kind:'source' as const})),{text:'DECISION',x:DX,y:DY-34,kind:'decision' as const},{text:'REVIEWED',x:ART.review[0],y:DY-24,kind:'review' as const}]};
}
