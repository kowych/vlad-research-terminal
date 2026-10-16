export const historyWindows=[12,24,36] as const;
export type HistoryMonths=typeof historyWindows[number];
export type HistoryPoint={id:string;period:string;periodEnd:string|null;value:string;unit:string;unitBasis:'observation-payload'|'current-series-definition';vintage:string|null;publishedAt:string|null;knownAt:string};
export type HistorySeries={seriesId:string;externalId:string;indicator:string;name:string;unit:string;frequency:string;source:string;sourceSlug:string;sourceUrl:string;points:HistoryPoint[]};
export type EconomyHistory={version:'economy-history-v1';economy:string;cutoff:string;months:HistoryMonths;start:string;basis:'latest-known-vintage';assessmentUse:'not-yet-bound';series:HistorySeries[]};
export function historyWindow(months:number,cutoff:Date){
 if(!historyWindows.includes(months as HistoryMonths)||!Number.isFinite(cutoff.getTime()))throw Error('Invalid history window.');
 // Include the first calendar reference month; no value is interpolated to the cutoff day.
 return {months:months as HistoryMonths,start:new Date(Date.UTC(cutoff.getUTCFullYear(),cutoff.getUTCMonth()-months,1)).toISOString().slice(0,10)};
}
