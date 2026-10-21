// Audit probes: fake model transport; no provider/model requests or production DB writes.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const root=new URL('../../',import.meta.url);
const evidence=JSON.parse(await readFile(new URL('evidence.json',import.meta.url),'utf8'));
const api=await import(moduleUrl(new URL('lib/research/pair-research.ts',root)));
const coverage=await import(moduleUrl(new URL('lib/research/pair-data-standard.ts',root)));
const server=await import(moduleUrl(new URL('lib/research/pair-research.server.ts',root)));
const store=await import(moduleUrl(new URL('lib/research/pair-research-store.server.ts',root)));
const daily=await import(moduleUrl(new URL('lib/fx-tracker/daily-markets.ts',root)));
const plan=evidence.plan;
const snapshot=evidence.snapshot;
const original=plan.packet.pairs.find(p=>p.id==='gbp-usd');
const packet={...structuredClone(plan.packet),pairs:[structuredClone(original)],previous:[]};
const claim=(en,ru,id)=>({en,ru,evidenceIds:[id]});
function candidate(){return {pairs:[{id:'gbp-usd',priceBias:'long',monetary:original.monetary,invalidationCode:'d1-turns-bearish',summary:claim('Price is above MA20.','Цена выше MA20.','price:gbp-usd'),counter:claim('The MA20 slope is falling.','Наклон MA20 направлен вниз.','structure:gbp-usd')}]};}
const outcomes={capturedAt:new Date().toISOString(),probes:[]};
function record(name,evidence){outcomes.probes.push({name,...evidence});}
assert.deepEqual(api.checkPairAnalysis(packet,candidate()),[]);
const contradiction=candidate();contradiction.pairs[0].summary=claim('Price is below MA20.','Цена выше MA20.','price:gbp-usd');
record('Contradictory numerical relation and opposite translations pass deterministic checks',{issues:api.checkPairAnalysis(packet,contradiction),candidate:contradiction});
const fabricated=candidate();fabricated.pairs[0].summary=claim('D1 printed bullish engulfing like H4.','D1 дал бычье поглощение как и H4.','structure:gbp-usd');
record('Mentioning H4 bypasses unsupported D1 candle rejection',{issues:api.checkPairAnalysis(packet,fabricated),candidate:fabricated});
const incomplete=structuredClone(packet);incomplete.facts.find(f=>f.id==='macro:USD:inflation-yoy').data.value=null;
incomplete.pairs[0].dataCoverage=coverage.pairDataCoverage(incomplete.pairs[0],incomplete.facts,incomplete.cutoff);
let calls=0;
const config=JSON.parse(await readFile(new URL('data/fundamental-ai-config.json',root),'utf8'));
const review={pairs:[{id:'gbp-usd',warnings:[],reason:'Synthetic accepting verifier.',evidenceIds:['price:gbp-usd','structure:gbp-usd'],issues:[]}]};
const chain=await api.runPairAgents({packet:incomplete,config,key:'sk-synthetic-test-only',prompts:plan.prompts,budget:{async reserve(){},async settle(){}},transport:async()=>{calls++;return Response.json({id:'synthetic-'+calls,model:config.model,status:'completed',usage:{input_tokens:120,output_tokens:80},output:[{content:[{type:'output_text',text:JSON.stringify(calls===1?contradiction:review)}]}]});}});
record('Incomplete required macro and semantically wrong candidate can survive both publication stages',{dataCoverage:incomplete.pairs[0].dataCoverage,calls,accepted:chain.accepted});
for(const [name,change] of [['invalid closed-H4 end',t=>t.candle.end='invalid'],['missing closed-H4 identity',t=>delete t.candle.id],['negative MA20',t=>t.ma20=-1],['ER10 outside its range',t=>t.efficiency=42]]){
 const p=structuredClone(packet);change(p.facts.find(f=>f.id==='structure:gbp-usd').data);record(name,{coverage:coverage.pairDataCoverage(p.pairs[0],p.facts,p.cutoff)});
}
const old={id:'old-run',contextId:packet.contextId,packet:{...packet,methodologyHash:'obsolete-methodology'},accepted:chain.accepted,publishedAt:packet.cutoff};
const reader={async query(sql){return {rows:sql.includes('from daily_pair_research_runs r')?[old]:[]};}};
record('Obsolete methodology can still be returned as current under the same market context',{storedHash:old.packet.methodologyHash,activeHash:packet.methodologyHash,result:await store.readPairResearch(packet.contextId,reader,packet.cutoff)});
const rows=daily.dailyMarkets(snapshot.assessment.cards,snapshot.priceLocation,snapshot.observedAt);
record('Native-ready FX rows without legacy cards retain unavailable card-state',{pairs:rows.filter(r=>!r.card&&plan.packet.pairs.some(p=>p.id===r.instrumentId)).map(r=>({id:r.instrumentId,state:r.state,nativeState:r.poi?.state}))});
const newContext={...packet,contextId:'new-global-context'};
record('Unchanged pair evidence deduplicates across contexts but its retained review becomes previous',{sameFingerprint:server.packetFingerprint(packet,plan.prompts)===server.packetFingerprint(newContext,plan.prompts),storedContext:packet.contextId,newContext:newContext.contextId,current:(await store.readPairResearch(newContext.contextId,reader,packet.cutoff))['gbp-usd'].current});
const meta=structuredClone(packet);meta.facts.find(f=>f.kind==='macro').data.checkedAt='2026-10-21T12:00:00Z';
record('Provider check metadata changes deduplication without changing model evidence',{fingerprintBefore:server.packetFingerprint(packet,plan.prompts),fingerprintAfter:server.packetFingerprint(meta,plan.prompts),identicalProjectedFacts:JSON.stringify(api.modelPairPacket(packet).facts)===JSON.stringify(api.modelPairPacket(meta).facts),changedEvidenceHash:api.modelPairPacket(packet).evidenceHash!==api.modelPairPacket(meta).evidenceHash});
await writeFile('/private/tmp/fx-bias-audit-recheck-'+Date.now()+'.json',JSON.stringify(outcomes,null,2));
console.log(JSON.stringify(outcomes.probes.map(({name,issues,coverage,calls,accepted,result})=>({name,issues,coverage,calls,acceptedCount:accepted?.length,current:result?.['gbp-usd']?.current})),null,2));
