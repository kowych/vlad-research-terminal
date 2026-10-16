import type {MacroPoint} from '../macro';
export function previousYear(date:string){return `${Number(date.slice(0,4))-1}${date.slice(4)}`;}
// Match the actual reference date: a missing month never shifts the YoY base.
export function annualIndexPoints(points:MacroPoint[]):MacroPoint[]{
 const byDate=new Map(points.map(p=>[p.date,p.value]));
 return points.flatMap(p=>{const base=byDate.get(previousYear(p.date));return base!==undefined&&base>0&&Number.isFinite(base)&&p.value>0&&Number.isFinite(p.value)?[{date:p.date,value:(p.value/base-1)*100}]:[];});
}

export function isPercentUnit(unit:string){return /^percent(?:$|[ ,])/.test(unit);}
export function isIndexUnit(unit:string){return /^index(?:$|,)/.test(unit);}
export function inflationValueKind(slug:string,unit:string):'index'|'yearly-rate'|null {
 if(!['cpi','core-cpi','inflation-cpi-annual'].includes(slug))return null;
 if(isIndexUnit(unit))return 'index';
 return unit==='percent'||/^percent y\/y(?:$|,)/.test(unit)?'yearly-rate':null;
}
export function macroPeriodLabel(series:Pick<import('../macro').MacroSeries,'latest'|'frequency'|'periodEnd'>){
 const start=series.latest.date;
 const month=(v:string)=>new Date(v+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}).toUpperCase();
 if(series.frequency==='annual')return start.slice(0,4);
 if(series.frequency==='quarterly')return 'Q'+(Math.floor((Number(start.slice(5,7))-1)/3)+1)+' '+start.slice(0,4);
 if(series.frequency==='daily')return new Date(start+'T12:00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'});
 return series.frequency==='monthly'&&series.periodEnd&&series.periodEnd.slice(0,7)!==start.slice(0,7)?month(start)+' – '+month(series.periodEnd):month(start);
}

export function formatMacroValue(value: number, unit: string,locale:"en"|"ru") {
  const format=(digits:number)=>value.toLocaleString(locale==='ru'?'ru-RU':'en-GB',{minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:unit==='bn USD'});
  if (isPercentUnit(unit)) return `${format(2)}%`;
  if (isIndexUnit(unit)) return format(1);
  if (unit === "USD per local currency") return `$${format(value < 0.01 ? 6 : 4)}`;
  if (unit === "local currency per USD") return format(value >= 100 ? 2 : 4);
  if (unit === "bn USD") return `$${format(0)}${locale==='ru'?' млрд':'bn'}`;
  if (unit.includes("billions")) return `${value.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${unit.replace("billions of ", "bn ")}`;
  return value.toLocaleString(undefined, { maximumFractionDigits: 0 });
}
