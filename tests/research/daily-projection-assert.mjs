import assert from 'node:assert/strict';
// Round-trip only the exact, explicitly approved repetitions. Comparing the full
// object catches accidental loss of unrelated macro/news/source/date fields.
export function assertDailyProjection(actual,expected){
 expected=JSON.parse(JSON.stringify(expected));
 const restored=structuredClone(actual),defaults=restored.sourceDefaults;delete restored.sourceDefaults;
 for(const [id,source]of Object.entries(restored.sources))restored.sources[id]={...defaults,...source};
 for(const [ccy,c]of Object.entries(expected.currencies))if(c.policy?.note&&!restored.currencies[ccy].policy.note){assert(restored.limitations.includes(c.policy.note));restored.currencies[ccy].policy.note=c.policy.note;}
 for(const [id,h]of Object.entries(expected.instruments)){const r=restored.instruments[id].relativeRates,old=h.relativeRates;if(!r||!old)continue;if(old.policy?.limitation&&!r.policy.limitation){assert(restored.limitations.includes(old.policy.limitation));r.policy.limitation=old.policy.limitation;}const f=r.forwards,original=old.forwards;if(!f||!original)continue;if(Array.isArray(original.limitations)){for(const note of original.limitations)assert(f.limitations.includes(note)||restored.limitations.includes(note));f.limitations=original.limitations;}
 for(const [key,ccy,fact]of[['window',h.baseCurrency,original.baseFactId],['quoteWindow',h.quoteCurrency,original.quoteFactId]])if(f[key]?.calculationFactId){assert.equal(f[key].calculationFactId,fact);delete f[key].calculationFactId;f[key].calculation=restored.currencies[ccy].expectations.find(e=>e.factId===fact).window.calculation;}}
 for(const note of expected.limitations)assert(restored.limitations.includes(note));restored.limitations=expected.limitations;assert.deepEqual(restored,expected);
}
