export const HOUR=3600000,DAY=24*HOUR;
const iso=t=>new Date(t).toISOString(),shift=(d,n)=>iso(Date.parse(d)+n*DAY).slice(0,10);
export function localUtc(date,time,timeZone){const [h,m]=time.split(':').map(Number),target=Date.parse(date)+h*HOUR+m*60000;let guess=target;const fmt=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});for(let i=0;i<4;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(p=>[p.type,Number(p.value)]));guess+=target-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);}return iso(guess);}
export function sessionFixture(id='sp500',through='2026-11-30'){
 const us=['sp500','nas100'].includes(id),futures=['wti-crude','xag-usd'].includes(id),timeZone=us?'America/New_York':futures?'America/Chicago':'Europe/Berlin',symbol={sp500:'^GSPC',nas100:'^NDX',ger40:'^GDAXI',eu50:'^STOXX50E','wti-crude':'CL=F','xag-usd':'SI=F'}[id];
 const calendarThrough=shift(through,1),from='2026-10-19',days=[];for(let date=from;date<=calendarThrough;date=shift(date,1)){const wd=new Date(date).getUTCDay();let segments=[];if(wd!==0&&wd!==6&&!(us&&date==='2026-11-26')){
  const open=us?'09:30':futures?'17:00':id==='ger40'?'09:06':'09:00',close=us?(date==='2026-11-27'?'13:00':'16:00'):futures?'16:00':id==='ger40'?'17:30':'18:00';segments=[{start:localUtc(futures?shift(date,-1):date,open,timeZone),end:localUtc(date,close,timeZone)}];
 }days.push({date,segments});}
 // Futures fixtures stop before Thanksgiving: no invented holiday schedule.
 const calendar={version:'sma-calendar-v1',id:'fixture-'+id,instrumentId:id,symbol,timeZone,knownAt:'2026-10-18T00:00:00Z',reference:us?'https://www.nasdaqtrader.com/trader.aspx?id=calendar':futures?'https://www.cmegroup.com/trading-hours.html':'https://stoxx.com/index/SX5E/',from,through:calendarThrough,days};
 const at=localUtc(through,'23:00',timeZone),inputId='fixture-source-'+id,bars=[];for(const d of days)for(const segment of d.segments)for(let t=Date.parse(segment.start);t<Date.parse(segment.end);t+=HOUR){if(Math.min(t+HOUR,Date.parse(segment.end))>Date.parse(at))continue;bars.push({id:inputId+':'+t,inputId,start:iso(t),end:iso(Math.min(t+HOUR,Date.parse(segment.end))),open:10,high:10.1,low:9.9,close:10,availableAt:at,collectedAt:at});}
 return {instrumentId:id,symbol,instrumentType:futures?'FUTURE':'INDEX',contractId:futures?(id==='wti-crude'?'CLZ26':'SIZ26'):undefined,timeZone,calendar,acquiredAt:at,inputId,bars};
}
