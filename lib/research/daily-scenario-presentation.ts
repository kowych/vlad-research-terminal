import type {ScenarioPilotState} from './daily-scenario-pilot';
import type {ScenarioModelInput} from './daily-scenario-model-input';
import {SCENARIO_RESULT_VERSION} from './daily-scenario-status';
// A later failed attempt cannot erase a genuinely verified, retained result.
// Freshness remains a diagnostic; it does not revoke a saved acceptance.
export function visibleScenario(state?:ScenarioPilotState|null){
 const a=state?.accepted;
 return a?.source==='openai'&&a.version===SCENARIO_RESULT_VERSION&&a.verdict?.decision==='accept'&&!a.verdict.errors.length&&['verified-scenario','verified-skip'].includes(a.status)&&a.candidate&&a.candidate.pair===a.pair&&a.candidate.cutoff===a.cutoff?a:null;
}
export const scenarioNumber=(n:number)=>n.toLocaleString('en-GB',{useGrouping:false,maximumSignificantDigits:15});
// Trading-facing display/copy only. Original evidence and diagnostics stay exact.
export const scenarioLevel=(n:number)=>n.toLocaleString('en-GB',{useGrouping:false,maximumFractionDigits:3});
export function scenarioLevelBounds(low:number,high:number){
 const from=scenarioLevel(low),to=scenarioLevel(high);
 return {text:low===high?from:from+'–'+to,collapsed:low!==high&&from===to};
}
export type ObservationZone={key:string;timeframe:string;kind:string;low:number;high:number};
export function ownerObservation(state:(ScenarioPilotState&{stale:boolean})|null|undefined,input:ScenarioModelInput,integrityValid=false){
 const accepted=visibleScenario(state);
 if(!accepted||!integrityValid||input.pair!==accepted.pair||input.cutoff!==accepted.cutoff||!input.timeframes.H4?.usable)return {signal:null,zones:[] as ObservationZone[]};
 const h4=accepted.candidate!.H4,structure=input.facts.find(f=>f.id==='structure:H4')?.data as {state?:string;highs?:{swingId:string}[];lows?:{swingId:string}[]}|undefined;
 const signal=({up:'Long',down:'Short',mixed:'Sideways'} as Record<string,string>)[h4]??null;
 if(!signal||structure?.state!==h4)return {signal:null,zones:[] as ObservationZone[]};
 const zones:ObservationZone[]=[],seen=new Set<string>();
 const add=(z:ObservationZone)=>{if(!['H4','D1'].includes(z.timeframe)||![z.low,z.high].every(v=>Number.isFinite(v)&&v>0)||z.low>z.high)return;const identity=[z.timeframe,z.kind,z.low,z.high].join(':');if(seen.has(identity))return;seen.add(identity);zones.push(z);};
 // Reuse the existing nearest verified untouched selection. No new detector,
 // range inference, distance threshold or analyst-selected-zone requirement.
 for(const z of input.zones){const d=z.data as {timeframe:string;kind:string;low:number;high:number;scope:string;lifecycle:{state:string;gaps:unknown[];verification:string}};
  if(['fvg-up','fvg-down','swing-high','swing-low'].includes(d.kind)&&d.scope==='as-of-saved-observation'&&d.lifecycle?.state==='untouched'&&!d.lifecycle.gaps.length&&d.lifecycle.verification==='host-certificate')add({key:z.id,timeframe:d.timeframe,kind:d.kind,low:d.low,high:d.high});
 }
 // Latest significant H4 high/low already certified by the structure contract.
 // They are structural references, not an invented confirmed range.
 for(const ref of [structure.highs?.at(-1),structure.lows?.at(-1)]){const swing=input.timeframes.H4.swings.find(s=>s.id===ref?.swingId);if(swing)add({key:swing.id,timeframe:'H4',kind:swing.kind,low:swing.price,high:swing.price});}
 zones.sort((a,b)=>Number(b.timeframe==='H4')-Number(a.timeframe==='H4')||a.low-b.low||a.kind.localeCompare(b.kind));
 return {signal,zones};
}
// Presentation-only resolution of supplied IDs. Stored model prose stays exact.
export function scenarioProse(text:string,input:ScenarioModelInput,ru:boolean){
 const labels=new Map<string,string>(),prices=new Map<string,number>();
 const t=(en:string,r:string)=>ru?r:en;
 const kind=(k:string)=>({'swing-high':t('swing high','максимум'),'swing-low':t('swing low','минимум'),'fvg-up':t('bullish FVG','бычья FVG'),'fvg-down':t('bearish FVG','медвежья FVG')}[k]??k);
 for(const [tf,frame] of Object.entries(input.timeframes))for(const s of frame.swings){labels.set(s.id,tf+' '+kind(s.kind));prices.set(s.id,s.price);}
 for(const z of input.zones){const d=z.data as {timeframe:string;kind:string;low:number;high:number};labels.set(z.id,d.timeframe+' '+kind(d.kind)+(d.low===d.high?'':' '+scenarioNumber(d.low)+'–'+scenarioNumber(d.high)));if(d.low===d.high)prices.set(z.id,d.low);}
 for(const f of input.facts){
  const d=f.data as Record<string,unknown>;
  if(f.kind==='structure')labels.set(f.id,t('structure ','структура ')+String(d.timeframe));
  else if(f.kind==='coverage')labels.set(f.id,t('coverage: ','покрытие: ')+({'news':t('news','новости'),'calendar':t('calendar','календарь'),'macro':t('macro','макро'),'monetary':t('monetary','ставки')}[f.id.slice(9)]??f.id.slice(9)));
  else if(f.kind==='calendar')labels.set(f.id,String((f.data as unknown[])[0]));
  else if(f.kind==='news')labels.set(f.id,String(d.title));
  else if(f.kind==='close'||f.kind==='price'){labels.set(f.id,f.kind==='close'?String(d.timeframe)+t(' close',' закрытие'):t('saved price','сохранённая цена'));if(typeof d.value==='number')prices.set(f.id,d.value);}
  else labels.set(f.id,String(d.currency??'')+' '+String(d.field??f.kind)+(typeof d.value==='number'?' '+scenarioNumber(d.value):''));
 }
 const date=(at:string)=>new Date(at).toLocaleString(ru?'ru-RU':'en-GB',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false})+' UTC';
 for(const b of input.bars){const tf=Object.entries(input.timeframes).find(([,f])=>f.ohlc.includes(b[0])||f.swings.some(s=>s.sourceIds.includes(b[0])))?.[0]??'';labels.set(b[0],tf+t(' candle ',' свеча ')+date(b[2])+t(' · close ',' · закрытие ')+scenarioNumber(b[6]));}
 for(const s of input.sources)labels.set(s.id,s.name);
 // Evidence-only parentheses are annotations, not analytical prose or prices.
 const canonical=new Map([...labels.keys()].map(id=>[id.toLowerCase(),id]));
 let result=text.replace(/\s*\(([^()]*)\)/g,(whole,body:string)=>body.split(',').every(id=>canonical.has(id.trim().toLowerCase()))?'':whole);
 const ids=[...labels.keys()].sort((a,b)=>b.length-a.length).map(id=>id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 if(!ids.length)return result;
 const refs=new RegExp('(?<![\\p{L}\\p{N}_:.-])(?:'+ids.join('|')+')(?![\\p{L}\\p{N}_:-]|\\.[\\p{L}\\p{N}_])','giu');
 result=result.replace(refs,(id:string,offset:number,whole:string)=>{
  const key=canonical.get(id.toLowerCase())!,price=prices.get(key),label=labels.get(key)!;
  if(price===undefined)return label;
  const next=/^\s+(?:at\s+)?(\d+(?:[.,]\d+)?)/i.exec(whole.slice(offset+id.length));
  if(next){const n=Number(next[1].replace(',','.')),dp=next[1].split(/[.,]/)[1]?.length??0;if(Number(price.toFixed(Math.min(dp,12)))===n)return label;}
  return label+' ('+scenarioNumber(price)+')';
 });
 return result;
}
