import type {DailyAiResult,DailyAiEntry} from './daily-ai';
// V2 uses host-scoped object keys, one bilingual POI per zone and only a
// scenario choice. The application supplies the deterministic cancellation.
// This decoder never rewrites the retained provider response.
export function decodeDailyAiResult(value:unknown):unknown{
 const r=value as {bilingualVersion?:string;instruments?:unknown};if(r?.bilingualVersion!=='daily-ai-bilingual-v2'||Array.isArray(r.instruments))return value;
 if(!r.instruments||typeof r.instruments!=='object')return value;
 const instruments=Object.entries(r.instruments).map(([instrumentId,v])=>{
  const e=v as {direction:DailyAiEntry['direction'];disposition:DailyAiEntry['disposition'];en:Record<string,unknown>;ru:Record<string,unknown>;factIds:string[];poi:{levelId:string;explanation:string;explanationRu:string}[];scenario:{zoneId:string;kind:'reaction'|'break-retest';timeframe:'H4'|'D1'}|null;change:{status:string;previousFactIds:string[]}};
  if(!e?.en||!e.ru||!Array.isArray(e.poi))return {instrumentId};
  const up=e.direction==='up',scenario=e.scenario?{zoneId:e.scenario.zoneId,kind:e.scenario.kind,invalidation:{timeframe:e.scenario.timeframe,boundary:up?'low':'high',cross:up?'below':'above',phase:e.scenario.kind==='break-retest'?'after-break':'always'}}:null;
  return {...e.en,instrumentId,direction:e.direction,disposition:e.disposition,scenario,factIds:e.factIds,poi:e.poi.map(p=>({levelId:p.levelId,explanation:p.explanation})),change:{...e.change,reason:e.en.changeReason},ru:{...e.ru,poi:e.poi.map(p=>({zoneId:p.levelId,explanation:p.explanationRu}))}};
 });return {...r,instruments} as DailyAiResult;
}
