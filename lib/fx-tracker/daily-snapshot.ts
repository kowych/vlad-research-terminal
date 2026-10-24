import type {AssessedTrackerSnapshot} from '../market/context-contract';
import {screeningPoint} from '../market/price-location';
// Daily transports only visible state. Full retained evidence stays in context APIs.
export function dailySnapshot(s:AssessedTrackerSnapshot):AssessedTrackerSnapshot{
 return {schemaVersion:s.schemaVersion,identityContractVersion:s.identityContractVersion,observedAt:s.observedAt,status:s.status,marketStatus:s.marketStatus,derivedSeries:[],feeds:[],sourceIssues:[],
  markets:s.markets.map(m=>({...m,bars:[]})),assessment:s.assessment,contextVersion:s.contextVersion,calendarReasons:{},dailyRisk:s.dailyRisk,pairResearch:s.pairResearch,
  priceLocation:s.priceLocation?{rules:s.priceLocation.rules,asOf:s.priceLocation.asOf,nearAtr:s.priceLocation.nearAtr,rows:s.priceLocation.rows.map(row=>{const point=screeningPoint(row,s.observedAt);return {...row,points:point?[point]:[],nearest:null,news:null};})}:undefined};
}
