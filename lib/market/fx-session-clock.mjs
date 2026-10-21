// Explicit research clock aligned with retained native H4. Not a broker/New York close.
export const FX_DAILY_SESSION='fx-h4-sydney07-v1';
const HOUR=3600000,DAY=86400000;
const format=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const parts=t=>Object.fromEntries(format.formatToParts(new Date(t)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
export function shiftSessionLabel(label,days){const t=Date.parse(label+'T00:00:00Z');return Number.isFinite(t)?new Date(t+days*DAY).toISOString().slice(0,10):null;}
export function sessionWeekday(label){return new Date(label+'T00:00:00Z').getUTCDay();}
export function fxSessionWindow(label){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(label)||new Date(label+'T00:00:00Z').toISOString().slice(0,10)!==label)throw Error('Invalid session date.');
 function atSeven(day){const target=Date.parse(day+'T07:00:00Z');let guess=target;for(let i=0;i<3;i++){const p=parts(guess),shown=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);guess+=target-shown;}return guess;}
 return {start:atSeven(label),end:atSeven(shiftSessionLabel(label,1))};
}
export function fxSessionLabel(at){const p=parts(at),label=[p.year,String(p.month).padStart(2,'0'),String(p.day).padStart(2,'0')].join('-');const value=p.hour<7?shiftSessionLabel(label,-1):label;if(!value)throw Error('Invalid session timestamp.');return value;}
export function nextFxSessionLabel(label,days=1){let next=shiftSessionLabel(label,days);while([0,6].includes(sessionWeekday(next)))next=shiftSessionLabel(next,1);return next;}
export function nextFxH4Boundary(at){
 for(let t=Math.floor(at/HOUR)*HOUR+HOUR;t<=at+4*DAY;t+=HOUR){const d=new Date(t),p=parts(t);if(p.hour%4===3&&d.getUTCDay()!==6&&(d.getUTCDay()!==0||d.getUTCHours()>=20))return t;}
 return null;
}
