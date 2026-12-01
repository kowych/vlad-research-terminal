import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {moduleUrl,sourceUrl} from './runtime.mjs';
import {result,response,core,modelInput} from './assistant-fixture.mjs';
const model=await import(moduleUrl(sourceUrl('lib/research/ai-context-pilot-model.server.ts')));
const projection=await import(moduleUrl(sourceUrl('lib/research/ai-context-pilot-projection.ts')));
const web=await import(moduleUrl(sourceUrl('lib/research/ai-context-pilot-web.server.ts')));
export const archive=new URL('../../backups/ai-assistant-a4-20261111/after-owner-refresh/evidence-after-reload.json',import.meta.url);
const bytes=await readFile(archive),archiveHash=createHash('sha256').update(bytes).digest('hex');
assert.equal(archiveHash,'f00fe9d8dc966b6f2610758912c705c1f978943c324e2fce6ff0269d96f98410');
const evidence=JSON.parse(bytes),saved=evidence.requests.find(r=>r.payload.state.id==='afe823ad-1a4e-4006-8791-fb855dd816ca').payload.state;
const size=v=>Buffer.byteLength(JSON.stringify(v),'utf8');
function freeze(v){if(v&&typeof v==='object'){Object.freeze(v);Object.values(v).forEach(freeze);}return v;}
freeze(saved);
export function decodeWire(body){const wire=JSON.parse(body.input[0].content[0].text);
 function decode(v){if(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===1&&typeof v.$==='string'){assert(Object.hasOwn(wire.valueRefs,v.$));return wire.valueRefs[v.$];}if(v&&typeof v==='object'&&!Array.isArray(v)&&Array.isArray(v.$join))return v.$join.map(decode).join('');if(Array.isArray(v))return v.map(decode);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,decode(x)]));return v;}
 return decode(wire.input);
}
export function facts(packet){return Object.entries(packet.facts).flatMap(([type,table])=>table.rows.map(row=>{assert.equal(row.length,table.columns.length);const flat={...table.constants,...Object.fromEntries(table.columns.map((c,i)=>[c,row[i]]))},f={type};for(const [path,value] of Object.entries(flat)){const keys=path.split('.');let at=f;for(const k of keys.slice(0,-1))at=at[k]??={};at[keys.at(-1)]=value;}return f;}));}
function resolved(input){const projected=facts(input.packet),ids=new Set(projected.map(f=>f.id));assert.equal(ids.size,projected.length);
 for(const f of projected){assert(input.packet.sources[f.source]);assert(saved.packet.facts.some(p=>p.id===f.id)||f.id.startsWith('official-')||f.type==='official-page');for(const ref of [f.data?.sourceRef,f.data?.forwardFact])if(ref)assert(ids.has(ref));}
 for(const c of input.packet.coverage)for(const id of [c.h4,c.d1,c.nearestHigh])if(id)assert(ids.has(id));
 for(const r of input.toolResults){for(const id of r.result.factIds??[])assert(ids.has(id));if(r.result.factId)assert(ids.has(r.result.factId));}
 return projected;
}
test('real frozen 70-fact packet fits full RU/EN overview without content omissions or archive mutation',async()=>{
 for(const language of ['ru','en']){const body=model.pilotBody({...saved,language},saved.packet,null,[],0);assert(size(body)<=64000);const input=decodeWire(body),out=resolved(input);assert.equal(out.length,70);assert.deepEqual(new Set(out.map(f=>f.id)),new Set(saved.packet.facts.map(f=>f.id)));assert.deepEqual(input.packet.coverage,saved.packet.coverage);assert.equal(input.packet.localCutoff,saved.packet.localCutoff);assert.equal(input.packet.evidenceCutoff,saved.packet.evidenceCutoff);
  for(const f of out){const full=saved.packet.facts.find(p=>p.id===f.id);assert.equal(f.availableAt,full.availableAt);assert.equal(f.sourcePublishedAt??null,full.sourcePublishedAt);assert.equal(f.checkedAt??null,full.checkedAt);assert.equal(f.validUntil??null,full.validUntil);assert.equal(f.status,full.status);assert.equal(input.packet.sources[f.source].publisher,full.publisher);assert.equal(input.packet.sources[f.source].host,full.url?new URL(full.url).host:null);
   if(full.type.startsWith('price-')){for(const k of ['close','sma20','bias','cross','reason','session'])assert.deepEqual(f.data[k]??null,full.data[k]??null);assert.deepEqual(f.referencePeriod,full.referencePeriod);}
   if(full.type==='macro'){for(const k of ['value','unit','concept','releaseStatus','latestReleaseVerified','transform'])assert.deepEqual(f.data[k],full.data[k]);assert.deepEqual(f.referencePeriod,full.referencePeriod);}
   if(['policy','world'].includes(full.type)){assert.equal(f.data.title,full.data.title);assert.equal(f.data.excerpt,full.data.excerpt);}
   if(full.type==='release'){assert.deepEqual(f.data.comparison,full.data.comparison);assert.equal(f.data.baseline.sameEvent,full.data.baselineSameEvent);assert.equal(f.data.baseline.availableAt,full.data.result.baseline_available);assert.equal(f.data.actual,full.data.result.actual_text);assert.equal(f.data.unit,full.data.result.unit);}
   if(full.type==='forward'){assert.equal(f.data.forwardPercent,full.data.forwardPercent);assert.deepEqual(f.data.changes,full.data.changes.map(({evidenceIds,...c})=>c));}
  }
  assert(!JSON.stringify(input).includes('inputIds'));assert(!JSON.stringify(input).includes('matched_revision_id'));
 }
 assert.equal(createHash('sha256').update(await readFile(archive)).digest('hex'),archiveHash);
});
export async function maximalTools(){const p=structuredClone(saved.packet),receipts=[],bodies=[];
 const text=(label,n)=>Array.from({length:n},(_,i)=>String.fromCharCode(0x410+(i+label)%32)).join('');
 const transport=async url=>{const feed=url.includes('/rss/')||url.includes('/feeds/'),fed=url.includes('federalreserve');return {status:200,type:feed?'application/xml':'text/html',location:null,body:feed?'<rss>'+Array.from({length:5},(_,i)=>'<item><title>Policy '+i+' '+text(i,340)+'</title><link>'+(fed?'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261111a'+i+'.htm':'https://www.ecb.europa.eu/press/pr/date/html/decision'+i+'.en.html')+'</link><description>'+text(i+1,700)+'</description><pubDate>Wed, 11 Nov 2026 12:20:00 GMT</pubDate></item>').join('')+'</rss>':'<p>'+text(Number(/decision(\d)/.exec(url)?.[1]??0),2000)+'</p>'};};
 const tools=web.officialTools(p,transport);
 for(const source of ['ecb','fed'])receipts.push(await tools.call('find_official_releases',{source,terms:'policy'}));
 bodies.push(model.pilotBody(saved,p,null,receipts,1));
 for(const f of receipts[0].result.items.slice(0,4))receipts.push(await tools.call('read_official_page',{sourceRef:f.id}));
 bodies.push(model.pilotBody(saved,p,null,receipts,2));
 assert.equal(tools.counters().http,6);assert.equal(receipts[0].result.items.length,5);assert.equal(p.facts.filter(f=>f.type==='official-feed').length,10);assert.equal(p.facts.filter(f=>f.type==='official-page').length,4);for(const f of p.facts.filter(f=>f.type==='official-page'))assert.equal(f.data.excerpt.length,2000);
 return {p,receipts,bodies};
}
test('maximum feed/page excerpts, both tool transitions and final fit the complete wire body',async()=>{
 const {p,receipts,bodies}=await maximalTools();for(const body of bodies){assert(size(body)<=64000);const input=decodeWire(body),out=resolved(input);for(const f of saved.packet.facts)assert(out.some(x=>x.id===f.id));for(const f of p.facts.filter(x=>x.type==='official-page'))if(input.kind==='overview'&&out.some(x=>x.id===f.id))assert.equal(out.find(x=>x.id===f.id).data.excerpt,f.data.excerpt);assert(!JSON.stringify(input.toolResults).includes('excerpt'));}assert.equal(receipts.length,6);assert.deepEqual(bodies[1].tools,[]);
});
export function maximalOriginal(){const r=result(saved.packet);r.candidates=Array.from({length:3},(_,i)=>{const pair=saved.packet.scope[i],h4=saved.packet.coverage.find(c=>c.pair===pair).h4;return {...structuredClone(r.candidates[0]),pair,macro:{interpretation:'Saved macro definitions and release-verification limits remain independent of price.',factIds:saved.packet.facts.filter(f=>f.type==='macro'&&f.currencies.some(c=>core.PILOT_PAIRS[pair].includes(c))&&['policy-rate','inflation-yoy'].includes(f.data.field)).map(f=>f.id),gaps:[]},news:{interpretation:'These are attributed reports and dated policy excerpts, not proven outcomes.',factIds:saved.packet.facts.filter(f=>f.type==='world').slice(0,2).map(f=>f.id),gaps:[]},price:{interpretation:'Closed H4 '+pair+' contradicts an unconfirmed political claim.',factIds:[h4],gaps:[]},thesis:'Исходная гипотеза '+pair+': '+('Наблюдать за противоречием цены и опубликованного контекста. '.repeat(30)),contradictions:Array.from({length:10},(_,n)=>'Противоречие '+n+': возможный календарный риск не означает подтверждённый исход.'),risks:Array.from({length:10},(_,n)=>'Риск '+n+': слабая полнота источников требует отдельной проверки.'),reconsider:Array.from({length:10},(_,n)=>'Условие '+n+': проверить следующий закрытый H4 и фактический релиз.'),factIds:[h4]};});r.coverage=r.coverage.map(c=>({...c,disposition:r.candidates.some(x=>x.pair===c.pair)?'candidate':'not-selected'}));core.validatePilotResult(r,saved.packet,saved.rootId);return r;}
test('question keeps maximal representative original hypotheses, contradictions and referenced facts within 48KB',()=>{
 const original=freeze(maximalOriginal()),before=JSON.stringify(original);
 for(const language of ['ru','en']){const s={...saved,kind:'question',language,question:'Почему изменился вывод? Новое утверждение владельца — непроверенное. "\\\n🧪'};const body=model.pilotBody(s,saved.packet,original,[],0);assert(size(body)<=48000);assert.deepEqual(body.tools,[]);const input=decodeWire(body);resolved(input);assert.equal(input.question,s.question);assert.equal(input.original.candidates.length,3);
  for(let i=0;i<3;i++){const card=input.original.candidates[i];assert.equal(input.original.textRefs[card.thesisText],original.candidates[i].thesis);assert.deepEqual(card.contradictionTexts.map(id=>input.original.textRefs[id]),original.candidates[i].contradictions);assert.deepEqual(card.factIds,original.candidates[i].factIds);}
 }
 assert.equal(JSON.stringify(original),before);
});
test('zero candidates, independent missing D1, unverified period/unit and tool errors retain their contracts',()=>{
 const p=structuredClone(saved.packet),d=p.facts.find(f=>f.type==='price-D1');d.status='unavailable';d.data.reason='Missing D1';d.data.bias=null;d.data.sma20=null;const original=result(p,{zero:true});const input=decodeWire(model.pilotBody({...saved,kind:'question',question:'Why zero?'},p,original,[],0)),out=facts(input.packet);assert.equal(input.original.candidates.length,0);assert.equal(out.find(f=>f.id===d.id).status,'unavailable');const release=p.facts.find(f=>f.type==='release');assert.deepEqual(out.find(f=>f.id===release.id).data.comparison,release.data.comparison);
 const error={name:'find_official_releases',args:{source:'ecb',terms:'policy'},result:{error:'official-read-unavailable',readExtent:'metadata'}};assert.deepEqual(projection.pilotModelTools([error],p)[0].result,error.result);
});
test('exceptional oversize and unresolved refs fail before reserve/audit/model attempt',async()=>{
 for(const mutate of [p=>p.limitations.push(Array.from({length:4000},(_,i)=>createHash('sha256').update(String(i)).digest('hex')).join('')),p=>p.coverage[0].nearestHigh='missing']){const p=structuredClone(saved.packet);mutate(p);let effects=0;await assert.rejects(model.pilotCall({state:saved,packet:p,original:null,toolResults:[],round:0,key:'sk-mock',budget:{reserve:async()=>effects++,settle:async()=>effects++},beforeSend:async()=>effects++,audit:async()=>effects++,transport:async()=>{effects++;return response(result(p));}}),/critical-context-too-large|unresolved-context-reference/);assert.equal(effects,0);}
 assert.throws(()=>projection.pilotModelTools([{name:'read_official_page',result:{id:'missing'}}],saved.packet),/unresolved-tool-reference/);
 assert.equal(saved.error,'critical-context-too-large');assert.equal(saved.status,'failed');
});
test('wire interning is lossless for multibyte, quoted commands, concatenation and dictionary-like user text',()=>{
 const value={text:'🧪 "\\\n@v0 {"$":"v1"} '.repeat(180),other:'Интерпретация без обрезки. '.repeat(120)};
 const body={input:[{content:[{text:JSON.stringify(projection.pilotWireInput(value))}]}]};
 // Untrusted native objects cannot be confused with dictionary refs: the input
 // contract only allows typed data, never arbitrary user objects. Question text
 // that happens to look like JSON remains a string.
 assert.deepEqual(decodeWire(body),value);assert.deepEqual(modelInput(body),value);
});
test('mixed null/object cross and period rows preserve exact semantics',()=>{
 const p=structuredClone(saved.packet),prices=p.facts.filter(f=>f.type==='price-H4'),releases=p.facts.filter(f=>f.type==='release');prices[0].data.cross={direction:'up',closedAt:p.localCutoff,previousClose:1,previousSma:1.1};releases[0].referencePeriod={period_label:'October',period_start:'2026-10-01',period_end:'2026-10-31',observed_at:p.localCutoff,available_at:p.localCutoff};
 const out=facts(decodeWire(model.pilotBody(saved,p,null,[],0)).packet);for(const f of prices)assert.deepEqual(out.find(v=>v.id===f.id).data.cross,f.data.cross);for(const f of releases)assert.deepEqual(out.find(v=>v.id===f.id).referencePeriod,f.referencePeriod);
});
