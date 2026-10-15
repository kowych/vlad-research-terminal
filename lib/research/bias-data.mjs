import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
export const sha256=value=>createHash('sha256').update(value).digest('hex');
export const weekday=date=>![0,6].includes(new Date(date+'T12:00:00Z').getUTCDay());
export function shiftDay(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function nextSession(date,n=1){for(let i=0;i<n;){date=shiftDay(date,1);if(weekday(date))i++;}return date;}
export function previousSessions(date,n){const out=[];while(out.length<n){date=shiftDay(date,-1);if(weekday(date))out.push(date);}return out;}
export function warsawInstant(date,time='14:02'){
 const probe=new Date(date+'T12:00:00Z');
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',hourCycle:'h23'}).formatToParts(probe).map(x=>[x.type,x.value]));
 const [h,m]=time.split(':').map(Number);return new Date(date+`T${String(h-(Number(parts.hour)-12)).padStart(2,'0')}:${String(m).padStart(2,'0')}:00Z`).toISOString();
}
export function validRow(r){
 if(!Array.isArray(r)||r.length!==5||typeof r[0]!=='string'||!/^\d{4}-\d{2}-\d{2} \d{2}:00:00$/.test(r[0]))return false;
 const d=new Date(r[0].replace(' ','T')+'Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,19)!==r[0].replace(' ','T'))return false;
 const [o,h,l,c]=r.slice(1);return [o,h,l,c].every(v=>Number.isFinite(v)&&v>0)&&h>=Math.max(o,c,l)&&l<=Math.min(o,c,h);
}
export function mergeRows(chunks){
 const rows=new Map(),errors=new Set();let duplicates=0,invalid=0,weekend=0;
 for(const chunk of chunks)for(const row of chunk){
  if(!validRow(row)){invalid++;if(typeof row?.[0]==='string')errors.add(row[0]);continue;}
  if(!weekday(row[0].slice(0,10))){weekend++;continue;}
  const before=rows.get(row[0]);if(before){if(JSON.stringify(before)!==JSON.stringify(row))throw Error('Conflicting H1 overlap at '+row[0]);duplicates++;}else rows.set(row[0],row);
 }
 const days=new Map();for(const row of [...rows.values()].sort((a,b)=>a[0].localeCompare(b[0]))){const date=row[0].slice(0,10);if(!days.has(date))days.set(date,new Map());days.get(date).set(Number(row[0].slice(11,13)),row);}
 return {days,errors,stats:{validWeekdayHours:rows.size,duplicates,invalid,weekend,first:[...days.keys()][0]??null,last:[...days.keys()].at(-1)??null}};
}
export function aggregate(rows,date){if(!rows.length)return null;return {datetime:date,open:rows[0][1],high:Math.max(...rows.map(r=>r[2])),low:Math.min(...rows.map(r=>r[3])),close:rows.at(-1)[4]};}
export function dailyBar(series,date,minimum=20){
 const day=series.days.get(date);if(!day||day.size<minimum||[...series.errors].some(t=>t.slice(0,10)===date))return null;
 return aggregate([...day.values()].sort((a,b)=>a[0].localeCompare(b[0])),date);
}
export function snapshotBars(series,date,closedCount=20,config={minimumDailyHours:20,completedThroughHour:14}){
 const current=series.days.get(date);if(!current)return null;
 const hours=Array.from({length:config.completedThroughHour},(_,h)=>h);
 if(hours.some(h=>!current.has(h)||series.errors.has(`${date} ${String(h).padStart(2,'0')}:00:00`)))return null;
 const past=previousSessions(date,closedCount).map(d=>dailyBar(series,d,config.minimumDailyHours));if(past.some(x=>!x))return null;
 return [aggregate(hours.map(h=>current.get(h)),date),...past];
}
export function loadHistory(vault,config){
 const series={},sources=[];
 for(const pair of config.instruments){const symbol=pair.replace('/','');const chunks=[];
  for(const folder of ['H1_hist','H1']){const file=path.join(vault,'morning-digest/backtest_v11_data',folder,symbol+'.json');const raw=readFileSync(file);const value=JSON.parse(raw);if(!Array.isArray(value))throw Error('Invalid history array');chunks.push(value);sources.push({path:file,sha256:sha256(raw),rows:value.length});}
  series[pair]=mergeRows(chunks);
 }
 return {series,sources};
}
export function d1Comparison(vault,series){
 const results=[];
 for(const pair of ['XAU/USD','GBP/USD','AUD/USD']){
  const file=path.join(vault,'morning-digest/backtest_data',pair.replace('/','')+'.json');const raw=readFileSync(file);const rows=JSON.parse(raw);let compared=0,matched=0;
  for(const r of rows){const b=dailyBar(series[pair],r.date);if(!b)continue;compared++;if(['open','high','low','close'].every((key,i)=>Math.abs(b[key]-r[['o','h','l','c'][i]])<=Math.max(1e-8,Math.abs(b[key])*1e-6)))matched++;}
  results.push({pair,path:file,sha256:sha256(raw),compared,matched,compatible:compared>0&&compared===matched});
 }return results;
}
