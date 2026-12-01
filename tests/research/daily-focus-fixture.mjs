import {readFile} from 'node:fs/promises';import {moduleUrl,sourceUrl} from './runtime.mjs';
export const load=f=>import(moduleUrl(sourceUrl(f))),core=await load('lib/research/daily-ai.ts'),model=await load('lib/research/daily-ai-model.ts'),language=await load('lib/research/daily-ai-language.ts'),scope=(await load('lib/fx-tracker/daily-scope.ts')).DAILY_INSTRUMENT_IDS;
export const saved=JSON.parse(await readFile('backups/daily-ai-sol-20261113/control-result.json')),state=saved.state,provider=JSON.parse(await readFile('backups/daily-ai-sol-20261113/control-response.json'))[0].payload.value,raw=JSON.parse(provider.output.flatMap(o=>o.content??[]).find(c=>c.type==='output_text').text);
// Generic focus tests use valid Long cases to isolate focus admission from the newly agreed Short-room policy.
export const five=['usd-jpy','usd-chf','usd-cad','eur-chf','eur-nzd'];
export function focus(ids=five){const out=structuredClone(raw);out.highlights=[...ids];for(const[id,e]of Object.entries(out.instruments)){if([...five,'usd-pln'].includes(id))e.disposition='interesting';e.change.status=state.previous.instruments.some(p=>p.instrumentId===id)?'revised':'first';}return out;}
export const accept=(out=focus(),snapshot=state.snapshot,previous=state.previous)=>core.acceptDailyAiResult(out,snapshot,previous);
export function normalized(out,a,snapshot=state.snapshot){return core.dailyAiHighlightNormalization(out,a.result,snapshot,a.scenarioIssues);}
export const mockResponse=out=>new Response(JSON.stringify({id:'resp_focus_mock',model:'gpt-6.1-sol',status:'completed',service_tier:'default',usage:{input_tokens:1000,output_tokens:100,input_tokens_details:{cached_tokens:200,cache_write_tokens:300}},output:[{content:[{type:'output_text',text:JSON.stringify(out)}]}]}));
