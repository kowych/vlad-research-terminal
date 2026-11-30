import 'server-only';
import type {query} from '@/lib/database';
import type {AssessedTrackerSnapshot,ContextManifest} from '@/lib/market/context-contract';
import {DAILY_FX_INSTRUMENTS,DAILY_CURRENCIES,DAILY_MONETARY_METHOD} from './daily-universe';
import {readEconomyProfileFromClient} from '@/lib/market/economies.server';
import {CURRENCY_MACRO,currencyMacroFacts,macroSeriesIds} from './currency-research-facts';
import {readEconomyHistoryFromClient} from './economy-history.server';
import {readRateExpectationsFromClient} from './rate-expectations.server';
import {currencyDirection} from '@/lib/market/currency-bias';
import {PAIR_RESEARCH_VERSION,RESEARCH_HORIZON,researchPriceCurrent,type PairPacket,type PairResearch,type Fact} from './pair-research';
import {currencyPolicyContext} from './currency-policy-context.server';
import {PAIR_DATA_STANDARD,currencyEvidenceSlots,pairDataCoverage} from './pair-data-standard';
import {CLAIM_CONTRACT} from './pair-claims';
import {activeResearchContract} from './pair-research-contract.server';
import {newsSourceCoverage} from '@/lib/news/context';
export type PacketContext={version:{id:string};manifest:ContextManifest;snapshot:AssessedTrackerSnapshot};
export async function buildPairPacket(c:{query:typeof query},ctx:PacketContext,cutoff:string,only?:string[],previous:Record<string,PairResearch>={},contract=undefined as Awaited<ReturnType<typeof activeResearchContract>>|undefined):Promise<PairPacket>{
 contract??=await activeResearchContract();
 const snapshot=ctx.snapshot;
 const newsCoverage=newsSourceCoverage(ctx.manifest.newsVersion,cutoff);
 const facts:Fact[]=[],pairs:PairPacket['pairs']=[];
 const add=(id:string,kind:string,sourceIds:string[],data:unknown,knownAt=cutoff)=>{if(!facts.some(f=>f.id===id))facts.push({id,kind,sourceIds:[...new Set(sourceIds)].sort(),knownAt,data});return id;};
 const {methodologyHash}=contract;
 const {rows:nativeIntervals}=await c.query<{series:string;start:string;end:string;id:string}>(`select distinct on(v.series_slug) v.series_slug series,v.bar_start::text start,v.bar_end::text "end",v.id::text from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id where v.series_slug like '%.twelvedata.poi.h4.v1' and r.available_at<=$1 and r.generated_at<=$1 and v.bar_start<=$1 order by v.series_slug,v.bar_start desc,r.generated_at desc,r.available_at desc,r.id desc`,[cutoff]);
 const currencyFacts=new Map<string,string[]>(),board=ctx.manifest.currencyScores;
 const expectations=await readRateExpectationsFromClient(c,new Date(cutoff));
 for(const [currency,contract] of Object.entries(CURRENCY_MACRO).filter(([currency])=>DAILY_CURRENCIES.includes(currency))){
  const row=board?.rows.find(row=>row.currency===currency);
  const selected:string[]=[];
  if(row)selected.push(add('rates:'+row.currency,'monetary',row.evidence.map(e=>e.id).concat(row.expectation?.evidenceIds??[]),{currency:row.currency,scope:'calculated-monetary-only',score:row.score,unroundedScore:row.unroundedScore,policyRate:row.rate,change6m:row.change,policyPeriod:row.period,source:row.source,sourceUrl:row.sourceUrl,definition:row.definition,policyEvidence:row.evidence,forward:row.expectation??null,method:board!.method.version}));
  const exp=expectations.currencies[currency];
  if(exp?.status==='calculated')selected.push(add('expectations:'+currency,'expectations',exp.evidenceIds,{currency,date:exp.date,benchmark:exp.benchmark,source:exp.source,forwardPercent:exp.forwardPercent,changes:exp.changes,scope:'forward-period-rate-not-policy-forecast',historyBasis:expectations.historyBasis}));
  const profile=await readEconomyProfileFromClient(c,contract.economy,new Date(cutoff));
  const history=await readEconomyHistoryFromClient(c,contract.economy,24,new Date(cutoff),macroSeriesIds(currency,profile));
  const macro=currencyMacroFacts(currency,profile,history,cutoff);
  for(const f of macro.facts)selected.push(add('macro:'+currency+':'+f.field,'macro',f.sourceIds,f,f.knownAt));
  selected.push(add('macro-coverage:'+currency,'macro-coverage',[],{currency,missing:macro.missing,stale:macro.stale,scope:'common-fields-not-identical-national-definitions; core-measures-are-not-interchangeable'}));
  const policy=await currencyPolicyContext(c,currency,cutoff);
  for(const n of policy.items)selected.push(add('policy:'+currency+':'+n.id,'publisher-excerpt',[n.id],{currency,source:n.sourceSlug,headline:n.headline,excerpt:(n.summary??'').slice(0,800),excerptTruncated:(n.summary??'').length>800,url:n.url,publishedAt:n.publishedAt,untrusted:true,scope:'retained-policy-context-not-certified-latest-decision'},n.knownAt));
  selected.push(add('policy-coverage:'+currency,'policy-coverage',[],{currency,status:policy.status,scope:'policy-excerpts-not-complete-news'}));
  const standard=currencyEvidenceSlots(currency,cutoff,facts.filter(f=>selected.includes(f.id)));
  for(const f of standard){const existing=facts.findIndex(old=>old.id===f.id);if(existing>=0)facts[existing]=f;else facts.push(f);}
  currencyFacts.set(currency,standard.map(f=>f.id));
 }
 for(const i of DAILY_FX_INSTRUMENTS.filter(i=>!only||only.includes(i.id))){
  const poi=snapshot.priceLocation?.rows.find(r=>r.instrumentId===i.id),structure=snapshot.priceLocation?.structures?.[i.id],bias=snapshot.currencyBias?.[i.id],daily=snapshot.dailyBias?.[i.id];
  const evidenceIds=[...(currencyFacts.get(i.baseCurrency!)??[]),...(currencyFacts.get(i.quoteCurrency!)??[])];
  const inputIds=ctx.manifest.inputs.filter(r=>r.key.includes(i.label)||structure?.evidenceIds.includes(r.id)).map(r=>r.id);
  const marketCurrent=researchPriceCurrent(poi,structure?.status,cutoff);
  const native=nativeIntervals.find(n=>n.series===i.id+'.twelvedata.poi.h4.v1');
  evidenceIds.push(add('price:'+i.id,'price',[...inputIds,...(native?[native.id]:[])],{dailySession:structure?.sessionId??'legacy-provider-label',nativeH4BarStart:native?new Date(native.start).toISOString():null,nativeH4BarEnd:native?new Date(native.end).toISOString():null,symbol:i.label,price:poi?.price??null,acquiredAt:poi?.priceAt??null,state:poi?.state??'missing',marketCurrent,currentPriceRelativeToClosedD1Ma20:poi?.price!=null&&structure?.ma20!=null?(poi.price>structure.ma20?'above':poi.price<structure.ma20?'below':'at'):'unknown',issues:poi?.issues??[],quoteKind:'acquired-snapshot-not-executable-quote'}));
  evidenceIds.push(add('structure:'+i.id,'technical',structure?.evidenceIds??[],structure?{...structure,evidenceIds:undefined,closedD1RelativeToMa20:structure.priceSide==='long'?'above':structure.priceSide==='short'?'below':structure.priceSide==='neutral'?'at':'unknown',maSlopeDirection:structure.maSlope==null?'unknown':structure.maSlope>0?'rising':structure.maSlope<0?'falling':'flat',role:'closed-D1-state-and-closed-H4-entry-context',correlatedSignals:'MA-and-swings-are-not-independent-votes'}:{status:'missing'}));
  const trend=structure?.trend;
  const signals=[structure?.priceSide,structure?.swingDirection,structure?.maSlope==null?'neutral':structure.maSlope>0?'long':structure.maSlope<0?'short':'neutral'];
  const allowedPriceBias:PairPacket['pairs'][number]['allowedPriceBias']=marketCurrent?['neutral','unknown',...(trend==='long'?['long' as const]:trend==='short'?['short' as const]:(['long','short'] as const).filter(d=>signals.includes(d)))]:['unknown'];
  const monetary=bias?.rawGap==null?'unknown':currencyDirection(bias.rawGap);
  evidenceIds.push(add('comparison:'+i.id,'comparison',bias?.evidenceIds??[],{base:i.baseCurrency,quote:i.quoteCurrency,scope:'monetary-only',status:bias?.status??'unavailable',rawGap:bias?.rawGap??null,monetary,metrics:(bias?.comparison??[]).map(m=>({...m,relative:m.base>m.quote?'base-higher':m.base<m.quote?'quote-higher':'equal'})),minimumGap:1}));
  const risk=snapshot.dailyRisk?.[i.id];
  evidenceIds.push(add('calendar:'+i.id,'calendar',(risk?.events??[]).map(e=>e.revisionId),{coverage:risk?.calendarStatus??'missing',state:risk?.state??'unknown',events:risk?.events??[],scope:'retained-schedule-not-a-complete-geopolitical-review'}));
  const news=snapshot.newsReasons?.[i.id];
  const newsIds=[...new Set((news?.items??[]).flatMap(e=>e.inputs.filter(n=>n.sourceType==='official'&&n.revisionId).map(n=>n.revisionId!)))].slice(0,4);
  if(newsIds.length){
   const {rows}=await c.query<{id:string;headline:string;summary:string;url:string;knownAt:string;publishedAt:string}>(`select id::text,headline,summary,original_url url,known_at::text "knownAt",published_at::text "publishedAt" from news_item_revisions where id=any($1::uuid[]) and known_at<=$2 and published_at<=$2 order by id`,[newsIds,cutoff]);
   for(const n of rows)evidenceIds.push(add('news:'+n.id,'publisher-excerpt',[n.id],{sourceType:'official',headline:n.headline,excerpt:(n.summary??'').slice(0,1000),excerptTruncated:(n.summary??'').length>1000,url:n.url,publishedAt:n.publishedAt,untrusted:true},n.knownAt));
  }
  const missing=['full-fundamentals','geopolitical-clearance','positioning','latest-macro-release-verification'];
  if(!marketCurrent)missing.push('current-price-or-closed-bars');
  if(monetary==='unknown')missing.push('currency-scores');
  if(!bias?.comparison?.some(c=>c.metric==='forward'))missing.push('comparable-forwards');
  if(!news||news.coverage!=='available'||news.truncated||newsCoverage.status!=='available')missing.push('current-complete-news');
  evidenceIds.push(add('limits:'+i.id,'coverage',ctx.manifest.newsVersion?[ctx.manifest.newsVersion.id]:[],{missing,news:newsCoverage,scope:'partial-research-not-trade-permission',entry:daily?.state??'unknown',sourceCoverage:'latest-retained-evidence-not-certified-latest-release'}));
  pairs.push({id:i.id,symbol:i.label,marketCurrent,allowedPriceBias,monetary,entry:daily?.state==='not-applicable'?'unknown':daily?.state??'unknown',evidenceIds:[...new Set(evidenceIds)].sort(),missing});
 }
 if(!pairs.length||only?.some(id=>!pairs.some(p=>p.id===id)))throw Error('Unknown FX pair selection.');
 const used=new Set(pairs.flatMap(p=>p.evidenceIds));
 for(const pair of pairs)pair.dataCoverage=pairDataCoverage(pair,facts,cutoff);
 return {monetaryMethod:DAILY_MONETARY_METHOD,contractHash:contract.hash,claimContract:CLAIM_CONTRACT,dataStandard:PAIR_DATA_STANDARD,version:PAIR_RESEARCH_VERSION,horizon:RESEARCH_HORIZON,cutoff,contextId:ctx.version.id,methodologyHash,facts:facts.filter(f=>used.has(f.id)).sort((a,b)=>a.id.localeCompare(b.id)),pairs,previous:Object.entries(previous).filter(([id])=>pairs.some(p=>p.id===id)).map(([id,r])=>({id,priceBias:r.analysis.priceBias,summary:r.analysis.summary}))};
}
