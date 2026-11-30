import {dailyLevelReference} from './daily-ai-references';
import type {DailyAiEntry,DailyAiLevel} from './daily-ai';
type ScenarioHost={levels:DailyAiLevel[];dataEligibility:string;price:Record<string,{status:string;close:number|null;closedAt:string|null}|null>};
export type DailyScenario={zoneId:string;kind:'reaction'|'break-retest';invalidation:{timeframe:'H4'|'D1';boundary:'low'|'high';cross:'below'|'above';phase:'always'|'after-break'}};
export function scenarioPredicates(value:unknown,entry:Pick<DailyAiEntry,'direction'>,host:ScenarioHost){
 if(value===null)return [];const s=value as DailyScenario,p:string[]=[];
 if(!s||typeof s!=='object'||Array.isArray(s))return ['invalid-scenario'];
 if(Object.keys(s).sort().join('|')!=='invalidation|kind|zoneId')p.push('unexpected-scenario-fields');
 const z=dailyLevelReference(s.zoneId,host);if(!z||!('low'in z))return ['unknown-scenario-zone'];
 if(entry.direction==='unclear'||host.dataEligibility==='excluded')p.push('scenario-requires-supported-direction');
 if(typeof z.kind==='string'&&z.kind.startsWith('fvg-')&&s.kind!=='reaction')p.push('fvg-reaction-only-no-role-flip');
 if(!['reaction','break-retest'].includes(s.kind))p.push('invalid-scenario-kind');
 const c=s.invalidation;if(c&&Object.keys(c).sort().join('|')!=='boundary|cross|phase|timeframe')p.push('unexpected-cancellation-fields');const up=entry.direction==='up';
 if(!c||!['H4','D1'].includes(c.timeframe)||host.price[c.timeframe]?.status!=='current')p.push('unavailable-cancellation-timeframe');
 if(!c||c.boundary!==(up?'low':'high')||c.cross!==(up?'below':'above')||c.phase!==(s.kind==='break-retest'?'after-break':'always'))p.push('inconsistent-cancellation-boundary-or-phase');
 if(s.kind==='reaction'&&z.role!==(up?'support':'resistance'))p.push('reaction-role-mismatch');
 if(s.kind==='break-retest'&&z.role!==(up?'resistance':'support')&&!(z.brokenAt&&z.role===(up?'support':'resistance')))p.push('break-role-mismatch');
 return p;
}
// Observations of the saved cutoff only. No ticks, H1, entry or lifecycle registry.
export function scenarioObservation(s:DailyScenario,e:Pick<DailyAiEntry,'direction'>,host:ScenarioHost){
 const z=dailyLevelReference(s.zoneId,host);if(!z||!('low'in z))return 'unavailable';
 const f=host.price[s.invalidation.timeframe];if(f?.status!=='current'||f.close===null||!f.closedAt||Date.parse(f.closedAt)<Date.parse(z.confirmedAt))return 'unavailable';
 const up=e.direction==='up',afterKnownBreak=!!z.brokenAt&&z.role===(up?'support':'resistance')&&Date.parse(z.brokenAt)<=Date.parse(f.closedAt),beyond=up?f.close>z.high:f.close<z.low;
 const activated=s.kind==='reaction'||afterKnownBreak;
 if(activated&&(up?f.close<z.low:f.close>z.high))return 'invalidated';
 if(s.kind==='break-retest'){if(!activated)return beyond?'closed-beyond-break-unverified':'awaiting-break';if(afterKnownBreak&&z.retestedAt&&Date.parse(z.retestedAt)<=Date.parse(f.closedAt))return 'retest-observed';return 'break-observed-awaiting-retest';}
 return f.close>=z.low&&f.close<=z.high?'at-zone-awaiting-reaction':'awaiting-return';
}
