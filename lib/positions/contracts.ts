import {reflectionInput,type Reflection,type SavedSessionPlan} from './process';
import {PositionError} from './errors';
export {PositionError} from './errors';
export const STATUSES=['waiting','active','completed'] as const;
export type PositionStatus=typeof STATUSES[number];
export type DashboardContent={reflection?:Reflection;sessionPlan?:SavedSessionPlan;title:string;thesis:string;description:string;invalidation:string;risk:string;horizon:string;direction:string;notes:string;entryPrice?:string;legacyCanvas?:{src:string;width:number;height:number;label:string}};
export const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
export function contentInput(value:unknown):DashboardContent {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new PositionError(400,'Invalid dashboard');
 const input=value as Record<string,unknown>;const out:Record<string,string>={};
 for(const key of ['title','thesis','description','invalidation','risk','horizon','direction','notes']) {
  const text=input[key]??'';if(typeof text!=='string'||text.length>(key==='title'?160:10000))throw new PositionError(400,`Invalid ${key}`);out[key]=text.trim();
 }
 if(!out.title)throw new PositionError(400,'Title is required');
 if(!['','TBC','LONG','SHORT','NEUTRAL'].includes(out.direction))throw new PositionError(400,'Invalid direction');
 const price=input.entryPrice??'';if(typeof price!=='string'||price.length>40||(price.trim()&&(!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(price.trim())||!Number.isFinite(Number(price.replace(',','.')))||Number(price.replace(',','.'))<=0)))throw new PositionError(400,'Entry price must be a positive number');
 if(price.trim())out.entryPrice=price.trim().replace(',','.');
 if(input.reflection!==undefined)(out as Record<string,unknown>).reflection=reflectionInput(input.reflection);
 return out as unknown as DashboardContent;
}
export function statusInput(value:unknown):PositionStatus {if(!STATUSES.includes(value as PositionStatus))throw new PositionError(400,'Invalid status');return value as PositionStatus;}

export function instrumentLabelInput(value:unknown):string {
 if(typeof value!=='string'||!value.trim()||value.trim().length>80||/[\u0000-\u001f\u007f]/.test(value))throw new PositionError(400,'Enter an instrument (maximum 80 characters)');
 return value.trim().replace(/\s*\/\s*/g,'/').replace(/\s+/g,' ').toUpperCase();
}
