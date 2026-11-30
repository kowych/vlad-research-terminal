import 'server-only';
import type {query} from '../database';
import {readNewsContext} from '../news/context.server';
import {readCalendarWindow} from '../calendar/service.server';
import {readMarketPricesAt} from '../market/prices.server';
import {readEconomyProfileFromClient} from '../market/economies.server';
import {readEconomyHistoryFromClient} from './economy-history.server';
import {currencyMacroFacts,macroSeriesIds,CURRENCY_MACRO} from './currency-research-facts';
import {readMonetaryBoardFromClient} from './monetary-support.server';
import {POLICY_PUBLISHERS,POLICY_HEADLINE_PATTERN,type PolicyItem} from './currency-policy-context';
import {SCENARIO_PAIRS,scenarioCurrencies,buildScenarioWorld} from './daily-scenario-context';
import {buildScenarioPacket} from './daily-scenario-packet';
import type {ScenarioBar} from './daily-scenario-detectors';

// Caller owns a repeatable-read READ ONLY transaction. No application pool,
// refresh worker, AI client or retained-result writer is invoked here.
export async function collectScenarioPackets(client:{query:typeof query},cutoff:string){
 const at=new Date(cutoff);if(!Number.isFinite(at.getTime())||at.getTime()>Date.now())throw Error('Invalid/future scenario cutoff');
 const run=client.query.bind(client) as typeof query,limitations:string[]=[];
 async function optional<T>(name:string,work:()=>Promise<T>):Promise<T|null>{
  // Savepoints keep one optional read failure from aborting independent reads.
  await run('savepoint scenario_optional');
  try{const result=await work();await run('release savepoint scenario_optional');return result;}
  catch(error){await run('rollback to savepoint scenario_optional');await run('release savepoint scenario_optional');limitations.push(name+' read unavailable: '+(error instanceof Error?error.message:'read error'));return null;}
 }
 const ids=Object.keys(SCENARIO_PAIRS);
 const rows=(await run<ScenarioBar&{series:string}>(`select v.id::text,v.input_revision_id::text "inputId",v.series_slug series,v.bar_start::text start,v.bar_end::text "end",v.open,v.high,v.low,v.close,r.available_at::text "availableAt",r.generated_at::text "collectedAt" from market_interval_bar_revisions v join market_input_revisions r on r.id=v.input_revision_id where v.series_slug=any($1::text[]) and r.available_at<=$2 and r.generated_at<=$2 and v.bar_start<=$2 and v.bar_start>=$2::timestamptz-interval '3 years 7 days' order by v.series_slug,v.bar_start,r.generated_at,r.available_at,r.id`,[ids.map(id=>id+'.twelvedata.poi.h4.v1'),cutoff])).rows.map(b=>({...b,...Object.fromEntries(['start','end','availableAt','collectedAt'].map(k=>[k,new Date(b[k as keyof typeof b] as string).toISOString()]))}));
 const health=(await run<{key:string;rejected:number}>(`select distinct on(cache_key) cache_key key,jsonb_array_length(coalesce(payload->'rejected','[]'::jsonb))::int rejected from market_input_revisions where cache_key=any($1::text[]) and available_at<=$2 and generated_at<=$2 order by cache_key,generated_at desc,available_at desc,id desc`,[ids.flatMap(id=>['poi:'+id+':H4','poi:'+id+':H4:history']),cutoff])).rows;
 const news=await optional('World news',()=>readNewsContext(at,run));
 const calendar=await optional('Calendar',()=>readCalendarWindow(at,run));
 const prices=await optional('Saved prices',()=>readMarketPricesAt(at,run));
 const monetary=await optional('Monetary',()=>readMonetaryBoardFromClient({query:run},at));
 const macro:Record<string,ReturnType<typeof currencyMacroFacts>>={},policy:Record<string,PolicyItem[]>={};
 for(const currency of scenarioCurrencies()){
  if(!CURRENCY_MACRO[currency]){limitations.push(currency+' macro contract unavailable');continue;}
  const profile=await optional(currency+' macro profile',()=>readEconomyProfileFromClient({query:run},CURRENCY_MACRO[currency].economy,at));
  const history=profile?await optional(currency+' macro history',()=>readEconomyHistoryFromClient({query:run},CURRENCY_MACRO[currency].economy,24,at,macroSeriesIds(currency,profile))):null;
  macro[currency]=currencyMacroFacts(currency,profile,history,cutoff);
  // The selector's checkedAt parameter is only a cutoff bound here (fresh=false),
  // not a successful-source-check claim. Output uses knownAt; source health
  // comes separately from the retained world publication, never a later feed.
  policy[currency]=(await optional(currency+' policy archive',async()=> (await run<PolicyItem>(`select * from(select distinct on(r.article_id) r.id::text,s.slug "sourceSlug",r.headline,r.summary,r.original_url url,r.published_at::text "publishedAt",r.known_at::text "knownAt",r.known_at::text "checkedAt",r.date_quality "dateQuality" from news_item_revisions r join news_feeds f on f.id=r.feed_id join sources s on s.id=f.source_id where s.slug=any($1::text[]) and s.source_type='official' and r.date_quality='publisher' and r.headline~*$3 and r.known_at<=$2 and r.published_at<=$2 and r.published_at>=$2::timestamptz-interval '180 days' order by r.article_id,r.known_at desc,r.id desc)x order by "publishedAt" desc limit 100`,[POLICY_PUBLISHERS[currency]?.sources??[],cutoff,POLICY_HEADLINE_PATTERN.replaceAll('(?:','(')])).rows))??[];
 }
 const world=buildScenarioWorld(cutoff,news,policy,calendar);
 const packets=Object.keys(SCENARIO_PAIRS).map(pair=>{
  const price=prices?.prices[pair];
  return buildScenarioPacket({pair:pair as keyof typeof SCENARIO_PAIRS,cutoff,revisions:rows.filter(b=>b.series===pair+'.twelvedata.poi.h4.v1'),
   qualityIssues:health.filter(h=>h.key.includes(pair)&&h.rejected>0).map(h=>'source-quarantine: '+h.key+' rejected '+h.rejected),
   price:price?{...price,bars:undefined} as Omit<typeof price,'bars'>:null,world,calendar,macro,monetary,sourceLimitations:limitations.filter(s=>!scenarioCurrencies().some(c=>s.startsWith(c+' '))||[SCENARIO_PAIRS[pair as keyof typeof SCENARIO_PAIRS].base,SCENARIO_PAIRS[pair as keyof typeof SCENARIO_PAIRS].quote].some(c=>s.startsWith(c+' ')))});
 });
 return {version:'daily-scenario-preview-v1',cutoff,world,packets,sourceLimitations:limitations};
}
