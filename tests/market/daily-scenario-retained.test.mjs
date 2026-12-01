import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const load=name=>import(moduleUrl(new URL('../../lib/research/'+name+'.ts',import.meta.url)));
const {retainedScenario}=await load('daily-scenario-retained'),{ownerObservation}=await load('daily-scenario-presentation'),{scenarioValidityIssues}=await load('daily-scenario-review');
const saved=JSON.parse(readFileSync(new URL('./fixtures/daily-scenario-owner-results-2026-10-30.json',import.meta.url)));
const earlier=JSON.parse(readFileSync(new URL('./fixtures/daily-scenario-refresh-2026-10-29.json',import.meta.url))).rows.find(r=>r.packet.pair==='gbp-usd');
const resolve=(row,binding=saved.sourceBindings[row.pilot.accepted?.runId])=>retainedScenario(row.pilot,binding,row.pair);
test('real EUR/GBP acceptance survives H4 expiry, while a new current-mode computation remains blocked',()=>{
 for(const row of saved.rows.filter(r=>['eur-usd','gbp-usd'].includes(r.pair))){
  const before=JSON.stringify(row),result=resolve(row);assert.equal(result.valid,true,result.issues.join('; '));assert.deepEqual(result.input,row.displayInput);
  assert(scenarioValidityIssues(result.packet,'current',new Date('2026-10-30T04:30:00Z'),105000,result.input).some(i=>i.startsWith('H4:')));
  const view=ownerObservation({...row.pilot,stale:true},result.input,result.valid);assert.equal(view.signal,row.pair==='eur-usd'?'Short':'Sideways');assert(view.zones.length);assert.equal(JSON.stringify(row),before);
 }
});
test('a later failed attempt cannot substitute its packet, cutoff or zones for the accepted source',()=>{
 for(const original of saved.rows.filter(r=>['eur-usd','gbp-usd'].includes(r.pair))){
  const row=structuredClone(original),first=resolve(row);row.pilot.attempt={...row.pilot.attempt,requestId:'later-failed-request',runId:'later-failed-run',status:'error',cutoff:'2026-10-30T04:30:00Z',reason:['Transport failed']};
  const retained=resolve(row);assert.equal(retained.valid,true);assert.deepEqual(retained.input,first.input);assert.deepEqual(ownerObservation(row.pilot,retained.input,retained.valid),ownerObservation(original.pilot,first.input,true));assert.equal(retained.packet.cutoff,original.pilot.accepted.cutoff);
 }
});
test('real earlier accepted GBP Long is retained through failure, then replaced by the real newer accepted Sideways',()=>{
 const current=saved.rows.find(r=>r.pair==='gbp-usd'),oldState={accepted:earlier.attempt,attempt:{...current.pilot.attempt,status:'error'}};
 const old=retainedScenario(oldState,saved.sourceBindings[earlier.attempt.runId],'gbp-usd');assert.equal(old.valid,true,old.issues.join('; '));assert.equal(ownerObservation({...oldState,stale:true},old.input,old.valid).signal,'Long');
 const next=resolve(current);assert.equal(next.valid,true);assert.equal(ownerObservation({...current.pilot,stale:true},next.input,next.valid).signal,'Sideways');assert.notEqual(next.packet.cutoff,old.packet.cutoff);assert.notDeepEqual(next.input.zones,old.input.zones);
});
test('missing acceptance or damaged original run/input/evidence/zone binding stays unavailable',()=>{
 for(const mutate of [
  (r,b)=>{delete r.pilot.accepted;},
  (r,b)=>{r.pilot.accepted.packetHash='damaged';},
  (r,b)=>{b.requestId='wrong-request';},
  (r,b)=>{b.packets=[];},
  (r,b)=>{b.packets.push(structuredClone(b.packets[0]));},
  (r,b)=>{r.pilot.accepted.zoneValues[0].low+=.001;},
  (r,b)=>{r.pilot.accepted.candidate.scenario.factIds=['foreign:fact'];},
  (r,b)=>{b.packets.find(p=>p.pair===r.pair).timeframes.H4.ohlc.at(-1).close+=.001;},
  (r,b)=>{r.pair='gbp-usd';},
 ]){
  const row=structuredClone(saved.rows.find(r=>r.pair==='eur-usd')),binding=structuredClone(saved.sourceBindings[row.pilot.accepted.runId]);mutate(row,binding);const result=resolve(row,binding);assert.equal(result.valid,false);assert(result.issues.length);if(result.input)assert.equal(ownerObservation(row.pilot,result.input,result.valid).signal,null);
 }
 assert.equal(retainedScenario(saved.rows[0].pilot,null,'eur-usd').valid,false);
});
