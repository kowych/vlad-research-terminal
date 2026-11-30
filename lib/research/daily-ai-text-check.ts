import type {DailyAiEntry} from './daily-ai';
export type DailyRuFields={values:Record<string,string>;unavailable:{path:string;reasons:string[]}[];poiBinding:'zone-id'|'legacy-position';check:'literal-associations-not-semantic-proof'};
// One literal representation is shared by value and association checks. Only
// single decimal separators are equivalent; ambiguous grouped formats stay raw.
const numberPattern=String.raw`[+-]?\d+(?:[.,]\d+)*(?:\s*(?:%|pp\b|bp\b))?`;
function numberLiteral(s:string){
 const m=s.trim().match(/^([+-]?)(\d+)(?:([.,])(\d+))?(\s*(?:%|pp|bp))?$/);
 if(!m)return s;const fraction=m[4]?.replace(/0+$/,'');
 return m[1]+m[2].replace(/^0+(?=\d)/,'')+(fraction?'.'+fraction:'')+(m[5]?.trim()??'');
}
const tokenPattern=new RegExp(String.raw`DATERANGE\[[\d-]+\.\.[\d-]+\]|DATE\[[\d-]+\]|https?:\/\/[^\s)\]]+|zone-[a-f0-9]+|\b(?:H4|D1|H1|SMA20s?|OIS|NSA|SA)\b|${numberPattern}(?:\s*[–—]\s*${numberPattern})?`,'g');
const tokens=(s:string)=>(s.match(tokenPattern)??[]).map(t=>{
 if(!/^[+\-\d]/.test(t))return t;
 const range=t.split(/\s*[–—]\s*/);return range.length===2?'RANGE['+range.map(numberLiteral).join('..')+']':numberLiteral(t);
});
const tfs=(s:string)=>[...new Set(s.match(/\b(?:H4|D1|H1)\b/g)??[])].sort();
const currencies=(s:string)=>[...new Set(s.match(/\b(?:USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF|PLN|XAU|BTC|ETH)\b/g)??[])].sort();
const sorted=(x:string[])=>JSON.stringify(x.sort());
const economicAliases=[
 {en:/\bGBP inflation\b/i,ru:/инфляци[яию]\s+(?:Великобритании|Соединённого Королевства)/i,value:'GBP inflation'},
 {en:/\bNZD inflation expectations\b/i,ru:/инфляционн[а-яё]*\s+ожидани[а-яё]*\s+Новой Зеландии/i,value:'NZD inflation expectations'},
];
function associations(s:string){
 // An adjacent labelled value is identifiable. A preceding timeframe somewhere
 // in a sentence is not: it may describe a different zone, clause or midpoint.
 s=s.replace(/DATERANGE\[[\d-]+\.\.[\d-]+\]|DATE\[[\d-]+\]/g,'');const out:string[]=[];
 const anchor=String.raw`\b(H4|D1|H1|USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF|PLN)\b`;
 const re=new RegExp(anchor+String.raw`\s*(?:(?:close|value|rate|закрытие|значение|ставка)\s+(?:(?:is|составляет)\s+)?)?[:=]?\s+(${numberPattern})`,'g');
 for(const m of s.matchAll(re))out.push(m[1]+':'+numberLiteral(m[2]));
 const reversed=new RegExp(String.raw`(?:^|[;!?\n]|\.(?!\d))\s*(${numberPattern})\s+(?:(?:close|value|rate|закрытие|значение|ставка)\s+)?`+anchor,'g');
 for(const m of s.matchAll(reversed))out.push(m[2]+':'+numberLiteral(m[1]));
 return out;
}
function canonical(s:string,source=s){
 let text=s.replaceAll('−','-').replace(/\b(up|down)-(0[.,]5)(?=\s+midpoint\b)/gi,'$1 $2').replace(/\b(\d{4}-\d{2}-\d{2})\b/g,'DATE[$1]').replace(/п\.\s*п\./gi,'pp').replace(/б\.\s*п\./gi,'bp');
 const months=['January','February','March','April','May','June','July','August','September','October','November','December'],ruMonths=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 const date=(day:string,month:number,year?:string)=>Number(day)>=1&&Number(day)<=31?'DATE['+(year?year+'-':'')+String(month+1).padStart(2,'0')+'-'+day.padStart(2,'0')+']':null;
 // Match complete same-month intervals BEFORE single dates. The range is one
 // ordered literal: sorting other literals cannot hide reversed endpoints.
 const range=(a:string,b:string,month:number,year?:string)=>{const left=date(a,month,year),right=date(b,month,year);return left&&right?'DATERANGE['+left.slice(5,-1)+'..'+right.slice(5,-1)+']':null;};
 months.forEach((month,i)=>{
  text=text.replace(new RegExp('\\b'+month+'\\s+(\\d{1,2})\\s*[–—-]\\s*(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b','gi'),(all,a,b,y)=>range(a,b,i,y)??all);
  text=text.replace(new RegExp('\\b(\\d{1,2})\\s*[–—-]\\s*(\\d{1,2})\\s+'+month+'(?:,?\\s+(\\d{4}))?\\b','gi'),(all,a,b,y)=>range(a,b,i,y)??all);
  text=text.replace(new RegExp('(?<!\\d)(\\d{1,2})\\s*[–—-]\\s*(\\d{1,2})\\s+'+ruMonths[i]+'(?:\\s+(\\d{4}))?(?![А-Яа-яЁё0-9])','gi'),(all,a,b,y)=>range(a,b,i,y)??all);
 });
 months.forEach((month,i)=>{text=text.replace(new RegExp('\\b'+month+' (\\d{1,2})(?:,? (\\d{4}))?\\b','gi'),(all,d,y)=>date(d,i,y)??all);text=text.replace(new RegExp('\\b(\\d{1,2}) '+month+'(?: (\\d{4}))?\\b','gi'),(all,d,y)=>date(d,i,y)??all);text=text.replace(new RegExp('(\\d{1,2}) '+ruMonths[i]+'(?: (\\d{4}))?','gi'),(all,d,y)=>date(d,i,y)??all);});
 text=text.replace(/DATE\[([\d-]+)\]\s*[–—-]\s*DATE\[([\d-]+)\]/g,'DATERANGE[$1..$2]');
 // Only a matching economic topic in the source licenses a country alias.
 for(const alias of economicAliases)if(alias.en.test(source)||alias.ru.test(source))text=text.replace(new RegExp(alias.ru.source,'gi'),alias.value);
 if(/\bD1\b|\bdaily\b|дневн/i.test(source)){text=text.replace(/daily (observations?|closes?|candles?|price|pricing|timeframe|context|conflict)/gi,'D1 $1').replace(/дневн[а-яё]* (наблюден[а-яё]*|цен[а-яё]*|закрыти[а-яё]*|свеч[а-яё]*|таймфрейм[а-яё]*|контекст[а-яё]*|динамик[а-яё]*)/gi,'D1 $1');}
 // Unambiguous USD-only prose alias; never infer which dollar in mixed-dollar text.
 if(currencies(source).join('|')==='USD'&&!/(?:канадск|австралийск|новозеландск|сингапурск|гонконгск)[а-яё]*\s+доллар/i.test(text))text=text.replace(/доллар[а-яё]*/gi,'USD');return text;
}
function frameDirections(s:string){
 const out=new Set<string>(),direction=String.raw`(?:up(?:ward)?|down(?:ward)?|mixed|вверх|вниз|восходящ[а-яё]*|нисходящ[а-яё]*|смешанн[а-яё]*)`,frame=String.raw`(?:H4|D1)(?:\s+(?:and|и)\s+(?:H4|D1))?`,structure=String.raw`(?:structures?|структур[а-яё]*)`;
 const patterns=[
  new RegExp(String.raw`\b(${frame})\s+${structure}\s+(?:(?:is|are|remains?)\s+)?(${direction})(?![a-zа-яё])`,'gi'),
  new RegExp(String.raw`${structure}\s+(${frame})\s+(?:(?:is|are|остаётся|остается)\s+)?(${direction})(?![a-zа-яё])`,'gi'),
  new RegExp(String.raw`(${direction})\s+${structure}\s+(${frame})\b`,'gi'),
  new RegExp(String.raw`\b(${frame})\s+(?:(?:is|are|remains?)\s+)?(${direction})(?![a-zа-яё])`,'gi'),
 ];
 // Never carry the last timeframe across prose, or turn a hypothetical future
 // reassessment into a claim about today's structure.
 for(const clause of s.split(/[;!?\n]|\.(?!\d)/)){
  if(/\b(?:reassess|reconsider|if|would|could|may)\b|пересмотр|если/i.test(clause))continue;
  for(const [i,re]of patterns.entries())for(const m of clause.matchAll(re)){
   const frames=(i===2?m[2]:m[1]).match(/H4|D1/gi)??[],d=i===2?m[1]:m[2],value=/^(?:up|вверх|восходящ)/i.test(d)?'up':/^(?:down|вниз|нисходящ)/i.test(d)?'down':'mixed';
   for(const f of frames)out.add(f.toUpperCase()+':'+value);
  }
 }return [...out].sort();
}
// Deliberately bounded checks, NOT a semantic translator/verifier. Source and
// raw rejected fields remain evidence; content acceptance still needs review.
export function dailyTextChecks(source:string,value:unknown){
 if(typeof value!=='string'||!value.trim()||value.length>1200)return ['missing-or-invalid-text'];const target=canonical(value,source);source=canonical(source,value);const p:string[]=[];
 if(/[a-z]{3}/.test(source)&&!/[А-Яа-яЁё]/.test(target)&&!economicAliases.some(a=>a.en.test(source)&&a.ru.test(value)))p.push('not-russian');
 const values=(s:string)=>tokens(s).filter(t=>!/^H[14]$|^D1$/.test(t)).map(t=>t==='SMA20s'?'SMA20':t);
 if(sorted(values(source))!==sorted(values(target)))p.push('changed-values-signs-units');
 if(sorted(tfs(source))!==sorted(tfs(target)))p.push('changed-timeframe-identity');
 if(sorted(currencies(source))!==sorted(currencies(target)))p.push('changed-instrument-currencies');
 const sourcePairs:string[]=source.match(/\b[A-Z]{3}\/[A-Z]{3}\b/g)??[],targetPairs:string[]=target.match(/\b[A-Z]{3}\/[A-Z]{3}\b/g)??[];
 if(targetPairs.some(pair=>sourcePairs.length&&!sourcePairs.includes(pair)))p.push('reversed-or-changed-pair');
 const spreadPairs=(s:string)=>[...s.matchAll(/([A-Z]{3})[ -]+(?:minus|минус)[ -]+([A-Z]{3})/g)].map(m=>m[1]+'/'+m[2]);if(sorted(spreadPairs(source))!==sorted(spreadPairs(target)))p.push('changed-spread-orientation');
 const a=associations(source),b=associations(target),shared=a.map(x=>x.split(':')[0]).filter(k=>b.some(x=>x.startsWith(k+':')));if(sorted(a.filter(x=>shared.includes(x.split(':')[0])))!==sorted(b.filter(x=>shared.includes(x.split(':')[0]))))p.push('changed-value-association');
 const fa=frameDirections(source),fb=frameDirections(target),sharedFrames=fa.map(x=>x.split(':')[0]).filter(k=>fb.some(x=>x.startsWith(k+':')));if(sorted(fa.filter(x=>sharedFrames.includes(x.split(':')[0])))!==sorted(fb.filter(x=>sharedFrames.includes(x.split(':')[0]))))p.push('changed-frame-direction-association');
 if(/\bhistory\b.{0,25}\b(?:limited|short)\b|\b(?:limited|short)(?: H4| D1)? history\b/i.test(source)&&!(/истори/i.test(target)&&/огранич|коротк|мал/i.test(target)))p.push('omitted-limited-history');
 if(/shared USD exposure/i.test(source)&&!(/USD/.test(target)&&/общ|пересек|совмест/i.test(target)))p.push('omitted-shared-exposure');
 const role=(text:string)=>[...new Set((text.replace(/\bsupport (?=(?:the|local|further|a |an |this|continuation|downside|upside|inference|hypothesis|direction|it)\b)/gi,'').match(/\bsupport\b|\bresistance\b|поддерж(?:к[а-яё]*|ек)|сопротивлен[а-я]*/gi)??[]).map(x=>/support|поддерж/i.test(x)?'support':'resistance'))];
 if(sorted(role(source))!==sorted(role(target)))p.push('changed-support-resistance-meaning');
 const enRetest=/\bno retest (?:is )?(?:yet )?(?:observed|recorded|confirmed)|retest (?:is )?not (?:yet )?(?:observed|recorded|confirmed)/i.test(source)?-1:/retest (?:is |was |has been )?(?:observed|recorded|confirmed)/i.test(source)?1:0;
 const ruRetest=/ретест.{0,15}не (?:наблюд|зафикс|подтвержд)|нет.{0,10}(?:наблюд[а-я]* |зафикс[а-я]* )?ретест/i.test(target)?-1:/ретест.{0,10}(?:наблюдал|зафиксирован|подтвержд)/i.test(target)?1:0;
 if(enRetest&&ruRetest&&enRetest!==ruRetest||!enRetest&&ruRetest)p.push('changed-retest-polarity-or-added-claim');
 if(/(?:would|could|may) support/i.test(source)&&/(?:подтвердит|(?<!не )подтверждает|доказывает)/i.test(target))p.push('strengthened-support-to-confirmation');
 if(/only a limited H4 description/i.test(source)&&/нельзя.*обосновать|невозмож.*направлен/i.test(target))p.push('changed-limited-h4-permission');
 return [...new Set(p)];
}
export function dailyRuFields(entry:DailyAiEntry,raw:unknown):DailyRuFields{
 const value=raw&&typeof raw==='object'?raw as Record<string,unknown>:{},values:Record<string,string>={},unavailable:DailyRuFields['unavailable']=[];
 function check(path:string,source:string,target:unknown){const reasons=dailyTextChecks(source,target);if(reasons.length)unavailable.push({path,reasons});else values[path]=target as string;}
 for(const k of ['thesis','scenarioNote'] as const)if(entry[k])check(k,entry[k]!,value[k]);
 for(const k of ['reasons','contradictions','risks','reconsider'] as const)entry[k].forEach((text,i)=>check(k+'.'+i,text,Array.isArray(value[k])?value[k][i]:undefined));
 if(entry.change?.reason)check('changeReason',entry.change.reason,value.changeReason);
 const keyed=Array.isArray(value.poi),items=keyed?value.poi as {zoneId?:unknown;explanation?:unknown}[]:[];
 for(const [i,p]of (Array.isArray(entry.poi)?entry.poi:[]).entries()){
  const matches=items.filter(t=>t?.zoneId===p.levelId),target=keyed?(matches.length===1?matches[0].explanation:undefined):Array.isArray(value.poiExplanations)&&value.poiExplanations.length===entry.poi.length?value.poiExplanations[i]:undefined;
  check('poi.'+p.levelId,p.explanation,target);
 }
 for(const item of items)if(!entry.poi.some(p=>p.levelId===item?.zoneId))unavailable.push({path:'poi.'+String(item?.zoneId),reasons:['unknown-poi-translation-binding']});
 return {values,unavailable,poiBinding:keyed?'zone-id':'legacy-position',check:'literal-associations-not-semantic-proof'};
}
export function dailyRuView(entry:DailyAiEntry,fields:DailyRuFields){
 const missing='Перевод этого поля недоступен.',get=(path:string)=>fields.values[path]??missing;
 return {...entry,thesis:get('thesis'),scenarioNote:entry.scenarioNote?get('scenarioNote'):entry.scenarioNote,reasons:entry.reasons.map((_,i)=>get('reasons.'+i)),contradictions:entry.contradictions.map((_,i)=>get('contradictions.'+i)),risks:entry.risks.map((_,i)=>get('risks.'+i)),reconsider:entry.reconsider.map((_,i)=>get('reconsider.'+i)),poi:entry.poi.map(p=>({...p,explanation:get('poi.'+p.levelId)})),change:{...entry.change,reason:entry.change.status==='unavailable'?'Сравнение недоступно: проверка не пройдена.':get('changeReason')}};
}
