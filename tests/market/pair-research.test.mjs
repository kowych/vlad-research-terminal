import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
import {pairFixture,candidate,review} from './fixtures/pair-research.mjs';
const api=await import(moduleUrl(new URL('../../lib/research/pair-research.ts',import.meta.url)));
const claims=await import(moduleUrl(new URL('../../lib/research/pair-claims.ts',import.meta.url)));
const config={enabled:true,model:'gpt-5.4-mini-2026-03-17',dailyUsd:.25,runUsd:.25,maxOutputTokens:6000,inputUsdPerMillion:.75,outputUsdPerMillion:4.5,priceValidUntil:'9999-12-31'};
const packet=pairFixture();
function harness(values=[candidate(),review()]){
 const calls=[],events=[],retained=[];
 return {calls,events,retained,args:{packet:structuredClone(packet),config,key:'sk-synthetic-only',prompts:{analyst:'Frozen analyst prompt',verifier:'Separate verifier prompt'},budget:{async reserve(...v){events.push(['reserve',...v]);},async settle(...v){events.push(['settle',...v]);}},retain:async(...v)=>retained.push(v),transport:async(url,options)=>{calls.push(JSON.parse(options.body));return Response.json({id:'response-'+calls.length,model:config.model,status:'completed',usage:{input_tokens:120,output_tokens:80},output:[{content:[{type:'output_text',text:JSON.stringify(values[calls.length-1])}]}]});}}};
}
test('typed price lean, monetary label and entry readiness remain separate',()=>{
 assert.deepEqual(api.checkPairAnalysis(packet,candidate()),[]);assert.equal(packet.pairs[0].entry,'wait');
 const stale=structuredClone(packet);stale.pairs[0].marketCurrent=false;
 assert(api.checkPairAnalysis(stale,candidate()).includes('gbp-usd:stale-direction'));
 const unknown=candidate();Object.assign(unknown.pairs[0],{priceBias:'unknown',invalidationCode:'data-updated',summary:{claimIds:['price-unavailable']},counter:{claimIds:['fundamentals-limited']}});
 assert.deepEqual(api.checkPairAnalysis(stale,unknown),[]);
});
test('false numerical relation, fabricated D1 candle and extra model prose reject',()=>{
 for(const claimIds of [[],['price-below-ma'],['d1-bullish-engulfing'],['price-above-ma','price-above-ma'],['absent']]){const c=candidate();c.pairs[0].summary.claimIds=claimIds;assert(api.checkPairAnalysis(packet,c).length);}
 for(const en of ['Price is below MA20.','D1 printed bullish engulfing like H4.','80% likely.','<b>Long</b>','https://example.com']){const c=candidate();Object.assign(c.pairs[0].summary,{en,ru:'Цена выше MA20.'});assert(api.checkPairAnalysis(packet,c).length);}
 const c=candidate();c.pairs[0].grade='A++';assert(api.checkPairAnalysis(packet,c).length);
});
test('claim eligibility follows numeric values, not contradictory descriptive labels',()=>{
 const p=structuredClone(packet);p.facts.find(f=>f.id==='price:gbp-usd').data.currentPriceRelativeToClosedD1Ma20='below';
 assert.deepEqual(api.checkPairAnalysis(p,candidate()),[]);
 const rendered=api.materializeAnalysis(candidate().pairs[0],p);assert.equal(rendered.summary.en,'Price is above MA20.');assert.equal(rendered.summary.ru,'Цена выше MA20.');assert.deepEqual(rendered.summary.evidenceIds,['price:gbp-usd']);
});
test('actual withdrawn H4-to-D1 claims cannot enter the new output contract',async()=>{
 const historical=JSON.parse(await readFile('reports/fx-bias-audit-2026-10-21/evidence.json','utf8'));
 for(const w of historical.withdrawnAcceptances.filter(w=>w.withdrawal.reason.includes('D1 candle'))){const p=pairFixture(w.accepted.id,w.accepted.id.toUpperCase().replace('-', '/'));const c={pairs:[Object.fromEntries(Object.entries(w.accepted).filter(([k])=>k!=='invalidation'))]};assert(api.checkPairAnalysis(p,c).length);}
});
test('cross-pair fact borrowing cannot establish a supported thesis',()=>{
 const p=pairFixture('aud-usd','AUD/USD');p.facts.find(f=>f.id==='price:aud-usd').data.price=1.2;
 p.facts.push(...packet.facts);const c=candidate('aud-usd');assert(api.checkPairAnalysis(p,c).length);
});
test('material opposing evidence cannot be hidden behind generic limitations',()=>{
 const c=candidate();c.pairs[0].counter.claimIds=['fundamentals-limited'];assert(api.checkPairAnalysis(packet,c).includes('gbp-usd:omitted-counter'));
 const h4=candidate();h4.pairs[0].summary.claimIds=['h4-neutral'];assert(api.checkPairAnalysis(packet,h4).includes('gbp-usd:unsupported-price-thesis'));
});
test('missing required macro permits only an explicitly limited price thesis',async()=>{
 const h=harness();h.args.packet.facts.find(f=>f.id==='macro:USD:inflation-yoy').data.value=null;
 const c=candidate();c.pairs[0].counter.claimIds=['ma-falling','fundamentals-limited'];h.args.retainedAnalyst={payload:c,invocation:{}};h.args.transport=async()=>Response.json({id:'synthetic',model:config.model,status:'completed',usage:{input_tokens:120,output_tokens:80},output:[{content:[{type:'output_text',text:JSON.stringify(review())}]}]});
 const result=await api.runPairAgents(h.args);assert.equal(result.accepted[0].scope,'price-only');
 const bad=candidate();bad.pairs[0].summary.claimIds=['price-above-ma','rates-neutral'];assert(api.checkPairAnalysis(h.args.packet,bad).length);
});
test('invalid date, negative MA, wrong ER and missing H4 identity cannot publish a direction',()=>{
 for(const mutate of [t=>t.candle.end='invalid',t=>delete t.candle.id,t=>t.ma20=-1,t=>t.efficiency=42]){const p=structuredClone(packet);mutate(p.facts.find(f=>f.kind==='technical').data);assert(api.checkPairAnalysis(p,candidate()).includes('gbp-usd:stale-direction'));}
});
test('monetary orientation, allowed direction, invalidation and exact pair set are host-owned',()=>{
 for(const patch of [{monetary:'short'},{invalidationCode:'d1-turns-bullish'}]){const c=candidate();Object.assign(c.pairs[0],patch);assert(api.checkPairAnalysis(packet,c).length);}
 const bearish=structuredClone(packet);bearish.pairs[0].allowedPriceBias=['short','neutral','unknown'];assert(api.checkPairAnalysis(bearish,candidate()).includes('gbp-usd:unsupported-price-direction'));
 for(const v of [{pairs:[]},{pairs:[...candidate().pairs,...candidate().pairs]},{pairs:[{...candidate().pairs[0],id:'other'}]}])assert(api.checkPairAnalysis(packet,v).length);
 const long=api.materializeAnalysis(candidate().pairs[0],packet);assert.equal(long.invalidation.en,'D1 forms a bearish structure.');
});
test('review schema requires complete pairs, source membership and known issue codes',()=>{
 assert(api.checkPairReview(packet,review()));assert(api.checkPairReview(packet,review('reject')));
 for(const v of [{pairs:[]},{pairs:[{...review().pairs[0],decision:'accept'}]},{pairs:[{...review().pairs[0],issues:['invented']}]},{pairs:[{...review().pairs[0],evidenceIds:['foreign']}]},{pairs:[...review().pairs,...review().pairs]}])assert.equal(api.checkPairReview(packet,v),false);
});
test('both calls reserve atomically and verifier sees the same packet plus typed candidate',async()=>{
 const h=harness(),r=await api.runPairAgents(h.args);assert.equal(h.events.filter(e=>e[0]==='reserve').length,1);assert.equal(h.events.length,2);assert.equal(h.events[0][2],r.bounds.total);assert.equal(h.events[1][3],900);assert.equal(h.calls.length,2);
 const input=h.calls.map(b=>JSON.parse(b.input[0].content[0].text));assert.deepEqual(input[0],api.modelPairPacket(packet));assert.deepEqual(input[1].packet,api.modelPairPacket(packet));assert.deepEqual(input[1].candidate,candidate());
 for(const b of h.calls){assert.equal(b.store,false);assert.equal(b.tools,undefined);assert.equal(b.previous_response_id,undefined);}
 assert.equal(r.accepted[0].scope,'price-and-monetary');assert.equal(r.accepted[0].summary.en,'Price is above MA20.');assert.equal(h.retained.length,2);
});
test('insufficient shared budget blocks both calls',async()=>{const h=harness();h.args.budget.reserve=async()=>{throw Error('budget exhausted');};await assert.rejects(api.runPairAgents(h.args),/budget/);assert.equal(h.calls.length,0);});
test('false analyst fact stops verifier even if a synthetic verifier would accept',async()=>{const bad=candidate();bad.pairs[0].summary.claimIds=['price-below-ma'];const h=harness([bad,review()]);await assert.rejects(api.runPairAgents(h.args),/evidence check/);assert.equal(h.calls.length,1);assert.equal(h.events.at(-1)[3],450);});
test('rejection and unknown usage preserve results/accounting without hidden retries',async()=>{
 const h=harness([candidate(),review('reject')]);assert.equal((await api.runPairAgents(h.args)).accepted.length,0);assert.equal(h.calls.length,2);
 const f=harness();f.args.transport=async()=>{f.calls.push('failed');throw Error('private details');};await assert.rejects(api.runPairAgents(f.args),/AI call failed/);assert.equal(f.calls.length,1);assert.equal(f.events.at(-1)[3],null);
});
test('old free-prose contracts cannot start a paid analysis',async()=>{const h=harness();delete h.args.packet.claimContract;await assert.rejects(api.runPairAgents(h.args),/packet contract/);assert.equal(h.events.length,0);assert.equal(h.calls.length,0);});
test('an invalid pair does not block a separately reviewed valid pair',async()=>{
 const other=pairFixture('aud-usd','AUD/USD'),bad=candidate('aud-usd').pairs[0];bad.summary.claimIds=['invented'];const h=harness([{pairs:[candidate().pairs[0],bad]},review()]);h.args.packet.pairs.push(other.pairs[0]);h.args.packet.facts.push(...other.facts.filter(f=>!h.args.packet.facts.some(a=>a.id===f.id)));
 const r=await api.runPairAgents(h.args);assert.deepEqual(r.accepted.map(p=>p.id),['gbp-usd']);const input=JSON.parse(h.calls[1].input[0].content[0].text);assert.deepEqual(input.packet.pairs.map(p=>p.id),['gbp-usd']);
});
test('single-pair schemas constrain eligible claims and review can reuse a retained analyst',async()=>{
 const schema=api.analystSchemaFor(packet);assert.equal(schema.properties.pairs.minItems,1);assert.equal(schema.properties.pairs.maxItems,1);assert.deepEqual(schema.properties.pairs.items.properties.id.enum,['gbp-usd']);
 const h=harness([review()]);h.args.retainedAnalyst={payload:candidate(),invocation:{contextId:'earlier'}};const r=await api.runPairAgents(h.args);assert.equal(h.calls.length,1);assert.equal(r.bounds.analyst,0);
 const p=structuredClone(packet);p.pairs[0].allowedPriceBias=['neutral','unknown','short'];p.pairs[0].monetary='short';const props=api.analystSchemaFor(p).properties.pairs.items.properties;assert.deepEqual(props.priceBias.enum,['neutral','unknown','short']);assert(!props.invalidationCode.enum.includes('d1-turns-bearish'));
});
test('model projection preserves scope while compacting provenance and adding eligible claim codes',()=>{
 const p=structuredClone(packet);p.facts.push({id:'unused',kind:'macro',knownAt:p.cutoff,sourceIds:['unrelated'],data:{value:999}});const before=JSON.stringify(p),m=api.modelPairPacket(p);assert.equal(JSON.stringify(p),before);assert(!m.facts.some(f=>f.id==='unused'));assert.equal(m.evidenceHash,api.researchHash(p.facts));assert(m.pairs[0].claimOptions.includes('price-above-ma'));assert(!m.pairs[0].claimOptions.includes('price-below-ma'));
 const t=m.facts.find(f=>f.id==='structure:gbp-usd').data;assert.equal(t.candle,undefined);assert.equal(t.h4Candle.direction,'neutral');assert.equal(t.ma20Window.barIds,undefined);
 assert.equal(claims.pairClaimOptions(packet,packet.pairs[0]).some(c=>c.code.startsWith('d1-')&&/candle/i.test(c.en)),false);
});
test('price freshness and source quarantine stay strict',()=>{const p={state:'partial',price:1.3,priceAt:packet.cutoff,issues:['poi-lifecycle-gap']};assert(api.researchPriceCurrent(p,'current',packet.cutoff));for(const patch of [{price:null},{price:NaN},{price:Infinity},{price:-1},{priceAt:'invalid'},{priceAt:'2026-10-20T13:00:00Z'},{priceAt:'2026-10-20T10:00:00Z'},{issues:['source-quarantine']}])assert.equal(api.researchPriceCurrent({...p,...patch},'current',packet.cutoff),false);});
test('polling and automatic scopes cannot invoke paid research',async()=>{const worker=await readFile('scripts/daily-worker.mjs','utf8'),route=await readFile('app/api/fx-tracker/refresh/route.ts','utf8');assert.match(worker,/code===0&&args\[1\]==='--all-data'/);assert.equal(route.includes('runDailyPairResearch'),false);});

test('complete only an omitted factual counter; never repair invented claims or change direction',()=>{
 const c=candidate().pairs[0];c.counter.claimIds=['h4-neutral','fundamentals-limited'];
 const before=structuredClone(c),fixed=api.completeCounter(packet,c);
 assert.deepEqual(c,before);assert.equal(fixed.priceBias,c.priceBias);assert.deepEqual(fixed.summary,c.summary);
 assert.deepEqual(fixed.counter.claimIds,['ma-falling','fundamentals-limited']);assert.deepEqual(api.checkPairAnalysis(packet,{pairs:[fixed]}),[]);
 const falseClaim={...c,summary:{claimIds:['d1-below-ma']}};assert.deepEqual(api.completeCounter(packet,falseClaim),falseClaim);
 const wrongRates={...c,monetary:'short'};assert.deepEqual(api.completeCounter(packet,wrongRates),wrongRates);
});
test('completed counter still needs the independent verifier and raw analyst is retained',async()=>{
 const h=harness(),raw=candidate();raw.pairs[0].counter.claimIds=['fundamentals-limited'];
 h.args.retainedAnalyst={payload:raw,invocation:{}};let checked=false,retained;
 h.args.retain=async(role,payload)=>{if(role==='analyst')retained=structuredClone(payload);};
 h.args.transport=async(_url,options)=>{const input=JSON.parse(options.body);assert.match(JSON.stringify(input),/ma-falling/);checked=true;return Response.json({id:'synthetic',model:config.model,status:'completed',usage:{input_tokens:120,output_tokens:80},output:[{content:[{type:'output_text',text:JSON.stringify(review('reject'))}]}]});};
 const result=await api.runPairAgents(h.args);assert(checked);assert.deepEqual(retained,raw);assert.equal(result.accepted.length,0);
});

test('both AI roles receive explicit optional source gaps; accepted output retains bilingual cited limitation',async()=>{
 const {newsSourceCoverage}=await import(moduleUrl(new URL('../../lib/news/context.ts',import.meta.url)));
 const news=newsSourceCoverage({id:'news-version',asOf:packet.cutoff,publishedAt:packet.cutoff,payload:{rules:'shared-news-evidence-v6',truncated:false,events:[],health:[{slug:'council',name:'Council of the EU RSS',status:'ATTENTION',httpStatus:403,checkedAt:packet.cutoff},{slug:'other',name:'Other official',status:'CURRENT',checkedAt:packet.cutoff}]}},packet.cutoff);
 const verified=review();verified.pairs[0].warnings=['news-incomplete'];verified.pairs[0].evidenceIds.push('limits:gbp-usd');
 const h=harness([candidate(),verified]);h.args.packet.facts.find(f=>f.kind==='coverage').data.news=news;
 assert.equal(api.checkPairReview(h.args.packet,review()),false,'Issue-free verifier must acknowledge incomplete source coverage');assert(api.checkPairReview(h.args.packet,review('reject')));
 const uncited=structuredClone(verified);uncited.pairs[0].evidenceIds=review().pairs[0].evidenceIds;assert.equal(api.checkPairReview(h.args.packet,uncited),false);
 const r=await api.runPairAgents(h.args);assert.equal(r.accepted[0].scope,'price-and-monetary','Optional gap does not invalidate qualified mandatory inputs');
 for(const body of h.calls){const input=JSON.parse(body.input[0].content[0].text),p=input.packet??input;assert.deepEqual(p.facts.find(f=>f.kind==='coverage').data.news,news);}
 const limit=r.accepted[0].limitations[0];assert.match(limit.en,/Council.*HTTP 403.*do not establish absence/);assert.match(limit.ru,/Council.*HTTP 403.*не подтверждает/);assert.deepEqual(limit.evidenceIds,['limits:gbp-usd']);
 const {publicDailySnapshot}=await import(moduleUrl(new URL('../../lib/fx-tracker/daily-publication.ts',import.meta.url)));
 const saved={pairResearch:{'gbp-usd':{analysis:{...r.accepted[0],limitations:[{...limit,secret:'PRIVATE'}]}}}};
 const projected=publicDailySnapshot(saved);assert.deepEqual(projected.pairResearch['gbp-usd'].analysis.limitations,[limit]);assert(!JSON.stringify(projected).includes('PRIVATE'));
 const {researchView}=await import(moduleUrl(new URL('../../lib/research/pair-research-view.ts',import.meta.url)));
 for(const lang of ['en','ru'])assert(researchView({...projected.pairResearch['gbp-usd'],current:false},lang).limitations.includes(limit[lang]));
});
