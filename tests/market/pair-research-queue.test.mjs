import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {moduleUrl} from '../../scripts/server-module-loader.mjs';import {pairFixture} from './fixtures/pair-research.mjs';
const {researchEligibility,affordableResearchBatch,retryableResearchAttempt}=await import(moduleUrl(new URL('../../lib/research/pair-research-queue.ts',import.meta.url)));
const config=JSON.parse(readFileSync('data/fundamental-ai-config.json','utf8')),prompts={analyst:'Choose supported claims.',verifier:'Verify the frozen facts.'};
const {monetaryHeadroomIssues,pairHeadroomIssues,reviewHeadroomMs}=await import(moduleUrl(new URL('../../lib/research/review-headroom.ts',import.meta.url)));
const packet=()=>{const p=pairFixture();for(const [id,symbol] of [['aud-usd','AUD/USD'],['eur-jpy','EUR/JPY']]){const x=pairFixture(id,symbol);p.pairs.push(...x.pairs);for(const f of x.facts)if(!p.facts.some(y=>y.id===f.id))p.facts.push(f);}return p;};
test('only pairs with verified price facts can enter a paid batch',()=>{const p=packet();p.pairs[1].marketCurrent=false;const q=researchEligibility(p,p.pairs.map(x=>x.id));assert.deepEqual(q.ready,['gbp-usd','eur-jpy']);assert.deepEqual(q.blocked,['aud-usd']);});
test('both stages and repeated overhead must fit the remaining shared allowance',()=>{const p=packet(),ids=p.pairs.map(x=>x.id),full=affordableResearchBatch(p,ids,250000,config,prompts),one=affordableResearchBatch(p,ids,1,config,prompts);assert.equal(full.packet.pairs.length,3);assert.equal(one,null);const bound=affordableResearchBatch(p,[ids[0]],250000,config,prompts).bounds.total;const limited=affordableResearchBatch(p,ids,bound,config,prompts);assert.equal(limited.packet.pairs.length,1);assert(limited.bounds.total<=bound);assert.equal(affordableResearchBatch(p,ids,bound-1,config,prompts),null);const review=affordableResearchBatch(p,ids,full.bounds.verifier,config,prompts,true);assert.equal(review.packet.pairs.length,3);assert.equal(review.bounds.analyst,0);});
test('only transient failures and allowance blocks retry automatically on explicit refresh',()=>{for(const reason of ['analysis-unavailable','worker-expired'])assert(retryableResearchAttempt({status:'failed',reason}));assert(retryableResearchAttempt({status:'budget',reason:''}));for(const status of ['running','reviewed','partial','rejected'])assert.equal(retryableResearchAttempt({status,reason:''}),false);assert.equal(retryableResearchAttempt({status:'failed',reason:'analyst-evidence-rejected'}),false);assert(retryableResearchAttempt({status:'failed',reason:'analyst-evidence-rejected'},true));});
test('an unassessed source-expired remainder can run on a later explicit Refresh, rejected reviews cannot',()=>{
 const reason='monetary-inputs-not-ready: USD: source check due';
 assert(retryableResearchAttempt({status:'failed',reason}));
 assert(!retryableResearchAttempt({status:'rejected',reason}));
 assert(!retryableResearchAttempt({status:'failed',reason:'verifier-evidence-rejected'}));
});

test('manual batches recheck monetary before each reservation and retain a blocked remainder',async()=>{
 const ts=(await import('typescript')).default;
 const {rewriteModuleSpecifiers}=await import('../../scripts/server-module-loader.mjs');
 const {randomUUID}=await import('node:crypto');
 const source=ts.transpileModule(readFileSync('lib/research/pair-research.server.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText.replace(/import ['"]server-only['"];?/g,'');
 const stub=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
 const bind='const f=()=>globalThis.__pairBatchGate;';
 const modules={
  './daily-universe':`export {isDailyPairPaused,NZD_ANALYSIS_PAUSED} from ${JSON.stringify(moduleUrl(new URL('../../lib/research/daily-universe.ts',import.meta.url)))};`,
  '@/lib/database':bind+'export const query=(...a)=>f().query(...a);export const databaseTransaction=fn=>fn({query});',
  '@/lib/market/context.server.ts':'export const resolveTrackerContext=async()=>({});',
  '@/lib/market/context.server':'export const resolveTrackerContext=async()=>({});',
  './fundamental-budget.server':bind+'export const rankingBudget=()=>({});export const availableRankingBudget=async()=>{f().budgetReads++;return 250000;};',
  '@/data/fundamental-ai-config.json':'export default {enabled:true,model:"fixture",dailyUsd:.25,runUsd:.25};',
  './pair-research':bind+'export const PAIR_RESEARCH_VERSION="fixture",researchHash=x=>JSON.stringify(x),researchBounds=()=>({}),analystConfig=()=>({}),verifierConfig=()=>({});export const runPairAgents=async({packet})=>{f().calls++;return {accepted:packet.pairs.map(p=>({id:p.id}))};};',
  './pair-research-store.server':'export const readPairResearch=async()=>({});',
  './monetary-support.server':bind+'export const readMonetaryBoard=async()=>f().boards[Math.min(f().boardReads++,f().boards.length-1)];',
  './review-headroom':`export {monetaryHeadroomIssues,pairHeadroomIssues,reviewHeadroomMs} from ${JSON.stringify(moduleUrl(new URL('../../lib/research/review-headroom.ts',import.meta.url)))};`,
  './pair-packet.server':bind+'export const buildPairPacket=async()=>f().packet;',
  './pair-research-contract.server':'export const activeResearchContract=async()=>({hash:"fixture",methodologyHash:"fixture",prompts:{analyst:"fixture",verifier:"fixture"}});',
  './pair-research-queue':'export const researchEligibility=(p,ids)=>({ready:ids,blocked:[]}),retryableResearchAttempt=()=>false;export const affordableResearchBatch=(p,ids)=>({packet:{...p,pairs:p.pairs.filter(x=>x.id===ids[0])},bounds:{total:1}});',
  './pair-research-fingerprint':'export const pairDecisionFingerprint=(p,x)=>x.id,batchDecisionFingerprint=p=>p.pairs.map(x=>x.id).join(","),subsetPairPacket=(p,ids)=>({...p,pairs:p.pairs.filter(x=>ids.includes(x.id))});'
 };
 const code=rewriteModuleSpecifiers(source,spec=>{if(spec.startsWith('node:'))return spec;assert(spec in modules,'Unexpected dependency '+spec);return stub(modules[spec]);});
 const {runDailyPairResearch}=await import(stub(code));
 const saved={manual:process.env.RESEARCH_DAILY_MANUAL,key:process.env.OPENAI_API_KEY};
 process.env.RESEARCH_DAILY_MANUAL='1';process.env.OPENAI_API_KEY='fixture-no-transport';
 try{
  const far=new Date(Date.now()+86400000).toISOString(),near=new Date(Date.now()+1000).toISOString();
  for(const boards of [[{issues:[],review:{status:'current'}},{issues:['USD: source check due'],review:{status:'source-blocked'}}],[{issues:['USD: source check due'],review:{status:'source-blocked'}}],[{issues:[],review:{status:'inputs-changed'}}],[{issues:[],policyChecks:[{currency:'USD',validUntil:near}],review:{status:'current'}}],[{issues:[],review:{status:'current',validUntil:near}}]]){
   for(const b of boards){b.policyChecks??=[{currency:'USD',validUntil:far}];b.review.validUntil??=far;}
   const f={boards,boardReads:0,budgetReads:0,calls:0,blocked:[],packet:{contextId:randomUUID(),cutoff:new Date().toISOString(),pairs:[{id:'eur-usd'},{id:'usd-jpy'}],facts:['eur-usd','usd-jpy'].map(id=>({id:'price:'+id,data:{acquiredAt:new Date().toISOString()}})),previous:[]}};
   f.query=async(sql,args=[])=>{if(sql.startsWith('insert into fundamental_assessment_runs'))return {rows:[{id:randomUUID()}]};if(sql.startsWith('insert into daily_pair_research_runs')&&args[4]==='failed')f.blocked.push({reason:args[5],pairs:args[6].pairs.map(p=>p.id)});return {rows:[]};};
   globalThis.__pairBatchGate=f;
   const result=await runDailyPairResearch();
   assert.equal(f.calls,boards.length===2?1:0);assert.equal(f.budgetReads,f.calls,'Blocked batch must not read/reserve the spend allowance');assert.equal(result.remaining,2-f.calls);assert.match(result.reason,/monetary-inputs-not-ready/);assert.deepEqual(f.blocked[0].pairs,f.calls?['usd-jpy']:['eur-usd','usd-jpy']);
  }
 }finally{for(const [key,value]of [['RESEARCH_DAILY_MANUAL',saved.manual],['OPENAI_API_KEY',saved.key]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}delete globalThis.__pairBatchGate;}
});
test('headroom follows two 90s calls per possible batch plus publication, without extending freshness',()=>{
 const now=Date.parse('2026-10-26T09:58:20Z'),until=now+reviewHeadroomMs(14,true);
 assert.equal(reviewHeadroomMs(14,true),46.5*60000);
 const b={issues:[],policyChecks:[{currency:'USD',validUntil:'2026-10-26T09:58:39Z'}],review:{status:'current',validUntil:'2026-10-27T09:00:00Z'}};
 assert.match(monetaryHeadroomIssues(b,until,true)[0],/USD: policy check expires/);
 b.policyChecks[0].validUntil='2026-10-27T09:58:20Z';assert.deepEqual(monetaryHeadroomIssues(b,until,true),[]);
 const p=pairFixture();p.facts.find(f=>f.kind==='price').data.acquiredAt=new Date(now-56*60000).toISOString();
 assert.match(pairHeadroomIssues(p,['gbp-usd'],now+reviewHeadroomMs(1))[0],/native price expires/);
 p.facts.find(f=>f.kind==='price').data.acquiredAt=new Date(now).toISOString();
 for(const f of p.facts.filter(f=>f.kind==='macro'))f.data.validUntil=new Date(now+86400000).toISOString();
 assert.deepEqual(pairHeadroomIssues(p,['gbp-usd'],now+reviewHeadroomMs(1)),[]);
 p.facts.find(f=>f.kind==='macro').data.validUntil=new Date(now+60000).toISOString();
 assert.match(pairHeadroomIssues(p,['gbp-usd'],now+reviewHeadroomMs(1))[0],/macro:.* expires/);
});
