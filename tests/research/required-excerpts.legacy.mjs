import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {moduleUrl,sourceUrl} from './runtime.mjs';import {core,result,response} from './assistant-fixture.mjs';import {reviewTools} from './r1-r5-fixture.mjs';
import {decode,makeOriginal} from '../../backups/ai-assistant-reacceptance-20261111/inputs.mjs';
const load=f=>import(moduleUrl(sourceUrl('lib/research/'+f+'.ts'))),model=await load('ai-context-pilot-model.server'),web=await load('ai-context-pilot-web.server'),projection=await load('ai-context-pilot-projection');
const path='backups/ai-assistant-reacceptance-20261111/cited-required-gap.json',raw=await readFile(path),gap=JSON.parse(raw),sha=b=>createHash('sha256').update(b).digest('hex'),archivePath='backups/ai-assistant-a4-20261111/after-owner-refresh/evidence-after-reload.json',archive=await readFile(archivePath),e=JSON.parse(archive),saved=e.requests.find(r=>r.payload.state.id==='afe823ad-1a4e-4006-8791-fb855dd816ca').payload.state;
function freeze(v){if(v&&typeof v==='object'){Object.freeze(v);Object.values(v).forEach(freeze);}return v;}freeze(gap);freeze(saved);
const report={inputHash:sha(raw),archiveHash:sha(archive),cases:[],realModelCalls:0,realWebCalls:0};
const state=(question,language='ru')=>({...saved,kind:'question',question,language});
async function exercise(name,s,p,original,mandatory){
 const initial=sha(Buffer.from(JSON.stringify({p,original}))),counts={reserve:0,settle:0,beforeSend:0,send:0,audit:0};let receipt;
 try{await model.pilotCall({state:s,packet:p,original,toolResults:[],round:0,key:'sk-offline-mock-only',budget:{reserve:async()=>counts.reserve++,settle:async()=>counts.settle++},beforeSend:async(_id,body,context)=>{counts.beforeSend++;const d=decode(body);assert.equal(Buffer.byteLength(JSON.stringify(body)),context.wireBytes);assert(context.wireBytes<=48000);assert.deepEqual(d.modelSelection.archivedFields,context.archivedFields);assert.deepEqual(new Set(d.facts.map(f=>f.id)),new Set(context.factIds));
  const checked=mandatory.map(id=>{const full=p.facts.find(f=>f.id===id),sent=d.facts.find(f=>f.id===id);assert(full&&sent,'Missing mandatory ID '+id);assert.equal(sent.data.excerpt,full.data.excerpt,'Mandatory excerpt changed '+id);assert(!context.archivedFields.some(o=>o.id===id&&o.field==='excerpt'));return {id,chars:full.data.excerpt.length,sha256:sha(Buffer.from(full.data.excerpt)),exact:true};});
  const selected=projection.pilotContextSelection(p,original,s.question);for(const f of p.facts.filter(f=>selected.required.has(f.id)&&typeof f.data.excerpt==='string'&&f.data.excerpt.length)){
   const out=d.facts.find(v=>v.id===f.id);assert(out);if(out.data.excerpt!==f.data.excerpt){assert.equal(f.type,'official-feed');assert(!selected.cited.has(f.id)&&!selected.requested.has(f.id));const replacement=d.facts.find(v=>v.type==='official-page'&&v.data.sourceRef===f.id&&typeof v.data.excerpt==='string'&&v.data.excerpt.length);assert(replacement,'Feed replacement not actually supplied');assert.equal(replacement.data.excerpt,p.facts.find(v=>v.id===replacement.id).data.excerpt);}
  }
  for(const omission of context.archivedFields.filter(o=>o.field==='excerpt')){const f=p.facts.find(f=>f.id===omission.id);assert.equal(f.type,'official-feed');const page=d.facts.find(v=>v.type==='official-page'&&v.data.sourceRef===f.id&&typeof v.data.excerpt==='string'&&v.data.excerpt.length);assert(page);assert.equal(page.data.excerpt,p.facts.find(v=>v.id===page.id).data.excerpt);}
  receipt={wireBytes:context.wireBytes,mandatory:checked,context,body};
 },audit:async()=>counts.audit++,transport:async()=>{counts.send++;return response({});}});
 assert.deepEqual(counts,{reserve:1,settle:1,beforeSend:1,send:1,audit:1});assert(receipt);report.cases.push({name,outcome:'exact excerpts sent to mock',counts,...receipt});
 }catch(error){assert.equal(error.message,'question-essential-context-too-large');assert.deepEqual(counts,{reserve:0,settle:0,beforeSend:0,send:0,audit:0});report.cases.push({name,outcome:'preflight rejected',error:error.message,wireBytes:error.bodyBytes,limit:error.limit,mandatoryIds:mandatory,counts});}
 assert.equal(sha(Buffer.from(JSON.stringify({p,original}))),initial,'Input mutated');
}
test('R1 exact independent RU two-cited and explicitly requested second page: full excerpts or zero-side-effect preflight',async()=>{
 const ids=gap.results[0].pageChecks.map(p=>p.id);assert.equal(ids.length,2);assert.equal(Buffer.byteLength(JSON.stringify(gap.original)),15787);
 for(const[r,i]of gap.results.map((r,i)=>[r,i]))await exercise(i?'ru-two-cited-explicit-second':'ru-two-cited',state(r.question),gap.packet,gap.original,ids);
});
test('R1 independent EN four-cited same-publisher pages: full excerpts or zero-side-effect preflight',async()=>{
 const en=await reviewTools(saved,web,model,false,150),p=en.packet,o=makeOriginal(saved,core),pages=p.facts.filter(f=>f.type==='official-page');assert.equal(pages.length,4);assert.equal(new Set(pages.map(p=>p.publisher)).size,1);
 for(const f of pages){o.candidates[0].news.factIds.push(f.id);o.candidates[0].factIds.push(f.id);}core.validatePilotResult(o,p,saved.rootId);await exercise('en-four-cited',state(gap.results[0].question,'en'),p,o,pages.map(f=>f.id));
});
test('R1 requested-only second page and ordinary two-page question can retain both exact excerpts',async()=>{
 const p=gap.packet,o=result(p),pages=p.facts.filter(f=>f.type==='official-page').slice(0,2);o.candidates[0].news.factIds.push(...pages.map(f=>f.id));o.candidates[0].factIds.push(...pages.map(f=>f.id));await exercise('small-original-two-pages',state('Compare the two cited pages.','en'),p,o,pages.map(f=>f.id));assert.equal(report.cases.at(-1).outcome,'exact excerpts sent to mock');
 const only=result(p);await exercise('requested-only-second-page',state('Сравни GBP GDP с доводами страницы '+pages[1].id),p,only,[pages[1].id]);assert.equal(report.cases.at(-1).outcome,'exact excerpts sent to mock');
});
test('R1 cited/requested feed excerpt survives when corresponding optional page is removed',async()=>{
 const p=gap.packet,feed=p.facts.find(f=>f.type==='official-feed'),o=result(p);o.candidates[0].news.factIds.push(feed.id);o.candidates[0].factIds.push(feed.id);await exercise('cited-feed-with-optional-page',state(gap.results[0].question),p,o,[feed.id]);const cited=report.cases.at(-1);assert.equal(cited.outcome,'exact excerpts sent to mock');assert(!decode(cited.body).facts.some(f=>f.type==='official-page'));
 await exercise('requested-feed-with-optional-page',state('Сравни GBP GDP и '+feed.id),p,result(p),[feed.id]);assert.equal(report.cases.at(-1).outcome,'exact excerpts sent to mock');
});
test('R1 metadata-only corresponding page cannot justify omission of its parent feed excerpt',async()=>{
 const p=structuredClone(gap.packet),page=p.facts.find(f=>f.type==='official-page');page.data.excerpt='';page.readExtent='metadata';const o=result(p);o.candidates[0].news.factIds.push(page.id);o.candidates[0].factIds.push(page.id);await exercise('metadata-page-preserves-feed',state(gap.results[0].question),p,o,[page.data.sourceRef]);assert.equal(report.cases.at(-1).outcome,'exact excerpts sent to mock');
});
test('R1 archives/input files unchanged; independent evidence emitted separately',async()=>{
 assert.equal(sha(await readFile(path)),sha(raw));assert.equal(sha(await readFile(archivePath)),sha(archive));if(process.env.REQUIRED_EXCERPTS_EVIDENCE)await writeFile(process.env.REQUIRED_EXCERPTS_EVIDENCE,JSON.stringify(report,null,2));
});
