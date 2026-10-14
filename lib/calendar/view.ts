export const CALENDAR_ZONE = "Europe/Warsaw";
export const COUNTRY_CURRENCY: Record<string,string> = {US:'USD',GB:'GBP',JP:'JPY',CH:'CHF',CA:'CAD',AU:'AUD',NZ:'NZD',CN:'CNY',FR:'EUR',DE:'EUR',IT:'EUR',ES:'EUR',EU:'EUR'};
export function localDay(value: string | Date) {
 const parts = new Intl.DateTimeFormat('en-GB',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
 const part=(type:string)=>parts.find(p=>p.type===type)!.value;
 return `${part('year')}-${part('month')}-${part('day')}`;
}
const shift=(day:string,n:number)=>new Date(Date.parse(`${day}T00:00:00Z`)+n*86400000).toISOString().slice(0,10);
function midnight(day:string) {
 const target=Date.parse(`${day}T00:00:00Z`); let result=target;
 for(let i=0;i<3;i++){
  const p=new Intl.DateTimeFormat('en-GB',{timeZone:CALENDAR_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(result));
  const v=(type:string)=>Number(p.find(x=>x.type===type)!.value);
  result+=target-Date.UTC(v('year'),v('month')-1,v('day'),v('hour'),v('minute'),v('second'));
 }
 return new Date(result).toISOString();
}
export function calendarRange(now:Date,period:'day'|'week'|'month') {
 let start=localDay(now),end=shift(start,1);
 if(period==='week'){const weekday=new Date(`${start}T00:00:00Z`).getUTCDay();start=shift(start,-((weekday+6)%7));end=shift(start,7);}
 if(period==='month'){start=start.slice(0,7)+'-01'; const d=new Date(`${start}T00:00:00Z`);d.setUTCMonth(d.getUTCMonth()+1);end=d.toISOString().slice(0,10);}
 return {from:midnight(start),to:midnight(end)};
}
export const impactLevel=(impact:string)=>({High:3,Medium:2,Low:1,Holiday:0}[impact]??0);

// Only today starts open; an explicit choice wins.
export function calendarDayClosed(day:string,now:string|Date,override?:boolean){
 return override??(day!==localDay(now));
}
