import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import ts from 'typescript';
import {rewriteModuleSpecifiers} from '../../scripts/server-module-loader.mjs';
const dataUrl=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
// Exercise the actual client effects with transport/timer/hook boundaries only;
// child UI components are not mounted and no browser/provider is involved.
function component(name){let code=ts.transpileModule(readFileSync(new URL('../../components/'+name+'.tsx',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 code=rewriteModuleSpecifiers(code,spec=>spec==='react'?dataUrl('export const useEffect=(...a)=>globalThis.__macroHooks.useEffect(...a);export const useState=(...a)=>globalThis.__macroHooks.useState(...a);export const useMemo=f=>f();export const useRef=v=>({current:v});'):spec==='react/jsx-runtime'?dataUrl('export const jsx=()=>null;export const jsxs=()=>null;export const Fragment="fragment";'):spec.includes('LanguageProvider')?dataUrl("export const useLanguage=()=>({t:s=>s,locale:'en'});"):spec.endsWith('/calendar/view')?dataUrl("export const calendarRange=()=>({from:'2026-10-01',to:'2026-11-01'});export const CALENDAR_ZONE='Europe/Warsaw';export const calendarDayClosed=()=>true;export const impactLevel=()=>1;export const localDay=s=>s;"):spec.endsWith('/calendar/schedule')?dataUrl('export const hasCurrentSchedule=()=>true;'):spec.endsWith('/news/editorial')?dataUrl('export const isNewsInPeriod=()=>true;export const formatNewsDate=s=>s;'):spec.endsWith('/data/countries')?dataUrl('export const countries=[];'):dataUrl('export default ()=>null;'));
 return import(dataUrl(code));}
const calendar=(await component('EconomicCalendar')).default,tape=(await component('GlobalRiskTape')).default;
for(const name of ['calendar','news'])test(name+' reuses server snapshot at mount and keeps saved-data polling',async()=>{
 const originalFetch=globalThis.fetch,originalWindow=globalThis.window,originalTimeout=globalThis.setTimeout,originalClear=globalThis.clearTimeout;
 const events=[],timers=[],effects=[];let refreshed=false;
 const initial=name==='calendar'?{asOf:'2026-10-25T12:00:00Z',events:[],coverage:{},hasMore:false}:{generatedAt:'2026-10-25T12:00:00Z',events:[]};
 const fn=name==='calendar'?calendar:tape,path=name==='calendar'?'/api/calendar':'/api/risk-signals';
 globalThis.__macroHooks={useEffect:f=>effects.push(f),useState:v=>[refreshed&&v===0?1:v,()=>{}]};
 globalThis.fetch=async url=>{events.push(url);return {ok:true,json:async()=>url.endsWith('/refresh')?{status:'idle'}:initial};};
 globalThis.window={setInterval:f=>(timers.push(f),timers.length),clearInterval(){}};globalThis.setTimeout=f=>(timers.push(f),timers.length);globalThis.clearTimeout=()=>{};
 const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};let cleanup=[];
 try{
  fn({initial,embedded:true});cleanup=effects.map(f=>f()).filter(Boolean);await flush();assert(!events.includes(path),'Initial server snapshot must not be fetched twice');
  assert.equal(timers.length,1);await timers[0]();await flush();assert.equal(events.filter(x=>x===path).length,1,'Existing read poll must still fetch saved data');cleanup.forEach(f=>f());
  events.length=0;effects.length=0;timers.length=0;refreshed=true;fn({initial,embedded:true});cleanup=effects.map(f=>f()).filter(Boolean);await flush();if(name==='calendar')assert(events.includes(path),'Existing calendar completion still reads saved results');else assert(!events.includes(path),'News has no standalone completion trigger');cleanup.forEach(f=>f());
  events.length=0;effects.length=0;timers.length=0;refreshed=false;fn({embedded:true});cleanup=effects.map(f=>f()).filter(Boolean);await flush();assert(events.includes(path),'Without server data the initial saved-data read is still required');
 }finally{cleanup.forEach(f=>f());globalThis.fetch=originalFetch;globalThis.window=originalWindow;globalThis.setTimeout=originalTimeout;globalThis.clearTimeout=originalClear;delete globalThis.__macroHooks;}
});
