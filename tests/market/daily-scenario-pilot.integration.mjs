import '../_support/database-test.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {scenarioTransport} from './fixtures/daily-scenario-pilot.mjs';
const directory='/tmp/research-scenario-private',info=JSON.parse(await readFile(directory+'/preview-location.json','utf8'));
assert.equal(info.origin,'http://127.0.0.1:3196');assert.match(info.schema,/^market_http_[a-f0-9]{32}$/);
const target=new URL(process.env.TEST_DATABASE_URL);target.searchParams.set('options','-c search_path='+info.schema+',public');target.search=target.search.replaceAll('+','%20');process.env.DATABASE_URL=target.href;
const db=new pg.Pool({connectionString:target.href});
const identity=(await db.query('select current_database() db,current_user role,current_schema() schema')).rows[0];assert.deepEqual(identity,{db:'research_test',role:'research_test_runner',schema:info.schema});
const actualFetch=globalThis.fetch;globalThis.fetch=(url,...args)=>{if(new URL(String(url)).origin!==info.origin)throw Error('Test external HTTP denied');return actualFetch(url,...args);};
const api=await import(moduleUrl(new URL('../../lib/research/daily-scenario-pilot.ts',import.meta.url)));
const {scenarioStore}=await import(moduleUrl(new URL('../../lib/research/daily-scenario-store.server.ts',import.meta.url)));
const {rankingBudget,availableRankingBudget}=await import(moduleUrl(new URL('../../lib/research/fundamental-budget.server.ts',import.meta.url)));
const read=async pair=>JSON.parse(await readFile(directory+'/'+pair+'.historical.json','utf8'));
const packets=await Promise.all(['eur-usd','usd-jpy'].map(read)),prompts=await api.readScenarioPrompts(),config={...api.SCENARIO_MODEL_PROPOSAL,enabled:true,dailyUsd:1,runUsd:1};
const nonce=randomUUID();
const makeStore=tag=>{const value=scenarioStore((sql,values=[])=>db.query(sql,values.map(v=>typeof v==='string'&&(v.startsWith('daily-scenario:request:')||v.startsWith('daily-scenario:lock:'))?v+':fixture:'+nonce+':'+tag:v))),create=value.createRun;value.createRun=(binding,cutoff,universe)=>create({binding,testFixture:nonce+':'+tag},cutoff,universe);return value;};
const store=makeStore('main'),originalCreate=store.createRun;
// Fresh fixture run IDs preserve past test ledgers without clearing them. The
// model sees the exact input/prompts, never the test-only namespace.
store.createRun=(binding,cutoff,universe)=>originalCreate({binding,testFixture:randomUUID()},cutoff,universe);
const baseline=(await db.query("select md5(payload::text) hash from fx_tracker_cache where key='daily:manual:display'")).rows[0].hash;
const publicBefore=Number((await db.query('select count(*) n from fundamental_ranking_publications')).rows[0].n);
const makeArgs=(ps,extra={})=>({manual:{requestId:randomUUID()},packets:ps,sample:'historical',prompts,config,key:'sk-fixture-only',source:'fixture',store:makeStore(randomUUID()),budget:runId=>rankingBudget(runId,config,{maxMicrousd:1000000,economies:ps.map(p=>p.pair)}),...extra});
let count=0;const firstStates=[];const checks=[];
try{
 for(const packet of packets){
  const transport=scenarioTransport(packet,{onCall:()=>count++});
  const result=await api.runScenarioPilot(makeArgs([packet],{store:{...makeStore('first'),load:async()=>null},transport}));assert.equal(result[0].attempt.status,'verified-scenario',JSON.stringify(result[0].attempt.reason));firstStates.push(result[0]);
 }
 assert.equal(count,4);checks.push('exact historical packets → existing OpenAI client with stub transport → host checks → separate verifier → existing immutable response/budget tables + JSONB owner state');
 const manualBefore=process.env.RESEARCH_DAILY_MANUAL;process.env.RESEARCH_DAILY_MANUAL='1';
 const standing=await availableRankingBudget(config),explicit=await availableRankingBudget(config,{maxMicrousd:1000000,economies:['eur-usd']});assert.equal(explicit-standing,750000,'Approved one-run preflight must match its writer, without changing standing manual cap');if(manualBefore===undefined)delete process.env.RESEARCH_DAILY_MANUAL;else process.env.RESEARCH_DAILY_MANUAL=manualBefore;checks.push('standing manual daily cap retained; explicit one-run read preflight matches authoritative reservation ceiling');
 const beforeMirror=await Promise.all(['eur-usd','usd-jpy'].map(p=>readFile(directory+'/pilot-historical-'+p+'.json','utf8')));
 const beforeReplay=count;await api.runScenarioPilot(makeArgs([packets[0]],{manual:undefined,transport:scenarioTransport(packets[0],{onCall:()=>count++})}));assert.equal(count,beforeReplay);
 const cases=[
  {name:'invented level',status:'rejected',mutateAnalyst:c=>{c.scenario.en+=' Price reaches 2.50.';return c;}},
  {name:'wrong structure',status:'rejected',mutateAnalyst:c=>{c.D1=c.D1==='up'?'down':'up';return c;}},
  {name:'foreign fact',status:'rejected',mutateAnalyst:c=>{c.scenario.factIds.push('macro:CHF:policy-rate');return c;}},
  {name:'news causality',status:'rejected',news:true,mutateAnalyst:c=>{c.factor={ru:'Новость вызвала падение.',en:'The news caused a decline.',factIds:['news:0']};return c;},mutateVerifier:()=>({decision:'reject',errors:[{section:'factor',ru:'Причинная связь не подтверждена.',en:'Causality is not established.',factIds:['news:0'],zoneIds:[]}]})},
  {name:'verifier rejects',status:'rejected',mutateVerifier:v=>({...v,decision:'reject',errors:[{section:'scenario',ru:'Факт не подтверждён.',en:'The fact is unsupported.',factIds:['structure:D1'],zoneIds:[]}]})},
  {name:'budget blocked',status:'blocked',remainingBudget:async()=>0},
 ];
 for(const [caseIndex,item] of cases.entries()){const packet=structuredClone(packets[0]);packet.price.price+=.00001*(caseIndex+1);packet.limitations.push('Synthetic test case: '+item.name);
  if(item.news)packet.news.items=[{id:'fixture-policy',revisionId:'fixture-policy',title:'Synthetic policy report',excerpt:'No rate change.',publishedAt:packet.cutoff,knownAt:packet.cutoff,eventDay:'2026-10-28',sourceIds:[],sources:[],currencies:['USD'],relevance:[{asset:'USD',reason:'Synthetic official policy channel'}],basis:'official-policy',eventIdentity:'document-only',continuation:null}];
  const calls=[];const result=await api.runScenarioPilot(makeArgs([packet],{transport:scenarioTransport(packet,{...item,onCall:role=>calls.push(role)}),remainingBudget:item.remainingBudget}));assert.equal(result[0].attempt.status,item.status,item.name+': '+JSON.stringify(result[0].attempt.reason));
  assert.equal(calls.length,item.status==='blocked'?0:item.mutateVerifier?2:1);assert.deepEqual(result[0].accepted,firstStates[0].accepted,'Failure replaced saved accepted result');checks.push(item.name+' retained with no automatic retry');
 }
 for(const [ru,en,accept]of [
  ['Зона над ценой — ориентир сохранности нисходящей структуры','The zone above price is a reference for the down structure',true],
  ['Текущее положение цены установить невозможно','Current price location cannot be established',true],
  ['Текущая цена выше зоны','Current price is below the zone',false],
  ['Если рост продолжится, он может продолжиться','If growth continues, it may continue',false]]){
  const packet=structuredClone(packets[0]),roles=[];
  const result=await api.runScenarioPilot(makeArgs([packet],{store:{...makeStore(randomUUID()),load:async()=>null},transport:scenarioTransport(packet,{onCall:role=>roles.push(role),mutateAnalyst:c=>({...c,scenario:{...c.scenario,ru,en},zones:c.zones.map(z=>({...z,ru:'Ориентир верхней структуры',en:'Upper structure reference'}))}),mutateVerifier:()=>accept?{decision:'accept',errors:[]}:{decision:'reject',errors:[{section:'scenario',ru:'Смысл расходится либо вывод бессодержателен',en:'Meaning differs or the conclusion is uninformative',factIds:['structure:D1','price'],zoneIds:[]}]}})}));
  assert.deepEqual(roles,['analyst','verifier']);assert.equal(result[0].attempt.status,accept?'verified-scenario':'rejected');assert.equal(!!result[0].accepted,accept);const persisted=await makeStore('read').load(packet.pair,'historical');assert.equal(persisted.attempt.status,result[0].attempt.status);
 }
 checks.push('varied short labels, denials, RU/EN contradictions and circular prose all reach separate stub verifier; accept/reject persists without regex semantic veto or retry');
 const compatible=structuredClone(firstStates[0]);compatible.attempt.source='openai';const resumeStore={...makeStore('continuation'),load:async()=>compatible},resumeRoles=[];
 const resumed=await api.runScenarioPilot(makeArgs([packets[0]],{store:resumeStore,manual:{requestId:randomUUID(),mode:'verifier-only'},transport:scenarioTransport(packets[0],{onCall:r=>resumeRoles.push(r)})}));assert.deepEqual(resumeRoles,['verifier']);assert.equal(resumed[0].attempt.status,'verified-scenario');assert.equal(resumed[0].attempt.originRunId,compatible.attempt.runId);checks.push('compatible saved analyst resumes at verifier only; original raw response and source input binding are retained');
 const partial=structuredClone(packets[0]);partial.timeframes.H4.status='historical-or-insufficient';partial.limitations.push('Synthetic unavailable H4');
 const limited=await api.runScenarioPilot(makeArgs([partial],{store:{...makeStore('partial'),load:async()=>null},transport:scenarioTransport(partial)}));assert.equal(limited[0].attempt.status,'verified-scenario');assert.equal(limited[0].accepted.candidate.H4,'unavailable');checks.push('D1-only assessment passes; old H4 never becomes a new scenario');
 const noZones=structuredClone(packets[0]);for(const tf of Object.values(noZones.timeframes))tf.zones=[];let skipRoles=[];
 const skipped=await api.runScenarioPilot(makeArgs([noZones],{store:{...makeStore('skip'),load:async()=>null},transport:scenarioTransport(noZones,{onCall:role=>skipRoles.push(role),mutateAnalyst:c=>({...c,outcome:'skip',skipBasis:'zones',zones:[],scenario:{...c.scenario,ru:'Структура направлена, но подходящих проверенных зон нет.',en:'Structure is directional, but no suitable verified zones are available.'}})})}));assert.equal(skipped[0].attempt.status,'verified-skip');assert.equal(skipped[0].accepted.candidate.D1,'down');assert.deepEqual(skipRoles,['analyst','verifier']);checks.push('directional structure and verified market Skip remain separate after both roles and persistence');
 const unavailable=structuredClone(packets[0]);for(const tf of Object.values(unavailable.timeframes))tf.status='historical-or-insufficient';let blockedCalls=0;const inputBlocked=await api.runScenarioPilot(makeArgs([unavailable],{transport:scenarioTransport(unavailable,{onCall:()=>blockedCalls++})}));assert.equal(inputBlocked[0].attempt.status,'input-blocked');assert.equal(blockedCalls,0);checks.push('missing TF data is input-blocked, not market Skip and no paid role');
 const expiring=structuredClone(packets[0]);expiring.limitations.push('Synthetic expiry');let now=new Date(expiring.cutoff),roles=[];
 const expired=await api.runScenarioPilot(makeArgs([expiring],{store:{...makeStore('expiry'),load:async()=>null},sample:'current',now:()=>now,transport:scenarioTransport(expiring,{onCall:role=>{roles.push(role);now=new Date(Date.parse(expiring.cutoff)+3600000);}})}));assert.equal(expired[0].attempt.status,'input-blocked');assert.deepEqual(roles,['analyst']);checks.push('expiry between roles stops verifier/publication');
 const concurrentStore={...makeStore('concurrent'),load:async()=>null};let concurrentCalls=0;
 const concurrentArgs=makeArgs([packets[1]],{store:concurrentStore,transport:scenarioTransport(packets[1],{onCall:()=>concurrentCalls++})});
 const concurrent=await Promise.all([api.runScenarioPilot(concurrentArgs),api.runScenarioPilot(concurrentArgs)]);assert.equal(concurrentCalls,2);assert.equal(concurrent.flat().filter(s=>s.attempt.status==='verified-scenario').length,1);
 const changed=structuredClone(packets[1]);changed.price.price+=.02;await assert.rejects(api.runScenarioPilot({...concurrentArgs,packets:[changed]}),/bound to different/);assert.equal(concurrentCalls,2);
 const repeated=await api.runScenarioPilot({...concurrentArgs,store:{...concurrentStore,load:makeStore('concurrent').load},manual:{requestId:randomUUID()},packets:[changed]});assert.equal(repeated[0].attempt.status,'verified-scenario');assert.equal(concurrentCalls,4);assert(repeated[0].history.length>=1);assert.equal(repeated[0].history.at(-1).requestId,concurrentArgs.manual.requestId);checks.push('atomic request receipts and pair lease reject concurrent duplicates; new explicit same-day request is allowed with new ledger/history');
 const ordered=scenarioStore((sql,values=[])=>db.query(sql,values.map(v=>typeof v==='string'&&v.startsWith('daily-scenario:pilot:')?v+':fixture:'+nonce+':ordering':v)));
 const newer=structuredClone(firstStates[0]);newer.attempt.day='2026-10-29';await ordered.save(newer);const older=structuredClone(newer);older.attempt.day='2026-10-28';await ordered.save(older);assert.equal((await ordered.load('eur-usd','historical')).attempt.day,'2026-10-29');
 const requests=makeStore('request-lock'),r1=randomUUID(),r2=randomUUID();assert.equal(await requests.claimRequest('eur-usd',r1,'one'), 'claimed');assert.equal(await requests.claimRequest('eur-usd',r1,'one'),'duplicate');assert.equal(await requests.claimRequest('eur-usd',r2,'two'),'busy');assert(await requests.ownsRequest('eur-usd',r1));const ended=structuredClone(firstStates[0]);Object.assign(ended.attempt,{requestId:r1,requestHash:'one'});await requests.finishRequest(ended);assert(!await requests.ownsRequest('eur-usd',r1));assert.equal((await requests.loadRequest('eur-usd',r1)).attempt.requestId,r1);assert.equal(await requests.claimRequest('eur-usd',randomUUID(),'three'),'claimed');checks.push('request receipt persists result/history while a finished pair lease releases subsequent manual attempts');

 // Fixture state stays in test DB; the delivered private mirrors remain real rejected originals.
 for(const state of firstStates)await store.save(state);
 const session=JSON.parse(await readFile(info.work+'/browser-session.json','utf8'));
 const guest=await fetch(info.origin+'/api/daily-scenario/eur-usd?sample=historical');assert.equal(guest.status,403);
 const responseCount=Number((await db.query('select count(*) n from fundamental_agent_responses')).rows[0].n);
 for(let i=0;i<3;i++){const r=await fetch(info.origin+'/api/daily-scenario/usd-jpy?sample=historical',{headers:{cookie:session.cookie}});assert.equal(r.status,200);const value=await r.json();assert.equal(value.pilot.attempt.source,'openai');assert.equal(value.pilot.attempt.status,'analyst-rejected');assert(!value.pilot.accepted);assert.equal(value.pilot.attempt.roles.length,1);assert.equal(value.preparation.prompts.analyst,prompts.analyst);assert.equal(value.preparation.version,'daily-scenario-review-v5-grounded');}
 assert.equal(Number((await db.query('select count(*) n from fundamental_agent_responses')).rows[0].n),responseCount);
 assert.equal((await db.query("select md5(payload::text) hash from fx_tracker_cache where key='daily:manual:display'")).rows[0].hash,baseline);
 assert.equal(Number((await db.query('select count(*) n from fundamental_ranking_publications')).rows[0].n),publicBefore);
 assert.deepEqual(await Promise.all(['eur-usd','usd-jpy'].map(p=>readFile(directory+'/pilot-historical-'+p+'.json','utf8'))),beforeMirror,'Real original mirror was changed by fixtures');
 checks.push('owner-only HTTP reads saved fixture result + retained rejected original; guest403; repeated reads create no responses; original Daily/publication payload unchanged');
 console.log(JSON.stringify({testInstance:identity,origin:info.origin,checks,realProviders:0,realAI:0,workingWrites:0}));
}finally{globalThis.fetch=actualFetch;await db.end();await globalThis.macroPool?.end();}
