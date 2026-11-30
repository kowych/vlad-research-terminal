import {dailyEvidenceView} from './daily-ai-evidence';
import {dailyRuView} from './daily-ai-text-check';
import type {DailyAiEntry,DailyAiResult,DailyAiState} from './daily-ai';
export type DailyAiText={thesis:string;reasons:string[];contradictions:string[];risks:string[];reconsider:string[];poiExplanations:string[];changeReason:string;scenarioNote:string};
export type DailyTranslation={sourceHash:string;runId:string;sourceLanguage:'ru'|'en';targetLanguage:'ru'|'en';verified?:boolean;summary:string;instruments:Record<string,DailyAiText>};
export function entryText(e:DailyAiEntry):DailyAiText{return {thesis:e.thesis,reasons:e.reasons,contradictions:e.contradictions,risks:e.risks,reconsider:e.reconsider,poiExplanations:Array.isArray(e.poi)?e.poi.map(p=>typeof p?.explanation==='string'?p.explanation:''):[],changeReason:e.change?.reason??'',scenarioNote:e.scenarioNote??''};}
export function textFields(result:DailyAiResult){const fields:Record<string,string>={summary:result.summary};for(const e of result.instruments)for(const[k,v]of Object.entries(entryText(e))){if(Array.isArray(v))v.forEach((text,i)=>fields[e.instrumentId+'.'+k+'.'+i]=text);else if(v)fields[e.instrumentId+'.'+k]=v;}return fields;}
export function fieldsTranslation(result:DailyAiResult,fields:Record<string,string>){return Object.fromEntries(result.instruments.map(e=>{const out=entryText(e);for(const[k,v]of Object.entries(out)){if(Array.isArray(v))(out as unknown as Record<string,unknown>)[k]=v.map((_,i)=>fields[e.instrumentId+'.'+k+'.'+i]);else if(v)(out as unknown as Record<string,unknown>)[k]=fields[e.instrumentId+'.'+k];}return[e.instrumentId,out];}));}
export const DAILY_TEXT_LITERALS=/https?:\/\/[^\s)\]]+|zone-[a-f0-9]+|\b[A-Z]{3}\/[A-Z]{3}\b|\b(?:D1|H4|H1|OIS|NSA|SA)\b|[+-]?\d+(?:[.,]\d+)*(?:%)?/g;
const literals=(s:string)=>s.match(DAILY_TEXT_LITERALS)??[];
export function textPredicates(value:unknown,source:DailyAiText,target:'ru'|'en'='ru'){const t=value as DailyAiText,p:string[]=[];if(!t||typeof t!=='object'||Array.isArray(t))return ['missing-language-text'];if(Object.keys(t).sort().join('|')!==Object.keys(source).sort().join('|'))p.push('unexpected-language-fields');for(const[k,v]of Object.entries(source)){const translated=(t as unknown as Record<string,unknown>)[k];if(Array.isArray(v)){if(!Array.isArray(translated)||translated.length!==v.length||translated.some(s=>typeof s!=='string'||!s.trim()||s.length>1200)){p.push('invalid-language-'+k);continue;}}else if(typeof translated!=='string'||(v.trim()&&!translated.trim())||translated.length>1200){p.push('invalid-language-'+k);continue;}const a=Array.isArray(v)?v:[v],b=Array.isArray(translated)?translated:[translated as string];for(let i=0;i<a.length;i++){if(target==='ru'&&/[a-z]{3}/.test(a[i])&&!/[А-Яа-яЁё]/.test(b[i]))p.push('untranslated-language-'+k);if(target==='en'&&/[А-Яа-яЁё]/.test(a[i])&&!/[a-z]{3}/i.test(b[i]))p.push('untranslated-language-'+k);const x=literals(a[i]).sort(),y=literals(b[i]).sort();if(JSON.stringify(x)!==JSON.stringify(y))p.push('changed-language-literals-'+k);}}return [...new Set(p)];}
export function displayDailyEntry(state:DailyAiState,e:DailyAiEntry,locale:'ru'|'en'){
 const native=['daily-ai-bilingual-v1','daily-ai-bilingual-v2'].includes(state.result?.bilingualVersion??'')?'en':state.language;
 if(locale===native)return dailyEvidenceView(e,locale==='ru');
 if(locale==='ru'&&e.ruFields)return dailyEvidenceView(dailyRuView(e,e.ruFields),true);
 const translated=['daily-ai-bilingual-v1','daily-ai-bilingual-v2'].includes(state.result?.bilingualVersion??'')&&locale==='ru'?e.ru:state.translation?.verified&&state.translation.runId===state.id&&state.translation.sourceLanguage===state.language&&state.translation.targetLanguage===locale?state.translation.instruments[e.instrumentId]:undefined;
 if(!translated)return null;
 // A rejected optional comparison is rendered by the app, never its raw prose.
 // Validate every remaining translated field without comparing against a
 // different, application-generated comparison-unavailable message.
 const unavailable=e.change?.status==='unavailable',source=entryText(e);
 if(textPredicates(unavailable?{...translated,changeReason:''}:translated,unavailable?{...source,changeReason:''}:source,locale).length)return null;
 return {...e,thesis:translated.thesis,reasons:translated.reasons,contradictions:translated.contradictions,risks:translated.risks,reconsider:translated.reconsider,scenarioNote:translated.scenarioNote,poi:e.poi.map((p,i)=>({...p,explanation:translated.poiExplanations[i]})),change:{...e.change,reason:unavailable?(locale==='ru'?'Сравнение недоступно: проверка не пройдена.':'Comparison unavailable: validation failed.'):translated.changeReason}};
}
// Technical identifiers belong to structured links/raw evidence, never prose.
export function dailyHumanText(text:string,state:DailyAiState,ru:boolean){return text.replace(/zone-[a-f0-9]+/g,id=>{const z=Object.values(state.snapshot?.instruments??{}).flatMap(h=>h.levels).find(z=>z.id===id);return z&&'low'in z?`${z.timeframe} ${ru?'зона':'zone'} ${z.low}–${z.high}`:ru?'зона (ссылка недоступна)':'zone (reference unavailable)';});}
