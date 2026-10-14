import type {MacroPoint} from '../macro';
export function previousYear(date:string){return `${Number(date.slice(0,4))-1}${date.slice(4)}`;}
// Match the actual reference date: a missing month never shifts the YoY base.
export function annualIndexPoints(points:MacroPoint[]):MacroPoint[]{
 const byDate=new Map(points.map(p=>[p.date,p.value]));
 return points.flatMap(p=>{const base=byDate.get(previousYear(p.date));return base!==undefined&&base>0&&Number.isFinite(base)&&p.value>0&&Number.isFinite(p.value)?[{date:p.date,value:(p.value/base-1)*100}]:[];});
}
