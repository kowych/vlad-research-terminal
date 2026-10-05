import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../../lib/fx-tracker/calculations.js',import.meta.url),'utf8');
const {calculateTracker}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
import {readFixture,scenarioInput} from './replay.mjs';
const expected=readFixture('expected.json');
for(const scenario of readFixture('scenarios.json')) {
 test(`native calculation parity: ${scenario.id}`,()=>{
  const result=calculateTracker(scenarioInput(scenario),scenario.now);
  assert.deepEqual(JSON.parse(JSON.stringify(result)),expected[scenario.id]);
  // The port has no state shared across calls or discarded missing constituents.
  assert.deepEqual(JSON.parse(JSON.stringify(calculateTracker(scenarioInput(scenario),scenario.now))),expected[scenario.id]);
 });
}
import ts from 'typescript';
let typed=ts.transpileModule(readFileSync(new URL('../../lib/fx-tracker/analysis.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
typed=typed.replace('from "./calculations"',`from "data:text/javascript;base64,${Buffer.from(code).toString('base64')}"`);
const {snapshotInput}=await import(`data:text/javascript;base64,${Buffer.from(typed).toString('base64')}`);
test('stale context/calendar remain displayable but cannot score current catalysts',()=>{
 const calendar={todayEvents:[{currency:'USD',impact:'high',title:'Rate decision'}],weekEvents:[]};
 const context={regime:{risk:'OFF',usd:'BULL'}};
 const snapshot={markets:[],feeds:[{key:'calendar',status:'stale',data:calendar},{key:'context',status:'stale',data:context}]};
 const stale=snapshotInput(snapshot);
 assert.equal(stale.context,null);assert.deepEqual(stale.todayEvents,[]);
 snapshot.feeds.forEach(f=>f.status='fresh');
 assert.deepEqual(snapshotInput(snapshot).context,context);
 assert.deepEqual(snapshotInput(snapshot).todayEvents,calendar.todayEvents);
});
test('native synthetic DXY calculation never mutates source bars',()=>{
 const scenario=readFixture('scenarios.json')[0], input=scenarioInput(scenario), before=structuredClone(input);
 calculateTracker(input,scenario.now);
 assert.deepEqual(input,before);
 assert.equal('DXY' in input.pairs,false);
});
