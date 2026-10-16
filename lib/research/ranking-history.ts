import type {HistorySeries} from './economy-history';
export type RankingHistory={version:'ranking-history-v1';months:36;basis:'latest-known-vintage';series:{economy:string;seriesId:string;externalId:string;frequency:string;observationIds:string[]}[]};

// Readiness measures continuity of saved references, not historical real-time availability.
// Event-step policy histories need their own predecessor/continuity contract.
export function historyGap(series:HistorySeries):string|null{
 const p=series.points;
 if(!p.length)return 'No saved history';
 const unit=p[0].unit;
 if(p.some(v=>v.unit!==unit))return 'Historical units differ';
 if(!['monthly','quarterly'].includes(series.frequency))return 'Policy history continuity requires review';
 const step=series.frequency==='monthly'?1:3,count=12/step+1;
 if(p.length<count)return 'Less than twelve months of reference history';
 const recent=p.slice(-count),month=(s:string)=>Number(s.slice(0,4))*12+Number(s.slice(5,7));
 if(recent.some((v,i)=>i>0&&month(v.period)-month(recent[i-1].period)!==step))return 'Reference history has gaps';
 return null;
}
