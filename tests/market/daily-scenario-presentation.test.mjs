import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {moduleUrl,rewriteModuleSpecifiers} from '../../scripts/server-module-loader.mjs';
import {scenarioInputs} from './fixtures/daily-scenario.mjs';
import {syntheticScenario} from './fixtures/daily-scenario-pilot.mjs';
const require=createRequire(import.meta.url),url=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
let locale='en';globalThis.__scenarioPresentationLocale=()=>locale;
const file=new URL('../../components/DailyScenarioPilot.tsx',import.meta.url);
let code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
code=rewriteModuleSpecifiers(code,spec=>spec.endsWith('.module.css')?url('export default new Proxy({}, {get:(_,key)=>String(key)});'):spec.includes('LanguageProvider')?url('export const useLanguage=()=>({locale:globalThis.__scenarioPresentationLocale()});'):spec.startsWith('@/')?moduleUrl(new URL('../../'+spec.slice(2)+'.ts',import.meta.url)):pathToFileURL(require.resolve(spec)).href);
const {default:Pilot,ScenarioAnalysisDetails:History}=await import(url(code));
const context=await import(moduleUrl(new URL('../../lib/research/daily-scenario-context.ts',import.meta.url))),packetApi=await import(moduleUrl(new URL('../../lib/research/daily-scenario-packet.ts',import.meta.url))),model=await import(moduleUrl(new URL('../../lib/research/daily-scenario-model-input.ts',import.meta.url))),status=await import(moduleUrl(new URL('../../lib/research/daily-scenario-status.ts',import.meta.url)));
const observation=await import(moduleUrl(new URL('../../lib/research/daily-scenario-presentation.ts',import.meta.url)));
const current=JSON.parse(readFileSync(new URL('./fixtures/daily-scenario-owner-results-2026-10-30.json',import.meta.url),'utf8')).rows;
const earlier=JSON.parse(readFileSync(new URL('./fixtures/daily-scenario-refresh-2026-10-29.json',import.meta.url),'utf8')).rows;
const main=p=>renderToStaticMarkup(React.createElement(Pilot,{packet:{retainedResult:{valid:true,issues:[]},...p}}));
function fixture(outcome='scenario'){
 const packet=packetApi.buildScenarioPacket(scenarioInputs(context)),input=model.scenarioModelInput(packet).input,c=syntheticScenario(packet,input);c.outcome=outcome;c.skipBasis=outcome==='skip'?'zones':'none';if(outcome==='skip'){c.zones=[];c.scenario.ru='Подходящей зоны наблюдения в этом срезе нет';c.scenario.en='No suitable observation zone is supplied in this snapshot';}
 const attempt={source:'openai',pair:packet.pair,version:status.SCENARIO_RESULT_VERSION,status:'verified-'+outcome,packetHash:'fixture-input',reviewHash:'fixture-review',sample:'historical',cutoff:packet.cutoff,candidate:c,verdict:{decision:'accept',errors:[]},zoneValues:input.zones.map(z=>({id:z.id,...z.data}))};
 return {...packet,sample:'historical',pilot:{attempt,accepted:attempt,stale:false}};
}
test('synthetic or older-contract accepted artifacts never appear as real normal-view analysis',()=>{
 locale='en';for(const change of [p=>{p.pilot.accepted.source='fixture';},p=>{p.pilot.accepted.version='older-contract';},p=>{p.pilot.accepted.verdict.decision='reject';}]){const p=fixture();change(p);p.pilot.attempt.status='blocked';const html=renderToStaticMarkup(React.createElement(Pilot,{packet:p}));assert(!html.includes('data-pilot-result'));assert(!html.includes(p.pilot.accepted.candidate.scenario.en));}
});
test('saved host-only readiness never hides outdated inputs or impersonates the latest skipped Refresh',()=>{
 for(const lang of ['en','ru']){
  locale=lang;const p=fixture(),oldCutoff=p.cutoff;p.pilot.accepted=undefined;p.pilot.attempt.status='rejected';p.pilot.attempt.cutoff=oldCutoff;p.pilot.attempt.verdict=undefined;p.pilot.stale=true;p.cutoff='2026-10-29T22:38:06.773Z';
  p.reevaluation={version:status.SCENARIO_RESULT_VERSION,accepted:false,results:[{id:'latest:'+p.pair,readyForVerifier:true,issues:[]}]};p.latestRefresh={jobId:'new-refresh',finishedAt:'2026-10-29T22:38:06.773Z',scenario:{status:'skipped'}};
  const before=JSON.stringify(p),html=renderToStaticMarkup(React.createElement(History,{packet:p}));assert(html.includes('data-scenario-stale'));assert(html.includes('data-scenario-refresh="skipped"'));assert(!html.includes('data-pilot-result'));assert(html.includes(lang==='en'?'Saved response:':'Сохранённый ответ:'));assert(html.includes(lang==='en'?'scenario skipped':'scenario пропущен'));assert(html.includes(lang==='en'?'Analysis cutoff':'Срез анализа'));assert.equal(JSON.stringify(p),before);
 }
});
test('separate saved-input analysis retains the skipped Refresh label while showing its real verdict',()=>{
 locale='en';const p=fixture();p.latestRefresh={jobId:'source-refresh',finishedAt:p.cutoff,scenario:{status:'skipped'}};p.analysisOriginJobId='source-refresh';
 const html=renderToStaticMarkup(React.createElement(History,{packet:p}));assert(html.includes('scenario skipped'));assert(html.includes('Separate analysis of these saved inputs'));assert(html.includes('data-pilot-result'));assert(html.includes('Verified'));
 p.latestRefresh.scenario={status:'complete'};const executed=renderToStaticMarkup(React.createElement(History,{packet:p}));assert(executed.includes('scenario executed'));assert(!executed.includes('scenario skipped'));
});
test('invalid verifier evidence is a checking error, never an analyst rejection or a market Skip',()=>{
 locale='en';const p=fixture();delete p.pilot.accepted;Object.assign(p.pilot.attempt,{status:'error',stage:'verifier',reason:['Invalid verifier response: verifier fact: unsupported number 1.11621'],verdict:{decision:'reject',errors:[]}});
 const html=renderToStaticMarkup(React.createElement(History,{packet:p}));assert(html.includes('Verifier response invalid'));assert(!html.includes('Analysis rejected: value'));assert(!html.includes('Verifier rejected the analysis'));assert(!html.includes('data-pilot-result'));
});
test('real saved Short, Sideways and Long derive from H4; a labelled opposing-D1 projection cannot veto Long',()=>{
 locale='en';const eur=current.find(p=>p.pair==='eur-usd'),gbp=current.find(p=>p.pair==='gbp-usd'),old=earlier.find(r=>r.packet.pair==='gbp-usd');
 const long={...old.packet,displayInput:old.input,pilot:{attempt:old.attempt,accepted:old.attempt,stale:false}};
 assert.equal(old.attempt.candidate.D1,'mixed');assert.equal(old.attempt.candidate.H4,'up');const opposed=structuredClone(long);opposed.pilot.accepted.candidate.D1='down';opposed.displayInput.facts.find(f=>f.id==='structure:D1').data.state='down';assert(main(opposed).includes('data-observation-signal="Long"')); // Explicit synthetic projection, not a saved model verdict.
 for(const [p,signal]of [[eur,'Short'],[gbp,'Sideways'],[long,'Long']]){const html=main(p);assert(html.includes('data-observation-signal="'+signal+'"'),html);assert(!html.includes('D1 ↓'));assert(!html.includes('Verified'));assert(!html.includes('outdated'));assert(!html.includes('data-pilot-result'));assert(!html.includes(p.pilot.accepted.candidate.scenario.en));assert(!html.includes(p.pilot.accepted.candidate.factor.en));}
 assert(main(gbp).includes('Bullish FVG'));assert(!main(gbp).includes('Range'));assert(main(eur).includes('Swing high'));assert(!eur.pilot.accepted.candidate.zones.length,'EUR analyst selected none; existing host zones still show');
});
test('missing acceptance, damaged binding or insufficient H4 stay unavailable',()=>{
 locale='en';for(const mutate of [p=>{p.retainedResult={valid:false,issues:['Accepted input hash mismatch']};},p=>{p.displayInput.timeframes.H4.usable=false;},p=>{p.pilot.accepted.candidate.H4='insufficient';},p=>{delete p.pilot.accepted;}]){const p=structuredClone(current[0]);mutate(p);const html=main(p);assert(html.includes('data-observation-signal="unavailable"'));assert(html.includes('Analysis unavailable'));assert(!html.includes('data-observation-signal="Sideways"'));assert(!html.includes('Copy '));}
});
test('display and copy round all pairs to at most 3 decimals, retain narrow-zone shape and exact source values',()=>{
 for(const [n,text]of [[1.12308,'1.123'],[158.06397,'158.064'],[1.33,'1.33'],[1,'1']])assert.equal(observation.scenarioLevel(n),text);
 const range=observation.scenarioLevelBounds(1.33311,1.33349);assert.deepEqual(range,{text:'1.333–1.333',collapsed:true});
 const p=structuredClone(current.find(p=>p.pair==='gbp-usd')),z=p.displayInput.zones.find(z=>z.data.kind==='fvg-up');z.data.low=1.33311;z.data.high=1.33349;const before=JSON.stringify(p),html=main(p);assert(html.includes('1.333–1.333'));assert(html.includes('Bounds coincide after rounding'));assert(html.includes('Copy H4 · Bullish FVG 1.333–1.333'));assert.equal(JSON.stringify(p),before);
});
test('no supplied zones show an honest empty state; Refresh time stays distinct from original analysis cutoff in RU/EN',()=>{
 const p=structuredClone(current.find(p=>p.pair==='gbp-usd'));p.displayInput.zones=[];p.displayInput.timeframes.H4.swings=[];p.latestRefresh.finishedAt='2026-10-29T23:50:00Z';
 locale='en';let html=main(p);assert(html.includes('No observation zones saved'));assert(html.includes('Last Refresh'));assert(html.includes('00:50'));assert(html.includes('Europe/Warsaw'));assert(!html.includes('Analysis cutoff'));assert(!html.includes('Range'));
 locale='ru';html=main(p);assert(html.includes('Зоны наблюдения не сохранены'));assert(html.includes('Последний Refresh'));assert.equal(p.pilot.accepted.cutoff,'2026-10-29T22:38:06.773Z');
});

test('real saved EUR/GBP remain displayed after H4 expiry and a later error, with no stale badge or new cutoff claim',()=>{
 for(const lang of ['ru','en'])for(const original of current.filter(p=>['eur-usd','gbp-usd'].includes(p.pair))){
  locale=lang;const p=structuredClone(original),signal=p.pair==='eur-usd'?'Short':'Sideways',before=main(p);
  p.pilot.stale=true;p.pilot.staleReasons=['H4: inputs expire before completion'];
  p.pilot.attempt={...p.pilot.attempt,status:'error',requestId:'later-failed-request',cutoff:'2026-10-30T04:30:00Z',reason:['Verifier transport failed']};
  p.latestRefresh.finishedAt='2026-10-30T04:30:00Z';const html=main(p);
  assert(html.includes('data-observation-signal="'+signal+'"'));assert(!html.includes('outdated'));assert(!html.includes('stale'));assert(!html.includes('Verifier transport failed'));assert(html.includes('05:30'));assert.equal(p.pilot.accepted.cutoff,original.pilot.accepted.cutoff);
  const zones=html.match(/<ul.*?<\/ul>/s)?.[0];assert.equal(zones,before.match(/<ul.*?<\/ul>/s)?.[0]);
  assert(renderToStaticMarkup(React.createElement(History,{packet:p})).includes(original.pilot.accepted.cutoff.slice(8,10)));
 }
});
test('a subsequent real accepted GBP replaces the earlier accepted Long with its own Sideways packet, not the latest failed packet',()=>{
 locale='en';const old=earlier.find(r=>r.packet.pair==='gbp-usd'),next=current.find(p=>p.pair==='gbp-usd');
 const p={...old.packet,displayInput:old.input,pilot:{accepted:old.attempt,attempt:old.attempt,stale:true}};
 assert(main(p).includes('data-observation-signal="Long"'));
 const replaced=main({...next,pilot:{...next.pilot,stale:true}});assert(replaced.includes('data-observation-signal="Sideways"'));assert(!replaced.includes('data-observation-signal="Long"'));
 assert.equal(observation.ownerObservation(next.pilot,next.displayInput).signal,null,'missing integrity proof fails closed');
});
