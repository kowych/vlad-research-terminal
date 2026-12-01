import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {sourceUrl,moduleUrl} from './runtime.mjs';

// Exercise the exact private production preflight, with its filesystem/key
// dependencies isolated. No exports or test hooks are added to production.
const source=ts.createSourceFile('service.ts',await readFile(sourceUrl('lib/research/daily-ai-service.server.ts'),'utf8'),ts.ScriptTarget.Latest,true);
const production=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='production');
assert(production);
const compiled=ts.transpileModule(production.getText(source),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const config=JSON.parse(await readFile(sourceUrl('data/daily-ai-model.json'),'utf8'));
function preflight(config,date){
 let reads=0;
 class Clock extends Date {constructor(...args){super(...(args.length?args:[date]));}}
 const readFile=async path=>{assert.equal(path,'data/fundamental-ai-config.json');reads++;return '{"enabled":true}';};
 const collectDailyAiRaw=()=>{},assistantBudget=()=>{};
 const fn=vm.runInNewContext(compiled+';production',{dailyConfig:config,Date:Clock,readFile,collectDailyAiRaw,assistantBudget,process:{env:{OPENAI_API_KEY:'sk-mock-only'}}});
 return {run:fn,reads:()=>reads};
}
test('expired review date is informational: exact production preflight accepts today and distant future without reserve/send',async()=>{
 for(const date of ['2026-11-23T12:00:00Z','2099-12-31T23:59:59Z']){
  const p=preflight({...config,priceCheckedAt:'2026-11-13',priceValidUntil:'2026-11-20'},date);
  const deps=await p.run();assert.equal(deps.key,'sk-mock-only');assert.equal(typeof deps.collect,'function');assert.equal(typeof deps.budget,'function');assert.equal(p.reads(),1);
 }
});
test('disabled, unsupported model, effort and non-Standard tier still fail before config/key I/O',async()=>{
 for(const change of [{enabled:false},{model:'gpt-unknown'},{model:'gpt-6-luna'},{reasoningEffort:'high'},{serviceTier:'priority'}]){
  const p=preflight({...config,...change},'2026-11-23T12:00:00Z');await assert.rejects(p.run(),/daily-model-disabled/);assert.equal(p.reads(),0);
 }
});
test('officially rechecked Sol rates and strict invalid-usage handling remain unchanged',async()=>{
 const p=await import(moduleUrl(sourceUrl('lib/research/assistant-pricing.ts')));
 assert.deepEqual(p.assistantPrice('gpt-6.1-sol'),{input:2,output:10,cached:.1,write30m:2.5,write12h:5});
 assert.deepEqual(p.assistantPrice('gpt-6.1-sol',272001),{input:4,output:15,cached:.2,write30m:5,write12h:10});
 assert.equal(p.assistantPrice('gpt-unknown'),null);assert.throws(()=>p.assistantReservation('gpt-unknown',1000,32000),/unreviewed-model-pricing/);
 const good={input_tokens:1000,output_tokens:100,input_tokens_details:{cached_tokens:200,cache_write_tokens:300}};
 assert.equal(p.assistantCost('gpt-6.1-sol',good).microusd,2770);
 for(const usage of [null,{}, {...good,input_tokens:100}, {...good,input_tokens:-1},{...good,input_tokens:1.5},{...good,output_tokens:'100'},{...good,input_tokens_details:{cached_tokens:0}},{...good,input_tokens_details:{cached_tokens:800,cache_write_tokens:300}}])assert.equal(p.assistantCost('gpt-6.1-sol',usage),null);
 assert.equal(p.assistantResponseModel('gpt-6.1-sol','gpt-unknown'),false);
});
