// Current-card rejection is local; canonical envelope rejection stays global.
import assert from 'node:assert/strict';
export function assertRejected(core,value,snapshot,previous){
 const canonical=Object.keys(snapshot.instruments),ids=value.instruments.map(e=>e.instrumentId);
 if(ids.length!==canonical.length||new Set(ids).size!==canonical.length||ids.some(id=>!canonical.includes(id))){assert.throws(()=>core.validateDailyAiResult(value,snapshot,previous));return;}
 const accepted=core.acceptDailyAiResult(value,snapshot,previous);assert(accepted.cardIssues.length>0,'An invalid card must not be accepted');
 for(const issue of accepted.cardIssues){assert(!accepted.result.instruments.some(e=>e.instrumentId===issue.instrumentId));assert(!accepted.result.highlights.includes(issue.instrumentId));assert.deepEqual(issue.originalCard,value.instruments.find(e=>e.instrumentId===issue.instrumentId));}
}
