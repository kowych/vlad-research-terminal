import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {parseAgentCommand,parseAllowance,oneRunConfig,runPreflight}=await import(moduleUrl(new URL('../../lib/research/fundamental-run.ts',import.meta.url)));
const id='11223344-5566-7788-99aa-bbccddeeff00';
const base={enabled:false,dailyUsd:0,runUsd:0,priceValidUntil:'9999-12-31'};
const packet={cutoff:new Date().toISOString(),fingerprint:'same',universe:['us','euro-area'],readiness:{us:[],'euro-area':[]}};
test('one-run CLI requires an explicit bounded decimal allowance and retained run identity',()=>{
 assert.deepEqual(parseAgentCommand(['--run',id,'--max-usd','1']),{mode:'run',runId:id,maxUsd:1});
 assert.deepEqual(parseAgentCommand(['--preflight',id]),{mode:'preflight',runId:id,maxUsd:null});
 assert.equal(parseAllowance('0.25'),0.25);
 for(const value of ['0','0.00','-1','2','1.01','0.001','Infinity','NaN','1e0','1;touch /tmp/x'])assert.throws(()=>parseAllowance(value));
 for(const args of [['--run','invalid','--max-usd','1'],['--run',id,'--max-usd','1','--max-usd','1'],['--plan','--max-usd','1'],['--run',id,'--budget','1']])assert.throws(()=>parseAgentCommand(args));
});
test('one-run config leaves persistent and default zero budget unchanged',()=>{
 const enabled=oneRunConfig(base,1);assert.equal(enabled.enabled,true);assert.equal(enabled.dailyUsd,1);assert.equal(enabled.runUsd,1);assert.deepEqual(base,{enabled:false,dailyUsd:0,runUsd:0,priceValidUntil:'9999-12-31'});
 assert.ok(runPreflight(packet,packet,base).blockers.includes('ai-disabled'));
 assert.equal(runPreflight(packet,packet,enabled).ready,true);
});
test('preflight requires both economies ready before any comparison starts',()=>{
 const current=structuredClone(packet);current.readiness['euro-area']=[{code:'external-position-gap',detail:'External evidence unavailable.'}];
 const result=runPreflight(packet,current,oneRunConfig(base,1));assert.equal(result.ready,false);assert.deepEqual(result.pending.map(p=>p.economy),['euro-area']);assert.ok(result.blockers.includes('source-readiness'));assert.equal(result.maximumCalls,4);
 const historical=structuredClone(current);assert.equal(runPreflight(historical,packet,oneRunConfig(base,1)).ready,false);
});
test('changed evidence, expired or future cutoffs and changed universe withhold a run',()=>{
 const config=oneRunConfig(base,1);
 assert.ok(runPreflight(packet,{...packet,fingerprint:'changed'},config).blockers.includes('evidence-changed'));
 for(const delta of [-1,3600001])assert.ok(runPreflight(packet,{...packet,cutoff:new Date(Date.parse(packet.cutoff)+delta).toISOString()},config).blockers.includes('run-expired'));
 assert.ok(runPreflight(packet,{...packet,universe:['us']},config).blockers.includes('universe-changed'));
 const missing=structuredClone(packet);delete missing.readiness.us;assert.equal(runPreflight(packet,missing,config).ready,false);
});
