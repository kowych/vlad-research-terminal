import {journalInstrument} from './instruments';
import {possibleInstants} from './model';

type Level = {value:number; evidence:string};
export type NotionDraft = {
  instrument:string; direction:'LONG'|'SHORT'|null; title:string; thought:string;
  execution:'filled'|'pending'|null; orderType:'limit'|'stop'|'market'|null;
  trigger:Level|null; entry:Level|null; stop:Level|null; target:Level|null; rr:number|null; issues:string[];
};

const ENTRY = '(?:цена\\s+входа|вход(?:\\s+в\\s+(?:лонг|шорт))?|entry(?:\\s+price)?|open|вош[её]л(?:\\s+в\\s+(?:лонг|шорт))?(?:\\s+на\\s+уровне)?|ордер|order)';
const STOP = '(?:стоп(?:-лосс)?|stop(?:[ -]loss)?|SL)';
const TARGET = '(?:тейк(?:-профит)?|take[ -]profit|target|TP|ориентир|цель)';
const MONEY = /(?:[$€£]\s?\d|\d\s?(?:USDT|USD|EUR|GBP|[$€£]|долл\p{L}*|евро)(?![\p{L}/]))/iu;

// shortcut: Recognize explicitly labelled blocks and the existing market table. Free dictation needs a separately approved extractor.
export function notionDrafts(title:string, markdown:string):NotionDraft[] {
  const text = markdown.replace(/<\/?(?:b|span)\b[^>]*>/gi,'').replace(/\*\*/g,'').replace(/\\([_.*])/g,'$1')
    .replace(/<(?:mention-date|date)\b([^>]*)>/gi,(_tag,attributes:string)=>
      [attributes.match(/\bstart="([^"]+)"/)?.[1],attributes.match(/\b(?:startTime|start-time)="([^"]+)"/)?.[1]].filter(Boolean).join(' '))
    .replace(/<\/(?:mention-date|date)>/gi,'')
    .replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi,(_row,cells:string)=>
      '\n| '+[...cells.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m=>m[1].trim().replace(/\s+/g,' ')).join(' | ')+' |\n');
  const groups = new Map<string,{instrument:string; label:string; row:string; section:string}>();
  for (const line of text.split('\n')) {
    const cells = line.trim().split('|').slice(1,-1).map(v=>v.trim());
    const market = cells[0] && marketHeading(cells[0]);
    if (market && cells.length >= 3) groups.set(market.id,{...market,row:cells.slice(1).join(' · '),section:''});
  }
  // A section starts at a #–###### heading or at a line that is only a market name (bold markers are already removed).
  const sections = new Map<string,string[][]>();
  let current:string[]|null = null;
  for (const line of text.split('\n')) {
    const heading = line.match(/^#{1,6}\s+(.+)$/)?.[1].trim() ?? (marketHeading(line.trim()) ? line.trim() : null);
    if (heading===null) { current?.push(line); continue; }
    const name = heading.split(/\s+[·—–]\s+|:\s+/)[0].trim();
    const first = marketHeading(name.split(/\s+/)[0]);
    const market = marketHeading(name) ?? (first?.id==='nas100'?null:first);
    if (!market) { current = null; continue; }
    if (!groups.has(market.id)) groups.set(market.id,{...market,row:'',section:''});
    current = [];
    sections.set(market.id,[...(sections.get(market.id)??[]),current]);
  }
  for (const [id,chunks] of sections) groups.get(id)!.section = chunks.map(chunk=>chunk.join('\n').trim()).filter(Boolean).join('\n\n');
  return [...groups.values()].map(({instrument,label,row,section})=>{
    const issues:string[]=[];
    const first = row || section;
    const status = row.split(' · ')[0];
    const long = /\bLONG\b|лонг/iu.test(status || first);
    const short = /\bSHORT\b|шорт/iu.test(status || first);
    const direction = long === short ? null : long ? 'LONG' : 'SHORT';
    const levels = row ? row.split(' · ').slice(1).join(' · ') : section;
    const filled = !/\bnot\s+filled|не\s+(?:вош[её]л|открыт)/iu.test(row?status:first)
      && (row?/открыт|вош[её]л|\bfilled\b|\bexecuted\b/iu:/(?:вош[её]л|открыл)\s+(?:в\s+)?(?:лонг|шорт)|\b(?:filled|executed)\s+at\b/iu).test(row?status:first);
    const pending = /лимитн|отложенн|\bpending\b|\blimit order\b/iu.test(row?status:first);
    const execution = filled===pending?null:filled?'filled':'pending';
    const orderTypes = [
      ['limit',/лимитн|\blimit(?: order)?\b/iu],
      ['stop',/стоп[- ]ордер|\bstop order\b/iu],
      ['market',/рыночн(?:ый|ым) ордер|\bmarket order\b/iu],
    ] as const;
    const matchedOrders=orderTypes.filter(([,pattern])=>pattern.test(first));
    const orderType=matchedOrders.length===1?matchedOrders[0][0]:null;
    const trigger = level([row,section].filter(Boolean).join('\n'),'(?:(?:выход|пробой) (?:выше|ниже)|break (?:above|below))',issues);
    const entry = level(levels,ENTRY,issues);
    const stop = level(levels,STOP,issues);
    const target = level(levels,TARGET,issues);
    const valid = direction && entry && stop && target && (direction === 'LONG'
      ? stop.value < entry.value && target.value > entry.value
      : stop.value > entry.value && target.value < entry.value);
    if (direction && entry && stop && target && !valid) issues.push('Check the level order for this direction.');
    if (!direction) issues.push('Confirm the direction.');
    if (!instrument) issues.push('This instrument is not available in Journal.');
    if (!row && section) issues.push('Confirm the role of each level against the original.');
    if (!entry || !stop || !target) issues.push('Entry, SL or TP is missing or unclear. Check the original.');
    const thought = [row,section].filter(Boolean).join('\n\n');
    if (MONEY.test(thought)) issues.push('The text contains money amounts. Remove them before publishing if they should stay private.');
    return {
      instrument,direction,title:label+' · '+title,thought,
      execution,orderType,trigger,
      entry,stop,target,rr:valid&&entry&&stop&&target
        ? Math.round(Math.abs((target.value-entry.value)/(entry.value-stop.value))*100)/100 : null,issues,
    };
  });
}

function marketHeading(label:string) {
  const key=label.toLowerCase();
  const aliases:Record<string,string>={'золото':'xau-usd','gold':'xau-usd','серебро':'xag-usd','silver':'xag-usd'};
  const pair=/^[a-z]{6}$/i.test(label)?label.slice(0,3)+'/'+label.slice(3):label;
  const instrument=journalInstrument(aliases[key]??label)??journalInstrument(pair);
  if (instrument) return {id:instrument.id,instrument:instrument.id,label:instrument.label};
  if (/^(?:nikkei(?: 225)?|jp225|nasdaq composite|qqq|nq)(?:\s|$)/i.test(label)) return {id:key,instrument:'',label};
  return null;
}

function level(text:string, label:string, issues:string[]):Level|null {
  const matches = [...text.matchAll(new RegExp(
    `(?<![\\p{L}\\p{N}])(${label})(?![\\p{L}\\p{N}])(?:\\s+(?:на|at|под|над|за|below|above))?\\s*[:=]?\\s*(\\d+(?:[ \u00a0\u202f]\\d{3})*(?:[.,]\\d+)?)(?![\\d.,](?=\\d))`, 'giu',
  ))];
  const candidates = new Map<number,string>();
  for (const match of matches) {
    const value = Number(match[2].replace(/[ \u00a0\u202f]/g,'').replace(',','.'));
    if (Number.isFinite(value) && value>0 && value<=1e12) candidates.set(value,match[0]);
  }
  if (candidates.size>1) issues.push('Conflicting levels: '+[...candidates.values()].join(' / '));
  if (candidates.size!==1) return null;
  const [value,evidence] = [...candidates][0];
  return {value,evidence};
}

// A note without any market heading or table row is kept whole for each requested pair, flagged for review.
export function notionWholeNoteDraft(title:string, markdown:string, label:string):NotionDraft {
  const [draft] = notionDrafts(title,'## '+label+'\n'+markdown.replace(/^#{1,6}\s+/gm,''));
  return {...draft,issues:['No section for this pair; the whole note was used. Check the original.',...draft.issues]};
}

const NUMBER = '\\d+(?:[   ]\\d{3})*(?:[.,]\\d+)?';
const numberValue = (raw:string)=>Number(raw.replace(/[   ]/g,'').replace(',','.'));

// Text for the editor only; the stored source excerpt stays verbatim as provenance.
export function notionThoughtText({instrument,direction,thought}:Pick<NotionDraft,'instrument'|'direction'|'thought'>):string {
  const blocks:string[] = [];
  // A Notion page mention keeps its visible title; the tag and URL are service markup.
  const prose = thought.replace(/<(mention-[a-z-]+)\b[^>]*>([\s\S]*?)<\/\1>/gi,'$2')
    .replace(/<details\b[^>]*>([\s\S]*?)<\/details>/gi,(_block,body:string)=>{blocks.push(body);return '';})
    .replace(/^[ \t]*```.*$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
  // Only certain repeats are removed: a whole identical line, a price with the same role and value, the draft's own pair.
  // Similar wording, negations, other levels and summaries stay for the author to judge.
  const normal = (line:string)=>line.replace(/\s+/g,' ').trim().toLowerCase();
  const lines = new Set(prose.split('\n').map(normal));
  const roles = [ENTRY,STOP,TARGET].map(label=>({label,value:level(prose,label,[])?.value}));
  const repeated = (line:string)=>{
    if (lines.has(normal(line))) return true;
    const [, key, value] = line.match(/^([^:]{1,40}):\s*(.+)$/u) ?? [];
    if (!key) return false;
    if (new RegExp('^'+NUMBER+'$').test(value)) {
      const role = roles.filter(r=>new RegExp('(?<![\\p{L}\\p{N}])'+r.label+'(?![\\p{L}\\p{N}])','iu').test(key));
      return role.length===1 && role[0].value===numberValue(value);
    }
    if (/^(?:инструмент|instrument|пара|pair)$/iu.test(key.trim())) {
      const [pair,...rest] = value.split(/\s*·\s*|\s+/);
      return journalInstrument(pair)?.id===instrument && rest.every(part=>part.toUpperCase()===direction);
    }
    return false;
  };
  const extra = blocks.flatMap(body=>body
    .replace(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi,(_s,label:string)=>/^\s*(?:для|for)\s+journal\b/iu.test(label)?'':label)
    .split('\n')).map(line=>line.trim()).filter(line=>line && !line.startsWith('```') && !repeated(line));
  return [prose,extra.join('\n')].filter(Boolean).join('\n\n');
}

export const NOTION_EDITOR_LIMIT = 10000;
// Editor defaults from the cleaned author text, so service markup does not decide the language; notices are shown, not stored.
export function notionEditorText(draft:Pick<NotionDraft,'instrument'|'direction'|'thought'>) {
  const full = notionThoughtText(draft);
  // Upper-case tickers (DXY, FVG, LONG, EUR/USD) are not English prose; a word with lower-case Latin letters is.
  const cyrillic = /\p{Script=Cyrillic}/u.test(full), latin = /\p{Script=Latin}\p{Ll}{2,}/u.test(full);
  const notices = [
    ...(full.length>NOTION_EDITOR_LIMIT ? ['The editor shows the first 10,000 characters. The full text stays in the source note.'] : []),
    ...(cyrillic && latin ? ['The text mixes Russian and English. Check the language in Additional.'] : []),
  ];
  return {thought:full.slice(0,NOTION_EDITOR_LIMIT), sourceLanguage:cyrillic?'ru' as const:'en' as const, notices};
}

export function notionThoughtTime(markdown:string, property:string|undefined):string|null {
  if (property && /T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/.test(property) && Number.isFinite(Date.parse(property))) return new Date(property).toISOString();
  const first=markdown.trimStart().split('\n',1)[0];
  const mention=first.match(/^<(?:mention-date|date)\s+[^>]*?start="(\d{4}-\d{2}-\d{2})"[^>]*?(?:startTime|start-time)="(\d{2}:\d{2})"[^>]*?(?:timeZone|time-zone)="Europe\/Warsaw"[^>]*>/);
  if (!mention) return null;
  const possible=possibleInstants(mention[1]+'T'+mention[2]);
  return possible.length===1?possible[0]:null;
}
