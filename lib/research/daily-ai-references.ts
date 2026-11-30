import type {DailyAiEntry,DailyAiSnapshot,DailyAiLevel} from './daily-ai';
export type DailyZoneReference={levelId:string;factId:string;via:'poi'|'scenario'};
// Resolve exact saved relationships only; model citations remain untouched.
export function dailyLevelReference(id:unknown,host:{levels:DailyAiLevel[];price:Record<string,{status:string;closedAt:string|null}|null>}){
 const level=host.levels.find(l=>l.id===id);if(!level)return null;
 if('low'in level&&typeof level.kind==='string'&&level.kind.startsWith('fvg-')&&(level.state!=='untouched'||level.fvg?.coverage!=='complete'||level.fvg.policy!=='price-location-v4'||!Number.isFinite(Date.parse(level.fvg.observedThrough))||Date.parse(level.fvg.observedThrough)<Date.parse(level.confirmedAt)||Date.parse(level.fvg.observedThrough)>Date.parse(level.fvg.knowledgeCutoff)||Date.parse(level.fvg.knownAt)>Date.parse(level.fvg.knowledgeCutoff)))return null;
 if('low'in level){const frame=host.price[level.timeframe];if(!Number.isFinite(level.low)||!Number.isFinite(level.high)||level.low>level.high||frame?.status!=='current'||!frame.closedAt||!Number.isFinite(Date.parse(level.confirmedAt))||Date.parse(level.confirmedAt)>Date.parse(frame.closedAt))return null;}
 return level;
}
export function dailyOptionalReferences(entry:DailyAiEntry,snapshot:DailyAiSnapshot){
 const host=snapshot.instruments[entry.instrumentId],predicates:string[]=[],refs:DailyZoneReference[]=[],kept:number[]=[],poi:DailyAiEntry['poi']=[];
 if(!Array.isArray(entry.poi))predicates.push('invalid-current-poi');
 else{if(entry.poi.length>(host.zoneContext?2:3))predicates.push('too-many-current-poi');entry.poi.forEach((p,i)=>{const level=p&&dailyLevelReference(p.levelId,host);if(i>=(host.zoneContext?2:3)||!level||!snapshot.sources[level.factId]||typeof p.explanation!=='string'||!p.explanation.trim()||p.explanation.length>900){predicates.push('invalid-current-poi:'+i);return;}kept.push(i);poi.push(p);refs.push({levelId:level.id,factId:level.factId,via:'poi'});});}
 return {poi,kept,refs,predicates};
}
