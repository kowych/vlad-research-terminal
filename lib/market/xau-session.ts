// Versioned provider calendar D1, not the independent Sydney07 H4 research grid.
// TD /time_series documents local opening time; Commodity reference is Sydney24/7.
// Acquisition requires explicit Sydney metadata; legacy UTC bars are never relabelled.
export const XAU_D1_SESSION='td-xau-sydney-day-v1';
const DAY=86400000,format=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export function xauDay(at:number){const p=Object.fromEntries(format.formatToParts(new Date(at)).map(p=>[p.type,p.value]));return p.year+'-'+p.month+'-'+p.day;}
export function xauDayWindow(label:string){
 const target=Date.parse(label+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(label)||!Number.isFinite(target)||new Date(target).toISOString().slice(0,10)!==label)throw Error('Invalid XAU source date');
 function midnight(day:number){let guess=day;for(let i=0;i<4;i++){const p=Object.fromEntries(format.formatToParts(new Date(guess)).map(p=>[p.type,Number(p.value)]));guess+=day-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);}return guess;}
 return {start:midnight(target),end:midnight(target+DAY)};
}
